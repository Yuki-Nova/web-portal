<template>
  <section class="pattern-preview" :class="{ 'pp-embedded': embedded }">
    <header v-if="!embedded" class="pp-header">
      <div class="pp-title">
        <span class="pp-name">钦定词谱 · 圈点</span>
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
              { 'is-pulsing': isPulsing(si, ci) }
            ]"
            :title="cellTitle(tone, s.isRhyme && ci === s.pattern.length - 1)"
            @click.stop="onCellClick(si, ci)"
          >
            {{ cellGlyph(tone) }}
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
      <span>◎ 可平可仄</span>
      <span class="pp-leg-rhyme">朱圈 韵脚</span>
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

function cellGlyph(tone) {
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

function cellTitle(tone, isRowEndRhyme) {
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
  return isRowEndRhyme && tone !== '韵脚' ? `${base}（韵脚）` : base;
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
  border-top: 1px solid var(--line-strong);
  border-bottom: 1px solid var(--line);
  padding: 12px 14px;
}

.pattern-preview.pp-embedded {
  background: transparent;
  border: 0;
  padding: 0;
}

.pp-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--rail-soft);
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
  font-family: var(--font-display);
  letter-spacing: 0.08em;
}

.pp-meta {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
}

.pp-toggle {
  font-size: 11px;
  font-family: var(--font-display);
  color: var(--muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  padding: 2px 4px;
}

.pp-toggle:hover {
  color: var(--indigo);
}

.pp-format-bar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 0 4px;
  border-bottom: 1px solid var(--rail-soft);
}

.pp-format-btn {
  font-size: 12px;
  font-family: var(--font-display);
  padding: 2px 2px 4px;
  border: 0;
  border-bottom: 1.5px solid transparent;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: color var(--t-fast) var(--ease), border-color var(--t-fast) var(--ease);
}

.pp-format-btn:hover {
  color: var(--indigo);
}

.pp-format-btn.active {
  color: var(--text);
  border-bottom-color: var(--indigo);
  font-weight: 600;
}

.pp-embedded {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.pp-body {
  padding: 8px 0 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  max-height: 270px;
  overflow-y: auto;
  position: relative;
}

.pp-body-tall {
  max-height: 360px;
}

@media (min-width: 1024px) {
  .pp-body-tall {
    flex: 1;
    min-height: 0;
    max-height: none;
  }
}

.pp-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px 3px 4px;
  border-left: 2px solid transparent;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.pp-row:hover {
  background: var(--indigo-soft);
}

.pp-row.is-active {
  background: var(--indigo-soft);
  border-left-color: var(--indigo);
}

.pp-row.is-active .pp-row-no {
  color: var(--indigo);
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
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.pp-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 22px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 0;
  background: transparent;
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  transition: transform 100ms ease, background-color 140ms ease;
}

.pp-cell:hover {
  transform: scale(1.16);
  color: var(--indigo);
}

.pp-ping {
  color: var(--text);
}

.pp-ze {
  color: var(--muted);
}

.pp-ke {
  color: var(--muted);
  opacity: 0.72;
}

.pp-yun {
  color: var(--seal-text);
  background: var(--seal-soft);
  border-color: var(--seal-border);
  font-weight: 700;
  opacity: 1;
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
    color: var(--bg);
    border-color: var(--seal);
  }
}

.pp-rhyme-tag {
  margin-left: auto;
  padding-left: 6px;
  font-size: 11px;
  font-family: var(--font-display);
  flex-shrink: 0;
  white-space: nowrap;
}

.pp-rhyme-ping {
  color: var(--indigo);
}

.pp-rhyme-ze {
  color: var(--seal-text);
}

.pp-legend {
  flex-shrink: 0;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--rail-soft);
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 11px;
  color: var(--muted);
  font-family: var(--font-sans);
}

.pp-leg-rhyme {
  color: var(--seal-text);
}
</style>
