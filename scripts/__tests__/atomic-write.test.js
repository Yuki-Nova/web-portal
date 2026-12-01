import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeFileAtomic } from '../lib/atomic-write.mjs';

/**
 * writeFileAtomic 的机制测试。
 *
 * 这里刻意不只看「写完的内容对不对」——直写也能满足它；必须断言
 * **确实经过临时文件 + rename**（变异：把临时写+rename 换成一行直写，本文件会红）。
 * 所有被 monkeypatch 的 fs 方法都在 finally 里 mockRestore。
 */

const makeDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'atomic-write-'));
const tmpResidue = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'));

describe('writeFileAtomic：成功路径', () => {
  it('恰好一次 rename，源目录=目标目录、源以 .tmp 结尾、源≠目标，且无残留', () => {
    const dir = makeDir();
    const target = path.join(dir, 'out.json');
    const calls = [];
    const realRename = fs.renameSync;
    const spy = vi.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
      calls.push({ from, to });
      return realRename(from, to);
    });

    try {
      writeFileAtomic(target, '{"ok":true}');

      expect(calls).toHaveLength(1);
      const { from, to } = calls[0];
      expect(to).toBe(target);
      expect(from).not.toBe(to);
      expect(path.dirname(from)).toBe(path.dirname(target));
      expect(from.endsWith('.tmp')).toBe(true);
      expect(from.startsWith(path.join(path.dirname(target), '.'))).toBe(true);

      expect(fs.readFileSync(target, 'utf8')).toBe('{"ok":true}');
      expect(tmpResidue(dir)).toEqual([]);
    } finally {
      spy.mockRestore();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('writeFileAtomic：失败路径', () => {
  it('rename 抛错：原文件逐字节不变、无 .tmp 残留、错误被重新抛出', () => {
    const dir = makeDir();
    const target = path.join(dir, 'out.json');
    const original = Buffer.from('ORIGINAL-CONTENT');
    fs.writeFileSync(target, original);

    const boom = new Error('rename boom');
    const spy = vi.spyOn(fs, 'renameSync').mockImplementation(() => {
      throw boom;
    });

    try {
      expect(() => writeFileAtomic(target, 'NEW-CONTENT')).toThrow('rename boom');

      expect(fs.readFileSync(target).equals(original)).toBe(true);
      expect(fs.readFileSync(target, 'utf8')).toBe('ORIGINAL-CONTENT');
      expect(tmpResidue(dir)).toEqual([]);
      expect(fs.readdirSync(dir)).toEqual(['out.json']);
    } finally {
      spy.mockRestore();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('写临时文件抛错：原文件不变、无 .tmp 残留、错误被重新抛出', () => {
    const dir = makeDir();
    const target = path.join(dir, 'out.json');
    const original = Buffer.from('ORIGINAL-CONTENT');
    fs.writeFileSync(target, original);

    const boom = new Error('write boom');
    const spy = vi.spyOn(fs, 'writeFileSync').mockImplementation(() => {
      throw boom;
    });

    try {
      expect(() => writeFileAtomic(target, 'NEW-CONTENT')).toThrow('write boom');

      expect(fs.readFileSync(target).equals(original)).toBe(true);
      expect(tmpResidue(dir)).toEqual([]);
      expect(fs.readdirSync(dir)).toEqual(['out.json']);
    } finally {
      spy.mockRestore();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
