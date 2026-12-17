/**
 * 诗词「星轨雕版诗笺」PNG 渲染器（纯 canvas，零依赖，浏览器端运行）。
 * 支持夜幕天文台（dark）与冷雪釉（light）双主题，且自动剔除 Markdown 图片语法。
 */
const THEMES = {
  dark: {
    paper: '#090e1a',
    card: '#111827',
    ink: '#edf2f7',
    inkFaint: '#94a3b8',
    accent: '#5eead4',
    seal: '#f06449',
    sealText: '#fffaf8',
    hairline: 'rgba(148, 163, 184, 0.22)',
  },
  light: {
    paper: '#f5f7fb',
    card: '#ffffff',
    ink: '#0f172a',
    inkFaint: '#475569',
    accent: '#0f766e',
    seal: '#c83e37',
    sealText: '#fffaf8',
    hairline: 'rgba(15, 23, 42, 0.14)',
  },
};

const FONT_SERIF = '"Noto Serif SC", "Songti SC", "STSong", serif';
const FONT_MONO = '"JetBrains Mono", "Inter", monospace';

const CHAR_SIZE = 56;
const CHAR_LINE = 1.2;
const COL_STEP = 84;
const TITLE_SIZE = 40;
const META_SIZE = 19;
const GROUP_GAP = 34;
const BAND_COLUMNS = 10;
const BAND_GAP = 62;

function sliceClauses(line) {
  return line
    .split(/(?<=[，。；：、？！,.!?;])/)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function toGroups(lines) {
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .map(sliceClauses)
    .filter((group) => group.length > 0);
}

/**
 * 清理 Markdown 正文中的图片语法、代码块与排版符号，只抽取纯诗行切分为竖排组。
 */
export function splitPoemGroups(body) {
  const cleaned = String(body ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#]/g, '');
  return toGroups(cleaned.split(/\r?\n/));
}

export function splitGroupsFromHtml(html) {
  const text = String(html ?? '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/&amp;/gi, '&');

  return toGroups(text.split(/\r?\n/));
}

/**
 * 渲染卡片并返回 canvas。
 * @param {{title: string, groups: string[][], date?: string, tags?: string[], seal?: string, brand?: string}} data
 * @param {{scale?: number, theme?: 'dark'|'light'}} [options]
 */
export function renderPoemCard(data, options = {}) {
  const scale = options.scale ?? 2;
  const activeTheme =
    options.theme ||
    (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light'
      ? 'light'
      : 'dark');
  const palette = THEMES[activeTheme] || THEMES.dark;

  const { title = '', groups = [], date = '', tags = [], seal = '雪', brand = 'yukinova.top' } = data;

  const columns = [];
  groups.slice(0, 16).forEach((group, groupIndex) => {
    group.slice(0, 8).forEach((clause, clauseIndex) => {
      columns.push({
        text: clause,
        gapBefore: clauseIndex === 0 && groupIndex > 0 ? GROUP_GAP : 0,
      });
    });
  });
  if (columns.length === 0) columns.push({ text: title || '（无正文）', gapBefore: 0 });

  const bands = [];
  for (let i = 0; i < columns.length; i += BAND_COLUMNS) {
    const slice = columns.slice(i, i + BAND_COLUMNS).map((c, idx) => ({
      ...c,
      gapBefore: idx === 0 ? 0 : c.gapBefore,
    }));
    bands.push({
      columns: slice,
      width: slice.reduce((sum, c) => sum + COL_STEP + c.gapBefore, 0),
      lines: Math.max(1, ...slice.map((c) => [...c.text].length)),
    });
  }

  const padX = 104;
  const padTop = 148;
  const padBottom = 136;
  const bandsWidth = Math.max(...bands.map((b) => b.width));
  const bandsHeight = bands.reduce((sum, b) => sum + b.lines * CHAR_SIZE * CHAR_LINE, 0);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = `600 ${TITLE_SIZE}px ${FONT_SERIF}`;
  const titleWidth = ctx.measureText(title).width;
  const metaText = [date, ...(tags ?? [])].filter(Boolean).join(' · ');
  ctx.font = `${META_SIZE}px ${FONT_MONO}`;
  const metaWidth = metaText ? ctx.measureText(metaText).width : 0;

  const contentWidth = padX * 2 + Math.max(bandsWidth + 24, titleWidth + metaWidth + 64);
  const width = Math.max(580, contentWidth);
  const height = Math.max(640, padTop + bandsHeight + (bands.length - 1) * BAND_GAP + padBottom);

  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);

  // 背景与光学内框
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = palette.card;
  ctx.fillRect(24, 24, width - 48, height - 48);

  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // 顶部极光细线装饰
  ctx.fillStyle = palette.accent;
  ctx.fillRect(24, 24, Math.min(180, width - 48), 3);

  // 标题
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.ink;
  ctx.font = `600 ${TITLE_SIZE}px ${FONT_SERIF}`;
  ctx.fillText(title, padX - 24, 102);

  // 副信息
  if (metaText) {
    ctx.fillStyle = palette.inkFaint;
    ctx.font = `${META_SIZE}px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(metaText, width - (padX - 24), 98);
    ctx.textAlign = 'left';
  }

  // 正文竖排
  ctx.font = `${CHAR_SIZE}px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.ink;
  let bandTop = padTop;
  bands.forEach((band) => {
    let cursorX = width - padX;
    band.columns.forEach((column) => {
      cursorX -= column.gapBefore;
      const cx = cursorX - CHAR_SIZE / 2;
      [...column.text].forEach((ch, charIndex) => {
        const cy = bandTop + CHAR_SIZE / 2 + charIndex * CHAR_SIZE * CHAR_LINE;
        ctx.fillText(ch, cx, cy);
      });
      cursorX -= COL_STEP;
    });
    bandTop += band.lines * CHAR_SIZE * CHAR_LINE + BAND_GAP;
  });

  // 朱砂方印（2px 锐利篆印）
  const sealSize = 72;
  const sealX = padX - 24;
  const sealY = height - padBottom + 24;
  ctx.fillStyle = palette.seal;
  ctx.fillRect(sealX, sealY, sealSize, sealSize);
  ctx.fillStyle = palette.sealText;
  ctx.font = `700 42px ${FONT_SERIF}`;
  ctx.fillText(seal, sealX + sealSize / 2, sealY + sealSize / 2 + 2);

  // 落款
  ctx.fillStyle = palette.inkFaint;
  ctx.font = `18px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(brand, sealX + sealSize + 18, sealY + sealSize - 10);

  return canvas;
}

export function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('canvas.toBlob 返回空'));
    }, 'image/png');
  });
}
