/**
 * 诗词墙与主题策展按需索引端点（/poems-index.json）。
 * 直接从 Astro Content Collection 读取权威 slug 与正文，
 * 结构化拆出段落诗行与附图，避免把 28KB 数据内联进 HTML props 或使用 raw v-html。
 */
import { getCollection } from 'astro:content';
import { classifyPoemTheme, guessPatternForPoem } from '../utils/poem-themes.js';

const IMG_MD_RE = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

function formatDate(d) {
  if (!d) return '';
  const dateObj = new Date(d);
  if (Number.isNaN(dateObj.getTime())) return '';
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parsePoemBody(rawBody = '') {
  const images = [];
  const withoutImgs = String(rawBody).replace(IMG_MD_RE, (_, alt, src) => {
    images.push({ alt: (alt || '').trim(), src: src.trim() });
    return '';
  });

  const stanzas = withoutImgs
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .map((block) =>
      block
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
    )
    .filter((lines) => lines.length > 0);

  const flatLines = stanzas.flat();
  const rawText = stanzas.map((s) => s.join('\n')).join('\n\n');

  return { stanzas, flatLines, images, rawText };
}

export async function GET() {
  const posts = await getCollection('blog');

  const sorted = [...posts].sort((a, b) => {
    const da = a.data.date ? new Date(a.data.date).getTime() : 0;
    const db = b.data.date ? new Date(b.data.date).getTime() : 0;
    if (db !== da) return db - da;
    return a.data.title.localeCompare(b.data.title, 'zh-CN');
  });

  const payload = sorted.map((post) => {
    const slug = post.id.replace(/\.md$/, '');
    const categories = post.data.categories || [];
    const tags = post.data.tags || [];
    const theme = classifyPoemTheme(post.data.title);
    const patternHint = guessPatternForPoem(post.data.title, tags);
    const { stanzas, flatLines, images, rawText } = parsePoemBody(post.body || '');

    return {
      slug,
      title: post.data.title,
      date: formatDate(post.data.date),
      categories,
      tags,
      themeId: theme.id,
      themeName: theme.name,
      patternId: patternHint.id,
      patternLabel: patternHint.label,
      stanzas,
      lines: flatLines,
      images,
      rawText,
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
