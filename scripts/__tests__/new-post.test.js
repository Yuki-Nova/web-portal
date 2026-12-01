import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeFileAtomic } from '../lib/atomic-write.mjs';
import { yamlScalar } from '../new-post.mjs';

describe('writeFileAtomic', () => {
  it('写出的内容与输入完全一致，且不留临时文件', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atomic-test-'));
    const target = path.join(dir, 'out.json');
    try {
      fs.writeFileSync(target, 'OLD', 'utf8');
      writeFileAtomic(target, '{"a":1}');
      expect(fs.readFileSync(target, 'utf8')).toBe('{"a":1}');
      expect(fs.readdirSync(dir)).toEqual(['out.json']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('父目录不存在时自动创建', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atomic-test-'));
    try {
      const target = path.join(dir, 'nested', 'deep', 'out.json');
      writeFileAtomic(target, 'x');
      expect(fs.readFileSync(target, 'utf8')).toBe('x');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('yamlScalar（new-post frontmatter 转义）', () => {
  it('普通值保持原样', () => {
    expect(yamlScalar('七绝')).toBe('七绝');
    expect(yamlScalar('沁园春·雪')).toBe('沁园春·雪');
    expect(yamlScalar('永遇乐.voyager_01')).toBe('永遇乐.voyager_01');
  });

  it('含冒号/井号/引号/YAML 指示符时加单引号', () => {
    for (const raw of ['标题: 副标题', 'a #b', '"引号"', "'单引号'", '- 开头', '? 问号', '[括号]', '尾部 :']) {
      const out = yamlScalar(raw);
      expect(out, raw).toMatch(/^'.*'$/);
    }
    // 单引号出现在标量中间是合法 plain scalar，不必加引号
    expect(yamlScalar("it's")).toBe("it's");
    // 以引号开头则必须加引号，且单引号按 YAML 规则写成 ''
    expect(yamlScalar("'开头")).toBe("'''开头'");
    expect(yamlScalar("'开头")).not.toContain('\\');
  });

  it('空串加引号（避免 frontmatter 里出现空值）', () => {
    expect(yamlScalar('')).toBe("''");
  });
});
