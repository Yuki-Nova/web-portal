import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

function stripWoffFallback(css) {
  return css.replace(/,\s*url\([^)]+\.woff\)\s*format\(['"]woff['"]\)/g, '');
}

function rewriteUrls(css, pkgPrefix) {
  return css.replace(/url\(\s*['"]?\.\/files\/([^)'"]+)['"]?\s*\)/g, `url('${pkgPrefix}/files/$1')`);
}

function readPkgCss(relPath) {
  const fullPath = path.join(projectRoot, 'node_modules', relPath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`找不到字体 CSS: ${fullPath}`);
  }
  return fs.readFileSync(fullPath, 'utf8');
}

function buildFontsCss() {
  const noto400 = rewriteUrls(
    stripWoffFallback(readPkgCss('@fontsource/noto-serif-sc/400.css')),
    '@fontsource/noto-serif-sc'
  );

  const noto600 = rewriteUrls(
    stripWoffFallback(readPkgCss('@fontsource/noto-serif-sc/600.css')).replace(
      /font-weight:\s*600;/g,
      'font-weight: 600 700;'
    ),
    '@fontsource/noto-serif-sc'
  );

  const jetbrains400 = rewriteUrls(
    stripWoffFallback(readPkgCss('@fontsource/jetbrains-mono/latin-400.css')),
    '@fontsource/jetbrains-mono'
  );

  const wenkaiScreen = rewriteUrls(
    stripWoffFallback(readPkgCss('lxgw-wenkai-screen-webfont/lxgwwenkaiscreen.css')),
    'lxgw-wenkai-screen-webfont'
  );

  const header = `/* 由 scripts/sync-fonts.mjs 生成：自托管 unicode-range woff2 切片（无 .woff/.ttf 回退） */\n`;
  return [header, noto400.trim(), noto600.trim(), jetbrains400.trim(), wenkaiScreen.trim(), ''].join('\n\n');
}

const outPath = path.join(projectRoot, 'src', 'styles', 'fonts.css');
const output = buildFontsCss();

if (/\.woff['")]|\.ttf['")]/i.test(output)) {
  throw new Error('生成的 fonts.css 仍包含 .woff 或 .ttf 引用');
}

fs.writeFileSync(outPath, output, 'utf8');
const faceCount = (output.match(/@font-face/g) || []).length;
console.log(`[sync-fonts] 已生成 ${path.relative(projectRoot, outPath)}（${faceCount} 条 @font-face）`);
