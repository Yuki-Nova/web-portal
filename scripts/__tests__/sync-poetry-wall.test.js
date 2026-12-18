import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncPoetryWall } from '../sync-poetry-wall.mjs';

/**
 * sync-poetry-wall.mjs 的回归测试。
 *
 * 该脚本是 `npm run build` 的第一步，过去零覆盖：
 * 去掉 `process.exitCode = 1`、或把原子写改成直写，都没有用例会红。
 *
 * 所有用例都把 targetJson 指向临时目录，绝不写 `src/data/poetry-wall.json`。
 */

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const realBlogDir = path.join(projectRoot, 'src', 'content', 'blog');
const committedJson = path.join(projectRoot, 'src', 'data', 'poetry-wall.json');

const makeDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'poetry-wall-'));
const tmpResidue = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'));

afterEach(() => {
  // 用例可能把 process.exitCode 置 1，必须恢复，否则 vitest 进程以非零码退出
  process.exitCode = 0;
});

describe('syncPoetryWall：输入缺失', () => {
  it('blogDir 不存在 → exitCode=1，且目标文件未被写入', () => {
    const dir = makeDir();
    const target = path.join(dir, 'poetry-wall.json');
    try {
      expect(process.exitCode).toBeFalsy();

      const result = syncPoetryWall({
        blogDir: path.join(dir, 'no-such-blog-dir'),
        targetJson: target
      });

      expect(result).toBe(null);
      expect(process.exitCode).toBe(1);
      expect(fs.existsSync(target)).toBe(false);
      expect(fs.readdirSync(dir)).toEqual([]);
    } finally {
      process.exitCode = 0;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('syncPoetryWall：输出结构', () => {
  it('单篇 Markdown 生成的对象字段顺序与整体排序符合既有约定', () => {
    const dir = makeDir();
    const blog = path.join(dir, 'blog');
    const target = path.join(dir, 'poetry-wall.json');
    fs.mkdirSync(blog);
    try {
      fs.writeFileSync(
        path.join(blog, '旧篇.md'),
        "---\ntitle: '旧篇'\ndate: '2024-01-02 10:00:00'\ncategories:\n  - 诗\ntags:\n  - 七绝\n---\n\n第一段\n\n第二段\n",
        'utf8'
      );
      fs.writeFileSync(
        path.join(blog, '新 篇.md'),
        "---\ntitle: 新 篇\ndate: '2026-03-04 08:00:00'\n---\n\n只有正文\n",
        'utf8'
      );

      const result = syncPoetryWall({ blogDir: blog, targetJson: target });
      expect(result).toEqual({ count: 2 });

      const poems = JSON.parse(fs.readFileSync(target, 'utf8'));
      // 日期降序：2026 的排在前面
      expect(poems.map((p) => p.title)).toEqual(['新 篇', '旧篇']);

      // 字段顺序固定：slug / title / date / categories / tags / content
      expect(Object.keys(poems[0])).toEqual(['slug', 'title', 'date', 'categories', 'tags', 'content']);
      expect(poems[0]).toEqual({
        slug: '新-篇',
        title: '新 篇',
        date: '2026-03-04',
        categories: [],
        tags: [],
        content: '<p>只有正文</p>\n'
      });
      expect(poems[1]).toEqual({
        slug: '旧篇',
        title: '旧篇',
        date: '2024-01-02',
        categories: ['诗'],
        tags: ['七绝'],
        content: '<p>第一段</p>\n<p>第二段</p>\n'
      });
    } finally {
      process.exitCode = 0;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('分类包含「随笔」的文章不写入诗词墙', () => {
    const dir = makeDir();
    const blog = path.join(dir, 'blog');
    const target = path.join(dir, 'poetry-wall.json');
    fs.mkdirSync(blog);
    try {
      fs.writeFileSync(
        path.join(blog, '诗作.md'),
        "---\ntitle: 诗作\ndate: '2026-12-01 10:00:00'\ncategories:\n  - 诗\n---\n\n山色\n",
        'utf8'
      );
      fs.writeFileSync(
        path.join(blog, '随笔篇.md'),
        "---\ntitle: 随笔篇\ndate: '2026-12-18 14:00:00'\ncategories:\n  - 随笔\ntags:\n  - 随笔\n---\n\n一段随笔正文\n",
        'utf8'
      );

      const result = syncPoetryWall({ blogDir: blog, targetJson: target });
      expect(result).toEqual({ count: 1 });

      const poems = JSON.parse(fs.readFileSync(target, 'utf8'));
      expect(poems.map((p) => p.title)).toEqual(['诗作']);
    } finally {
      process.exitCode = 0;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('syncPoetryWall：钉死真实仓库产出', () => {
  it('真实 content/blog 的产出与已提交的 poetry-wall.json 逐字节相同', () => {
    const dir = makeDir();
    const target = path.join(dir, 'poetry-wall.json');
    try {
      const committed = fs.readFileSync(committedJson);
      const result = syncPoetryWall({ blogDir: realBlogDir, targetJson: target });

      expect(result).toEqual({ count: 81 });
      // 直接用 Buffer 比较：任何字段顺序/缩进/排序变化都会被钉出来
      expect(fs.readFileSync(target).equals(committed)).toBe(true);
      expect(fs.readFileSync(target, 'utf8')).toBe(committed.toString('utf8'));
    } finally {
      process.exitCode = 0;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('syncPoetryWall：写入方式', () => {
  it('走一次 rename、无 .tmp 残留', () => {
    const dir = makeDir();
    const blog = path.join(dir, 'blog');
    const target = path.join(dir, 'poetry-wall.json');
    fs.mkdirSync(blog);
    fs.writeFileSync(path.join(blog, '一篇.md'), '---\ntitle: 一篇\n---\n\n正文\n', 'utf8');

    const calls = [];
    const realRename = fs.renameSync;
    const spy = vi.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
      calls.push({ from, to });
      return realRename(from, to);
    });

    try {
      syncPoetryWall({ blogDir: blog, targetJson: target });

      expect(calls).toHaveLength(1);
      expect(calls[0].to).toBe(target);
      expect(calls[0].from).not.toBe(target);
      expect(calls[0].from.endsWith('.tmp')).toBe(true);
      expect(tmpResidue(dir)).toEqual([]);
      expect(JSON.parse(fs.readFileSync(target, 'utf8')).map((p) => p.title)).toEqual(['一篇']);
    } finally {
      spy.mockRestore();
      process.exitCode = 0;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
