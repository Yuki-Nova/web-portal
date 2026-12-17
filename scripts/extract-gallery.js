/**
 * extract-gallery.js — 从旧相册静态快照抽取相册数据 → public/gallery.json
 *
 * 数据源（两个文件）：
 *   ../my-oss-gallery/docs/index.html   —— 内含 `<script id="gallery-data" type="application/json">` 快照
 *   ../my-oss-gallery/categories.json   —— 相册 key → 分类名
 *
 * 路径可用环境变量覆盖（相对路径一律按**脚本自身位置**解析，不依赖 cwd）：
 *   GALLERY_HTML_PATH        默认 ../my-oss-gallery/docs/index.html
 *   GALLERY_CATEGORIES_PATH  默认 ../my-oss-gallery/categories.json
 *   GALLERY_OUT_PATH         默认 <项目根>/public/gallery.json
 *
 * 输出格式与历史版本逐字节一致（JSON.stringify(merged, null, 2)）：
 * 该文件是提交进仓库的生成型数据（AGENTS.md 硬规则 3），不要随手改字段顺序或缩进。
 *
 * 纯逻辑已拆成可导入函数（extractGalleryData / mergeCategories），CLI 逻辑在 main()。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileAtomic } from './lib/atomic-write.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

/** 相对路径按**脚本自身位置**解析；绝对路径原样使用 */
export function resolveFromScript(p) {
  return path.isAbsolute(p) ? p : path.resolve(__dirname, p);
}

export const DEFAULT_PATHS = {
  // 与历史行为等价：原脚本在项目根以 `../my-oss-gallery/...` 解析；
  // 改成锚定脚本位置后，需要多退一级（scripts/ → 项目根 → 上级工作区）。
  snapshot: resolveFromScript('../../my-oss-gallery/docs/gallery-snapshot.json'),
  html: resolveFromScript('../../my-oss-gallery/docs/index.html'),
  categories: resolveFromScript('../../my-oss-gallery/categories.json'),
  out: path.join(projectRoot, 'public', 'gallery.json')
};

/**
 * 从相册页面的 HTML 中解析 `<script id="gallery-data">` 的 JSON 快照。
 *
 * 容忍属性顺序与引号风格：
 *   - `id` / `type` 两个属性任意顺序
 *   - 属性值可用单引号、双引号或不用引号
 *   - 标签名大小写不敏感
 *
 * @param {string} html
 * @returns {unknown} 解析后的 JSON（未做结构校验，由调用方负责）
 * @throws {Error} 找不到标签或 JSON 解析失败
 */
export function extractGalleryData(html) {
  if (typeof html !== 'string' || html.length === 0) {
    throw new Error('HTML 内容为空');
  }

  // 先找出所有 <script ...> 开始标签，再挑 id="gallery-data" 且 type 为 application/json 的那个
  const scriptTagRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

  let match;
  while ((match = scriptTagRe.exec(html)) !== null) {
    const [, rawAttrs, body] = match;
    const attrs = {};
    let attrMatch;
    attrRe.lastIndex = 0;
    while ((attrMatch = attrRe.exec(rawAttrs)) !== null) {
      const name = attrMatch[1].toLowerCase();
      const value = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
      attrs[name] = value;
    }

    if (attrs.id !== 'gallery-data') continue;
    if (attrs.type && attrs.type.toLowerCase() !== 'application/json') continue;

    try {
      return JSON.parse(body);
    } catch (err) {
      throw new Error(`gallery-data 不是合法 JSON: ${err.message}`);
    }
  }

  throw new Error('未找到 <script id="gallery-data" type="application/json"> 标签');
}

/**
 * 把分类表合并进图片列表。
 *
 * 未在分类表中出现的图片归入「未分类」；分类表缺失时全部归「未分类」。
 * 字段顺序固定为 key / name / url / thumb / time / category（gallery.json 的既有格式）。
 *
 * @param {Array<{key?: string, name?: string, url?: string, thumb?: string, time?: string}>} images
 * @param {Record<string, string>} categories
 * @returns {{key: string, name: string, url: string, thumb: string, time: string, category: string}[]}
 */
export function mergeCategories(images, categories) {
  const map = categories && typeof categories === 'object' ? categories : {};
  return images.map((img) => ({
    key: img.key,
    name: img.name,
    url: img.url,
    thumb: img.thumb,
    time: img.time,
    category: map[img.key] || '未分类'
  }));
}

/**
 * 校验解析出的图片数组。
 * @param {unknown} images
 * @throws {Error} 结构不符合预期时
 */
export function validateImages(images) {
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error('gallery-data 必须是非空数组');
  }
  images.forEach((img, i) => {
    if (!img || typeof img !== 'object') {
      throw new Error(`gallery-data[${i}] 不是对象`);
    }
    for (const field of ['key', 'name', 'url', 'thumb']) {
      if (typeof img[field] !== 'string' || img[field].length === 0) {
        throw new Error(
          `gallery-data[${i}].${field} 必须是非空字符串（实际: ${JSON.stringify(img[field])}）`
        );
      }
    }
    // time 允许为空字符串，但不允许其它类型
    if (img.time !== undefined && typeof img.time !== 'string') {
      throw new Error(`gallery-data[${i}].time 必须是字符串（实际: ${JSON.stringify(img.time)}）`);
    }
  });
}

/**
 * 校验分类表必须是「字符串 → 字符串」的对象。
 * @param {unknown} categories
 * @throws {Error}
 */
export function validateCategories(categories) {
  if (!categories || typeof categories !== 'object' || Array.isArray(categories)) {
    throw new Error('categories.json 必须是「字符串 → 字符串」的对象');
  }
  for (const [key, value] of Object.entries(categories)) {
    if (typeof value !== 'string') {
      throw new Error(`categories.json 的 "${key}" 必须映射到字符串（实际: ${JSON.stringify(value)}）`);
    }
  }
}

/** 读取 + 校验图片快照；优先读结构化 JSON，缺失时回退 HTML 抽取 */
export function loadGallerySource(sourcePath = DEFAULT_PATHS.html) {
  if (sourcePath === DEFAULT_PATHS.html && !process.env.GALLERY_HTML_PATH && fs.existsSync(DEFAULT_PATHS.snapshot)) {
    const snap = JSON.parse(fs.readFileSync(DEFAULT_PATHS.snapshot, 'utf8'));
    validateImages(snap);
    return snap;
  }
  const html = fs.readFileSync(sourcePath, 'utf8');
  const images = extractGalleryData(html);
  validateImages(images);
  return images;
}

/** 读取 + 校验分类表；文件不存在时返回空对象并告警（与历史行为一致） */
export function loadCategories(catPath = DEFAULT_PATHS.categories) {
  try {
    const categories = JSON.parse(fs.readFileSync(catPath, 'utf8'));
    validateCategories(categories);
    return categories;
  } catch (err) {
    if (err.code === 'ENOENT') {
      console.warn(`[extract-gallery] 未找到分类表 ${catPath}，所有图片归为「未分类」`);
      return {};
    }
    throw err;
  }
}

/**
 * 以既有格式（`JSON.stringify(data, null, 2)`）原子写入输出文件。
 *
 * 委托给 `scripts/lib/atomic-write.mjs`：此处只负责序列化，不再重复实现
 * 「临时文件 + rename」那套逻辑（同一套逻辑只保留一份，避免两处各自漂移）。
 * 失败时会清理临时文件并向外抛出，由 main() 决定 exitCode 且不触碰已有输出。
 *
 * @param {string} outPath
 * @param {unknown} data
 */
export function writeJsonAtomic(outPath, data) {
  writeFileAtomic(outPath, JSON.stringify(data, null, 2));
}

export function main() {
  const htmlPath = resolveFromScript(process.env.GALLERY_HTML_PATH || DEFAULT_PATHS.html);
  const catPath = resolveFromScript(process.env.GALLERY_CATEGORIES_PATH || DEFAULT_PATHS.categories);
  const outPath = resolveFromScript(process.env.GALLERY_OUT_PATH || DEFAULT_PATHS.out);

  let merged;
  try {
    const images = loadGallerySource(htmlPath);
    const categories = loadCategories(catPath);
    merged = mergeCategories(images, categories);
  } catch (err) {
    // 任何校验失败都不写文件：不能让生成型数据被错误内容覆盖
    console.error(`[extract-gallery] ${err.message}`);
    process.exitCode = 1;
    return;
  }

  try {
    writeJsonAtomic(outPath, merged);
  } catch (err) {
    console.error(`[extract-gallery] 写入 ${outPath} 失败: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Successfully generated gallery.json with ${merged.length} images.`);
}

// CLI 直跑守卫：仅当作为脚本直接运行时才执行 main()（import 时跳过，便于测试）
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main();
}
