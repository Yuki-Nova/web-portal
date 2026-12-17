<template>
  <section class="pattern-preview" :class="{ 'pp-embedded': embedded }">
    <header v-if="!embedded" class="pp-header">
      <div class="pp-title">
        <span class="pp-name">声律光谱矩阵</span>
        <span v-if="pattern" class="pp-meta tabular">
          {{ pattern.charCount || totalChars }} 字 · {{ sentenceCount }} 句
        </span>
      </div>
      <button class="pp-toggle" type="button" @click="collapsed = !collapsed">
        {{ collapsed ? '展开' : '收起' }}
      </button>
    </header>

    <!-- 多体变体切换 -->
    <div v-if="formats.length > 1 && (embedded || !collapsed)" class="pp-format-bar">
      <button
        v-for="(f, fi) in formats"
        :key="fi"
        type="button"
        class="pp-format-btn"
        :class="{ active: fi === formatIndex }"
        @click="emit('change-format', fi)"
      >
        {{ f.label }}
      </button>
    </div>

    <div
      v-if="(embedded || !collapsed) && sentences.length"
      ref="bodyRef"
      class="pp-body"
      :class="{ 'pp-body-tall': embedded }"
    >
      <div
        v-for="(s, si) in sentences"
        :key="si"
        :ref="(el) => setRowRef(si, el)"
        class="pp-row"
        :class="{ 'is-active': si === activeLine }"
        @click="onRowClick(si)"
      >
        <span class="pp-row-no tabular">{{ si + 1 }}</span>
        <div class="pp-cells">
          <button
            v-for="(tone, ci) in s.pattern"
            :key="ci"
            type="button"
            class="pp-cell"
            :class="[
              cellClass(tone, s.isRhyme && ci === s.pattern.length - 1),
              liveStateClass(si, ci),
              { 'is-pulsing': isPulsing(si, ci) }
            ]"
            :title="cellTitle(tone, s.isRhyme && ci === s.pattern.length - 1, si, ci)"
            @click.stop="onCellClick(si, ci)"
          >
            {{ cellGlyph(tone, si, ci) }}
          </button>
        </div>
        <span
          v-if="s.isRhyme"
          class="pp-rhyme-tag"
          :class="s.rhymeType === '仄韵' ? 'pp-rhyme-ze' : 'pp-rhyme-ping'"
        >
          {{ s.rhymeType || '韵' }}
        </span>
      </div>
    </div>

    <footer v-if="embedded || !collapsed" class="pp-legend">
      <span>○ 平</span>
      <span>● 仄</span>
      <span>◎ 可</span>
      <span class="pp-leg-ok">■ 合律</span>
      <span class="pp-leg-rhyme">■ 韵 / 失律</span>
    </footer>
  </section>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue';

const props = defineProps({
  pattern: { type: Object, default: null },
  formats: { type: Array, default: () => [] },
  formatIndex: { type: Number, default: 0 },
  pulsePos: { type: Object, default: null },
  activeLine: { type: Number, default: 0 },
  matchResults: { type: Array, default: () => [] },
  embedded: { type: Boolean, default: false },
});

const emit = defineEmits(['jump', 'change-format']);
const collapsed = ref(false);
const bodyRef = ref(null);
const rowRefs = ref({});

function setRowRef(si, el) {
  if (el) rowRefs.value[si] = el;
  else delete rowRefs.value[si];
}

const sentences = computed(() => props.pattern?.sentences || []);
const sentenceCount = computed(() => sentences.value.length);
const totalChars = computed(() =>
  sentences.value.reduce((sum, s) => sum + (s.pattern?.length || 0), 0)
);

// 过滤 skip/punct 后映射到模板格点 (si, ci)，兼容同行多句（sentenceIndex/patternCol）
const liveCellMap = computed(() => {
  const map = new Map();
  (props.matchResults || []).forEach((line, li) => {
    let fallbackCol = 0;
    (line || []).forEach((item) => {
      if (!item || item.status === 'skip') return;
      const si = typeof item.sentenceIndex === 'number' ? item.sentenceIndex : li;
      const ci = typeof item.patternCol === 'number' ? item.patternCol : fallbackCol;
      fallbackCol += 1;
      map.set(`${si}:${ci}`, item);
    });
  });
  return map;
});

function liveItem(si, ci) {
  return liveCellMap.value.get(`${si}:${ci}`) || null;
}

function liveStateClass(si, ci) {
  const item = liveItem(si, ci);
  if (!item) return '';
  if (item.status === 'tone-error' || item.status === 'rhyme-warn') return 'is-live-err';
  if (item.status === 'ok-rhyme') return 'is-live-rhyme-ok';
  if (item.status === 'ok') return 'is-live-ok';
  if (item.status === 'multi-tone') return 'is-live-multi';
  return '';
}

function scrollActiveIntoView(lineIdx) {
  nextTick(() => {
    const body = bodyRef.value;
    const row = rowRefs.value[lineIdx];
    if (!body || !row) return;
    const rowTop = row.offsetTop;
    const rowBottom = rowTop + row.offsetHeight;
    const viewTop = body.scrollTop;
    const viewBottom = viewTop + body.clientHeight;
    if (rowTop < viewTop + 12) {
      body.scrollTo({ top: Math.max(0, rowTop - 24), behavior: 'smooth' });
    } else if (rowBottom > viewBottom - 12) {
      body.scrollTo({ top: Math.max(0, rowBottom - body.clientHeight + 24), behavior: 'smooth' });
    }
  });
}

watch(() => props.activeLine, (val) => {
  if (typeof val === 'number') scrollActiveIntoView(val);
});

watch(() => props.pattern?.id, () => {
  if (bodyRef.value) bodyRef.value.scrollTop = 0;
});

function isPulsing(si, ci) {
  return props.pulsePos && props.pulsePos.line === si && props.pulsePos.col === ci;
}

function cellGlyph(tone, si, ci) {
  const live = liveItem(si, ci);
  if (live?.char) return live.char;
  if (tone === '平') return '○';
  if (tone === '仄') return '●';
  if (tone === '可平可仄') return '◎';
  if (tone === '韵脚') return '◎';
  return '○';
}

function cellClass(tone, isRowEndRhyme) {
  return {
    'pp-ping': tone === '平',
    'pp-ze': tone === '仄',
    'pp-ke': tone === '可平可仄',
    'pp-yun': tone === '韵脚' || isRowEndRhyme,
  };
}

function cellTitle(tone, isRowEndRhyme, si, ci) {
  const base =
    tone === '平'
      ? '平声'
      : tone === '仄'
        ? '仄声'
        : tone === '可平可仄'
          ? '可平可仄'
          : tone === '韵脚'
            ? '韵脚'
            : tone;
  const expectLabel = isRowEndRhyme && tone !== '韵脚' ? `${base}（韵脚）` : base;
  const live = liveItem(si, ci);
  if (!live) return expectLabel;
  return `「${live.char}」实为${live.actual} · 应为${expectLabel}`;
}

function onCellClick(si, ci) {
  emit('jump', si, ci);
}

function onRowClick(si) {
  emit('jump', si, 0);
}
</script>

<style scoped>
.pattern-preview {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  padding: 14px 16px;
}

.pattern-preview.pp-embedded {
  background: transparent;
  border: 0;
  border-radius: 0;
  padding: 0;
}

.pp-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}

.pp-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.pp-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.pp-meta {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
}

.pp-toggle {
  font-size: 11px;
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  padding: 2px 6px;
}

.pp-toggle:hover {
  color: var(--accent);
}

.pp-format-bar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 0 6px;
  border-bottom: 1px solid var(--line);
}

.pp-format-btn {
  font-size: 12px;
  padding: 2px 2px 4px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: color var(--t-fast) var(--ease), border-color var(--t-fast) var(--ease);
}

.pp-format-btn:hover {
  color: var(--accent);
}

.pp-format-btn.active {
  color: var(--text);
  border-bottom-color: var(--accent);
  font-weight: 600;
}

.pp-body {
  padding: 8px 0 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 270px;
  overflow-y: auto;
  position: relative;
}

.pp-body-tall {
  max-height: clamp(320px, 52vh, 500px);
}

.pp-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: var(--r-sm);
  border-left: 2px solid transparent;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.pp-row:hover {
  background: var(--accent-soft);
}

.pp-row.is-active {
  background: var(--accent-soft);
  border-left-color: var(--accent);
}

.pp-row.is-active .pp-row-no {
  color: var(--accent);
  font-weight: 700;
}

.pp-row-no {
  width: 20px;
  font-size: 11px;
  color: var(--muted);
  text-align: right;
  flex-shrink: 0;
}

.pp-cells {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.pp-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 24px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--r-sm);
  background: transparent;
  font-family: var(--font-poem);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  transition: transform 100ms ease, background-color 140ms ease, border-color 140ms ease;
}

.pp-cell:hover {
  transform: scale(1.12);
  border-color: var(--accent);
}

.pp-ping { color: var(--text); }
.pp-ze { color: var(--muted); }
.pp-ke { color: var(--muted); opacity: 0.72; }

.pp-yun {
  color: var(--seal-text);
  background: var(--seal-soft);
  border-color: var(--seal-border);
  font-weight: 600;
  opacity: 1;
}

.pp-cell.is-live-ok {
  color: var(--accent);
  background: var(--accent-soft);
  border-color: rgb(var(--accent-rgb) / 0.35);
}

.pp-cell.is-live-rhyme-ok {
  color: var(--ok);
  background: rgb(var(--accent-rgb) / 0.14);
  border-color: var(--ok);
  font-weight: 600;
}

.pp-cell.is-live-err {
  color: var(--seal-text);
  background: var(--seal-soft);
  border-color: var(--seal);
  font-weight: 700;
}

.pp-cell.is-live-multi {
  color: var(--accent-2);
  background: var(--color-multi-bg);
  border-color: var(--color-multi-border);
}

.pp-cell.is-pulsing {
  animation: pp-cell-pulse 0.7s ease 2;
}

@keyframes pp-cell-pulse {
  0%, 100% {
    background: var(--seal-soft);
    border-color: var(--seal);
  }
  50% {
    background: var(--seal);
    color: #fffaf8;
    border-color: var(--seal);
  }
}

.pp-rhyme-tag {
  margin-left: auto;
  padding-left: 6px;
  font-size: 11px;
  flex-shrink: 0;
  white-space: nowrap;
}

.pp-rhyme-ping { color: var(--accent); }
.pp-rhyme-ze { color: var(--seal-text); }

.pp-legend {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11px;
  color: var(--muted);
}

.pp-leg-ok { color: var(--accent); }
.pp-leg-rhyme { color: var(--seal-text); }
</style>
