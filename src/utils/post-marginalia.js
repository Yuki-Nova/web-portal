import {
  getRhymeGroups,
  RHYME_BOOK_LABELS,
} from '../poetry-engine/index.js';

const POETRY_MARKERS = new Set(['诗', '词', '诗词', '七绝', '七律', '五律', '古体', '绝句', '律诗']);
const CLAUSE_END_RE = /[。！？；.!?\n]+/;
const CJK_RE = /[\u4e00-\u9fff]/;

function extractCandidateEnds(body) {
  const cleaned = String(body || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s.*$/gm, '')
    .replace(/`[^`]*`/g, '');

  const clauses = cleaned
    .split(CLAUSE_END_RE)
    .map((s) => s.trim())
    .filter(Boolean);

  const ends = [];
  for (const clause of clauses) {
    for (let i = clause.length - 1; i >= 0; i -= 1) {
      if (CJK_RE.test(clause[i])) {
        ends.push(clause[i]);
        break;
      }
    }
  }
  return ends;
}

function findDominantGroup(chars, book) {
  const counts = new Map();
  for (const ch of chars) {
    const groups = getRhymeGroups(ch, book);
    for (const g of groups) {
      counts.set(g, (counts.get(g) || 0) + 1);
    }
  }
  let bestGroup = null;
  let bestCount = 0;
  for (const [group, count] of counts.entries()) {
    if (count > bestCount) {
      bestGroup = group;
      bestCount = count;
    }
  }
  if (!bestGroup || bestCount < 2) return null;

  const matchedChars = [];
  for (const ch of chars) {
    const groups = getRhymeGroups(ch, book);
    if (groups.includes(bestGroup) && !matchedChars.includes(ch)) {
      matchedChars.push(ch);
    }
  }
  return { group: bestGroup, count: bestCount, matchedChars };
}

/**
 * 构建期为诗词文章生成温和的韵部按语（不报误判错误，只提供韵书与韵部参考）。
 * @param {{ body?: string, data?: { categories?: string[], tags?: string[] } }} post
 */
export function buildPostMarginalia(post) {
  const cats = post?.data?.categories || [];
  const tags = post?.data?.tags || [];
  const labels = [...cats, ...tags];
  if (!labels.some((l) => POETRY_MARKERS.has(l))) return null;

  const ends = extractCandidateEnds(post?.body || '');
  if (ends.length < 2) return null;

  const isCi = labels.some((l) => l === '词' || l === '诗词');
  const booksToTry = isCi ? ['cilin', 'xinyun'] : ['pingshui', 'xinyun'];

  let best = null;
  for (const book of booksToTry) {
    const hit = findDominantGroup(ends, book);
    if (hit && (!best || hit.count > best.count)) {
      best = { book, ...hit };
    }
  }

  if (!best) return null;

  const genre = tags[0] || cats[0] || '';
  const bookLabel = RHYME_BOOK_LABELS[best.book] || best.book;
  const charsText = best.matchedChars.slice(0, 6).join('、');

  return {
    genre,
    bookLabel,
    group: best.group,
    charsText,
    summary: `${bookLabel} · ${best.group}（${charsText}）`,
  };
}
