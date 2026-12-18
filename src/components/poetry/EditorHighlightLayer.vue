<template>
  <div class="highlight-layer">
    <div v-for="(line, li) in lines" :key="li" class="hl-line">
      <span
        v-for="(ch, ci) in [...line]"
        :key="`${li}-${ci}`"
        class="hl-char"
        :class="charClass(li, ci)"
        @mouseenter="onCharEnter($event, li, ci, ch)"
        @mouseleave="onCharLeave"
        @click="onCharClick(li, ci, ch)"
      >{{ ch }}</span>
      <span class="hl-newline">&#8203;</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  lines: { type: Array, default: () => [''] },
  matchResults: { type: Array, default: () => [] },
  activeLine: { type: Number, default: 0 },
  activeCol: { type: Number, default: 0 },
  rhymeErrors: { type: Array, default: () => [] },
  pulsePos: { type: Object, default: null },
});

const emit = defineEmits(['char-hover', 'char-click']);

const rhymeErrorSet = computed(() => {
  const set = new Set();
  for (const e of props.rhymeErrors || []) {
    if (e.line !== undefined && e.col !== undefined) set.add(`${e.line}:${e.col}`);
  }
  return set;
});

function getResult(li, ci) {
  if (!props.matchResults[li]) return null;
  return props.matchResults[li][ci] || null;
}

function charClass(li, ci) {
  const r = getResult(li, ci);
  if (!r) return '';
  const cls = [];

  if (props.pulsePos && props.pulsePos.line === li && props.pulsePos.col === ci) {
    cls.push('hl-pulse');
  }

  if (r.isRhyme && rhymeErrorSet.value.has(`${li}:${ci}`)) {
    cls.push('t-rhyme-out');
    if (li === props.activeLine && ci === props.activeCol) cls.push('cursor');
    return cls;
  }

  switch (r.status) {
    case 'ok':
    case 'ok-rhyme':
      cls.push(r.actual === '平' ? 't-ping' : 't-ze');
      if (r.expected === '可平可仄' && !r.isRhyme) cls.push('t-ke');
      if (r.isRhyme) cls.push('t-rhyme');
      break;
    case 'rhyme-warn':
      cls.push('t-rhyme-err');
      break;
    case 'tone-error':
      cls.push('t-err');
      break;
    case 'multi-tone':
      cls.push('t-multi');
      break;
    case 'unknown':
      cls.push('t-unk');
      break;
    case 'skip':
      cls.push('t-skip');
      break;
  }

  if (li === props.activeLine && ci === props.activeCol) cls.push('cursor');

  return cls;
}

function onCharEnter(e, li, ci, ch) {
  const r = getResult(li, ci);
  const payload = { line: li, col: ci, char: ch, x: e.clientX, y: e.clientY, error: null };
  if (r && (r.status === 'tone-error' || r.status === 'rhyme-warn' || r.status === 'multi-tone')) {
    payload.error = {
      line: li,
      col: ci,
      char: ch,
      status: r.status,
      expected: r.expected,
      actual: r.actual,
      isRhyme: r.isRhyme,
      rhymeGroup: r.rhymeGroup,
    };
  }
  emit('char-hover', payload);
}

function onCharLeave() {
  emit('char-hover', { error: null });
}

function onCharClick(li, ci, ch) {
  const r = getResult(li, ci);
  emit('char-click', { line: li, col: ci, char: ch, ...(r || {}) });
}
</script>

<style scoped>
.highlight-layer {
  position: absolute;
  inset: 0;
  padding: 10px 14px;
  pointer-events: none;
  white-space: pre-wrap;
  word-break: break-all;
  line-height: 2.2;
  font-size: 20px;
  font-family: var(--font-poem);
  overflow: hidden;
  color: var(--text);
}

.hl-line {
  min-height: 44px;
}

.hl-char {
  pointer-events: auto;
  cursor: default;
  position: relative;
  color: var(--text);
}

.hl-newline {
  pointer-events: none;
}

/* 1. 平声 */
.t-ping {
  color: var(--tone-ping);
}

/* 2. 仄声 */
.t-ze {
  color: var(--tone-ze);
}

/* 3. 可平可仄（比仄更轻） */
.t-ke {
  opacity: 0.65;
}

/* 4. 韵脚（朱字 + 字底 2px 短线 + 极淡朱底） */
.t-rhyme {
  color: var(--tone-rhyme);
  background: var(--tone-rhyme-bg);
  border-bottom: 2px solid var(--seal);
  font-weight: 600;
  opacity: 1;
}

/* 5. 出律 / 出韵（朱字 + 波浪下划线） */
.t-rhyme-err,
.t-rhyme-out,
.t-err {
  color: var(--tone-error);
  text-decoration: underline wavy var(--seal);
  text-underline-offset: 4px;
}

.t-rhyme-err,
.t-rhyme-out {
  background: var(--seal-soft);
  font-weight: 700;
}

/* 6. 多音字（花青 + 点状下划线） */
.t-multi {
  color: var(--tone-multi);
  border-bottom: 1.5px dotted var(--indigo);
  cursor: pointer;
}

/* 7. 未收录（霜色虚线方框 + 右上角「?」角标） */
.t-unk {
  color: var(--tone-unknown);
  border: 1px dashed var(--line-strong);
  padding: 0 1px;
}

.t-unk::after {
  content: '?';
  position: absolute;
  top: -4px;
  right: -3px;
  font-size: 9px;
  line-height: 1;
  font-family: var(--font-mono);
  color: var(--indigo);
}

.t-skip {
  color: var(--muted);
}

.cursor {
  outline: 1px dashed var(--indigo);
  outline-offset: -1px;
}

/* 眉批定位联动闪烁 */
.hl-pulse {
  animation: hl-char-pulse 0.7s ease 2;
}

@keyframes hl-char-pulse {
  0%, 100% {
    background: var(--seal-soft);
  }
  50% {
    background: var(--seal);
    color: var(--bg);
  }
}

@media (max-width: 640px) {
  .highlight-layer {
    font-size: 16px;
    line-height: 1.875;
    padding: 8px 10px;
  }
  .hl-line {
    min-height: 30px;
  }
}
</style>
