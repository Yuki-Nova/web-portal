import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  extractGalleryData,
  mergeCategories,
  validateImages,
  validateCategories,
  resolveFromScript,
  writeJsonAtomic,
  DEFAULT_PATHS
} from '../extract-gallery.js';

/**
 * extract-gallery.js 的纯逻辑测试（不依赖外部相册仓库）。
 */

const sampleImages = [
  {
    key: 'img/a.png',
    name: 'a.png',
    url: 'https://img.example/a.png',
    thumb: 'https://img.example/a.png?w=600',
    time: '2026-08-05T02:19:12.000Z'
  },
  {
    key: 'img/b.png',
    name: 'b.png',
    url: 'https://img.example/b.png',
    thumb: 'https://img.example/b.png?w=600',
    time: ''
  }
];

const wrap = (attrs, body) => `<html><body><script ${attrs}>${body}</script></body></html>`;

describe('extractGalleryData', () => {
  it('解析 id/type 属性任意顺序、单双引号的快照', () => {
    const body = JSON.stringify(sampleImages);
    expect(extractGalleryData(wrap('id="gallery-data" type="application/json"', body))).toEqual(sampleImages);
    expect(
      extractGalleryData(wrap("type='application/json' src='x.js' id='gallery-data'", body))
    ).toEqual(sampleImages);
    expect(extractGalleryData(wrap('type=application/json id=gallery-data', body))).toEqual(sampleImages);
  });

  it('忽略其它 script 标签', () => {
    const body = JSON.stringify(sampleImages);
    const html =
      '<script src="assets/js/gallery.js"></script>' +
      '<script type="text/template" id="gallery-data">not json</script>' +
      wrap('id="gallery-data" type="application/json"', body);
    expect(extractGalleryData(html)).toEqual(sampleImages);
  });

  it('找不到标签 → 抛错', () => {
    expect(() => extractGalleryData('<html></html>')).toThrow('未找到');
    expect(() => extractGalleryData('')).toThrow('HTML 内容为空');
  });

  it('标签内容不是合法 JSON → 抛错', () => {
    expect(() => extractGalleryData(wrap('id="gallery-data" type="application/json"', '{oops'))).toThrow(
      'gallery-data 不是合法 JSON'
    );
  });
});

describe('mergeCategories', () => {
  it('按 key 填分类，缺失归「未分类」，字段顺序固定', () => {
    const merged = mergeCategories(sampleImages, { 'img/a.png': '反月雅士' });
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({
      key: 'img/a.png',
      name: 'a.png',
      url: 'https://img.example/a.png',
      thumb: 'https://img.example/a.png?w=600',
      time: '2026-08-05T02:19:12.000Z',
      category: '反月雅士'
    });
    expect(Object.keys(merged[0])).toEqual(['key', 'name', 'url', 'thumb', 'time', 'category']);
    expect(merged[1].category).toBe('未分类');
  });

  it('分类表为空 / null 时全部归「未分类」', () => {
    expect(mergeCategories(sampleImages, {}).every((x) => x.category === '未分类')).toBe(true);
    expect(mergeCategories(sampleImages, null).every((x) => x.category === '未分类')).toBe(true);
  });

  it('不修改输入数组', () => {
    const input = structuredClone(sampleImages);
    mergeCategories(input, {});
    expect(input).toEqual(sampleImages);
  });
});

describe('validateImages', () => {
  it('接受合法快照（time 允许空）', () => {
    expect(() => validateImages(sampleImages)).not.toThrow();
  });

  it('拒绝非数组 / 空数组', () => {
    expect(() => validateImages(null)).toThrow('非空数组');
    expect(() => validateImages({})).toThrow('非空数组');
    expect(() => validateImages([])).toThrow('非空数组');
  });

  it('拒绝缺失或非字符串的 key/name/url/thumb', () => {
    for (const field of ['key', 'name', 'url', 'thumb']) {
      const bad = structuredClone(sampleImages);
      delete bad[0][field];
      expect(() => validateImages(bad), field).toThrow(field);

      const bad2 = structuredClone(sampleImages);
      bad2[0][field] = 42;
      expect(() => validateImages(bad2), field).toThrow(field);
    }
  });

  it('time 允许空字符串，但拒绝非字符串', () => {
    const ok = structuredClone(sampleImages);
    ok[0].time = '';
    expect(() => validateImages(ok)).not.toThrow();

    const bad = structuredClone(sampleImages);
    bad[0].time = 123;
    expect(() => validateImages(bad)).toThrow('time');
  });
});

describe('validateCategories', () => {
  it('接受字符串 → 字符串对象', () => {
    expect(() => validateCategories({ 'img/a.png': '分类' })).not.toThrow();
    expect(() => validateCategories({})).not.toThrow();
  });

  it('拒绝数组 / null / 非字符串值', () => {
    expect(() => validateCategories([])).toThrow('字符串 → 字符串');
    expect(() => validateCategories(null)).toThrow('字符串 → 字符串');
    expect(() => validateCategories({ a: 1 })).toThrow('必须映射到字符串');
  });
});

describe('路径与原子写', () => {
  it('默认值是绝对路径，且相对路径按脚本位置解析（与 cwd 无关）', () => {
    expect(path.isAbsolute(DEFAULT_PATHS.html)).toBe(true);
    expect(path.isAbsolute(DEFAULT_PATHS.categories)).toBe(true);
    expect(path.isAbsolute(DEFAULT_PATHS.out)).toBe(true);
    const scriptsDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
    // scripts/ 的上一级是项目根：默认 out 指向 <项目根>/public/gallery.json
    expect(DEFAULT_PATHS.out).toBe(path.join(scriptsDir, '..', 'public', 'gallery.json'));
    // 默认数据源与历史行为等价：项目根再上一级（同级工作区）的 my-oss-gallery
    expect(DEFAULT_PATHS.html).toBe(path.join(scriptsDir, '..', '..', 'my-oss-gallery', 'docs', 'index.html'));
    expect(resolveFromScript('./x.json')).toBe(path.join(scriptsDir, 'x.json'));
    expect(resolveFromScript(path.join(os.tmpdir(), 'x.json'))).toBe(path.join(os.tmpdir(), 'x.json'));
  });

  it('writeJsonAtomic 与 JSON.stringify(…, null, 2) 字节一致', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-test-'));
    const out = path.join(dir, 'gallery.json');
    try {
      writeJsonAtomic(out, sampleImages);
      expect(fs.readFileSync(out, 'utf8')).toBe(JSON.stringify(sampleImages, null, 2));
      // 不留临时文件
      expect(fs.readdirSync(dir)).toEqual(['gallery.json']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('writeJsonAtomic 委托给 writeFileAtomic（走临时文件 + rename，而非直写）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-test-'));
    const out = path.join(dir, 'gallery.json');
    const calls = [];
    const realRename = fs.renameSync;
    const spy = vi.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
      calls.push({ from, to });
      return realRename(from, to);
    });
    try {
      writeJsonAtomic(out, sampleImages);

      // 直写实现不会有 rename；这里钉死「委托给共享的原子写实现」
      expect(calls).toHaveLength(1);
      expect(calls[0].to).toBe(out);
      expect(calls[0].from.endsWith('.tmp')).toBe(true);
    } finally {
      spy.mockRestore();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('writeJsonAtomic 失败时重新抛出且不留临时文件、旧内容不变', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-test-'));
    const out = path.join(dir, 'gallery.json');
    fs.writeFileSync(out, 'OLD', 'utf8');
    const spy = vi.spyOn(fs, 'renameSync').mockImplementation(() => {
      throw new Error('rename boom');
    });
    try {
      expect(() => writeJsonAtomic(out, sampleImages)).toThrow('rename boom');
      expect(fs.readFileSync(out, 'utf8')).toBe('OLD');
      expect(fs.readdirSync(dir)).toEqual(['gallery.json']);
    } finally {
      spy.mockRestore();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('CLI：env 覆盖 + 失败不写文件', () => {
  const scriptPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'extract-gallery.js');

  const makeFixture = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-cli-'));
    const htmlPath = path.join(dir, 'index.html');
    const catPath = path.join(dir, 'categories.json');
    const outPath = path.join(dir, 'gallery.json');
    fs.writeFileSync(
      htmlPath,
      wrap('id="gallery-data" type="application/json"', JSON.stringify(sampleImages)),
      'utf8'
    );
    fs.writeFileSync(catPath, JSON.stringify({ 'img/a.png': '分类甲' }), 'utf8');
    return { dir, htmlPath, catPath, outPath };
  };

  it('从任意 cwd 运行，输出与直接调用结果一致', () => {
    const fx = makeFixture();
    try {
      const result = spawnSync(
        process.execPath,
        [scriptPath],
        {
          cwd: os.tmpdir(), // 刻意不在项目目录
          env: {
            ...process.env,
            GALLERY_HTML_PATH: fx.htmlPath,
            GALLERY_CATEGORIES_PATH: fx.catPath,
            GALLERY_OUT_PATH: fx.outPath
          },
          encoding: 'utf8'
        }
      );
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toContain('Successfully generated gallery.json with 2 images');
      expect(fs.readFileSync(fx.outPath, 'utf8')).toBe(
        JSON.stringify(mergeCategories(sampleImages, { 'img/a.png': '分类甲' }), null, 2)
      );
    } finally {
      fs.rmSync(fx.dir, { recursive: true, force: true });
    }
  });

  it('HTML 里没有快照 → exit 1 且保留旧输出文件', () => {
    const fx = makeFixture();
    try {
      fs.writeFileSync(fx.outPath, 'OLD', 'utf8');
      fs.writeFileSync(fx.htmlPath, '<html><script src="gallery.js"></script></html>', 'utf8');

      const result = spawnSync(process.execPath, [scriptPath], {
        cwd: os.tmpdir(),
        env: {
          ...process.env,
          GALLERY_HTML_PATH: fx.htmlPath,
          GALLERY_CATEGORIES_PATH: fx.catPath,
          GALLERY_OUT_PATH: fx.outPath
        },
        encoding: 'utf8'
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('未找到');
      expect(fs.readFileSync(fx.outPath, 'utf8')).toBe('OLD');
    } finally {
      fs.rmSync(fx.dir, { recursive: true, force: true });
    }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
