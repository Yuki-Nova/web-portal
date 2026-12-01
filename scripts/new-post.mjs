import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { exec } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { syncPoetryWall } from './sync-poetry-wall.mjs';
import { writeFileAtomic } from './lib/atomic-write.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const blogDir = path.join(projectRoot, 'src', 'content', 'blog');

function askQuestion(rl, query, defaultVal = '') {
  return new Promise((resolve) => {
    const prompt = defaultVal ? `${query} [默认: ${defaultVal}]: ` : `${query}: `;
    rl.question(prompt, (answer) => {
      resolve(answer.trim() || defaultVal);
    });
  });
}

function formatDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const Y = date.getFullYear();
  const M = pad(date.getMonth() + 1);
  const D = pad(date.getDate());
  const h = pad(date.getHours());
  const m = pad(date.getMinutes());
  const s = pad(date.getSeconds());
  return `${Y}-${M}-${D} ${h}:${m}:${s}`;
}

/**
 * YAML 纯量转义：标题/分类/标签直接拼进 frontmatter，
 * 含 `:`、`#`、引号或 YAML 指示符时会被解析成错误结构（字段静默丢失/值被截断）。
 * 普通值保持原样，只有必要时才加引号，避免改变既有生成文件的观感。
 */
export function yamlScalar(value) {
  const s = String(value);
  const needsQuote =
    s === '' ||
    /^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(s) ||
    /:\s|\s#|:$/.test(s) ||
    /\s$/.test(s);
  if (!needsQuote) return s;
  // 单引号标量里 `'` 写成 `''`；其余字符原样，避免在双引号里引入非法转义
  return `'${s.replace(/'/g, "''")}'`;
}

async function main() {
  const args = process.argv.slice(2);
  let title = '';
  let category = '';
  let tag = '';

  // 命令行参数解析
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--cat' || args[i] === '-c') {
      category = args[++i];
    } else if (args[i] === '--tag' || args[i] === '-t') {
      tag = args[++i];
    } else if (!title && !args[i].startsWith('-')) {
      title = args[i];
    }
  }

  // 交互式补全
  if (!title) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    try {
      title = await askQuestion(rl, '请输入博文/诗词标题');
      if (!title) {
        console.error('未输入标题，已取消。');
        rl.close();
        process.exit(1);
      }
      category = await askQuestion(rl, '体裁 (诗 / 词 / 诗词)', '词');
      const defaultTag = category === '词' ? '词' : '七绝';
      tag = await askQuestion(rl, '标签 (七绝 / 七律 / 五律 / 词 / 古体)', defaultTag);
    } finally {
      rl.close();
    }
  } else {
    if (!category) category = '词';
    if (!tag) tag = category === '词' ? '词' : '七绝';
  }

  // 清洗文件名特殊字符
  const safeTitle = title.replace(/[\\/:*?"<>|]/g, '').trim();
  if (!safeTitle) {
    // 标题全由非法字符组成时会落到 `blog/.md`，后续构建把它当成文章标题空串。
    // 直接拒绝，不要写半成品文件。
    console.error('[new-post] 标题清洗后为空（只含 /\\:*?"<>| 或空白），已取消。');
    process.exit(1);
  }
  const filePath = path.join(blogDir, `${safeTitle}.md`);

  if (fs.existsSync(filePath)) {
    console.log(`[new-post] 文件已存在: ${filePath}`);
  } else {
    const nowStr = formatDate();
    const content = `---
title: ${yamlScalar(title)}
date: '${nowStr}'
categories:
  - ${yamlScalar(category)}
tags:
  - ${yamlScalar(tag)}
---

`;

    writeFileAtomic(filePath, content);
    console.log(`[new-post] 成功创建博文: ${path.relative(projectRoot, filePath)}`);

    // 自动同步到诗词墙
    syncPoetryWall();
    if (process.exitCode) return;
  }

  // 尝试使用 VS Code 打开。
  // 必须走 shell：Windows 上 `code` 是 .cmd/shell 脚本，execFile 直接 spawn 会 ENOENT。
  // 文件名已剔除 `" < > | : * ? / \` 等 shell 敏感字符，双引号包裹参数即可。
  exec(`code "${filePath}"`, (err) => {
    if (err) {
      console.log(`[new-post] 编辑器未唤起，请手动编辑: ${filePath}`);
    } else {
      console.log(`[new-post] 已在 VS Code 中打开文件。`);
    }
  });
}

// CLI 直跑守卫：仅当作为脚本直接运行时才执行 main()（import 时跳过，便于测试 yamlScalar）
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => {
    console.error('[new-post] 错误:', err);
    process.exit(1);
  });
}
