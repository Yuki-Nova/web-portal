<template>
  <div ref="layerRef" class="highlight-layer">
    <div v-for="(line, li) in lines" :key="li" class="hl-line" :data-line="li">
      <span
        v-for="(ch, ci) in [...line]"
        :key="`${li}-${ci}`"
        class="hl-char"
        :data-col="ci"
        :class="charClass(li, ci)"
      >{{ ch }}</span>
      <span class="hl-newline">&#8203;</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  lines: { type: Array, default: () => [''] },
  matchResults: { type: Array, default: () => [] },
  activeLine: { type: Number, default: 0 },
  activeCol: { type: Number, default: 0 },
  rhymeErrors: { type: Array, default: () => [] },
  pulsePos: { type: Object, default: null },
  scrollTop: { type: Number, default: 0 },
  scrollLeft: { type: Number, default: 0 },
});

const layerRef = ref(null);

watch(
  () => [props.scrollTop, props.scrollLeft],
  ([st, sl]) => {
    const el = layerRef.value;
    if (!el) return;
    el.scrollTop = st || 0;
    el.scrollLeft = sl || 0;
  }
);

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

/** 根据视口坐标命中对应的字符结果，供透明 textarea 穿透触发悬浮校勘提示 */
function hitTest(clientX, clientY) {
  const root = layerRef.value;
  if (!root) return null;
  const lineEls = root.querySelectorAll('.hl-line');
  for (const lineEl of lineEls) {
    const lr = lineEl.getBoundingClientRect();
    if (clientY < lr.top || clientY > lr.bottom) continue;
    const chars = lineEl.querySelectorAll('.hl-char');
    for (const chEl of chars) {
      const cr = chEl.getBoundingClientRect();
      if (clientX >= cr.left && clientX <= cr.right && clientY >= cr.top && clientY <= cr.bottom) {
        const li = Number(lineEl.dataset.line);
        const ci = Number(chEl.dataset.col);
        const r = getResult(li, ci);
        if (!r) return null;
        return { line: li, col: ci, char: r.char, result: r, rect: cr };
      }
    }
  }
  return null;
}

defineExpose({ hitTest });
</script>

<style scoped>
.highlight-layer {
  position: absolute;
  inset: 0;
  padding: 12px 16px;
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

/* 绝不改变 font-weight / padding / horizontal border，确保与 textarea 光标零像素错位 */
.hl-char {
  position: relative;
  color: var(--text);
}

.hl-newline {
  pointer-events: none;
}

.t-ping {
  color: var(--tone-ping);
}

.t-ze {
  color: var(--tone-ze);
}

.t-ke {
  opacity: 0.72;
}

.t-rhyme {
  color: var(--tone-rhyme);
  background: var(--tone-rhyme-bg);
  box-shadow: inset 0 -2px 0 var(--seal);
  opacity: 1;
}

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
}

.t-multi {
  color: var(--tone-multi);
  box-shadow: inset 0 -1.5px 0 var(--accent-2);
}

.t-unk {
  color: var(--tone-unknown);
  outline: 1px dashed var(--line-strong);
  outline-offset: -1px;
}

.t-skip {
  color: var(--muted);
}

.cursor {
  outline: 1px dashed var(--accent);
  outline-offset: -1px;
}

.hl-pulse {
  animation: hl-char-pulse 0.7s ease 2;
}

@keyframes hl-char-pulse {
  0%, 100% {
    background: var(--seal-soft);
  }
  50% {
    background: var(--seal);
    color: #fffaf8;
  }
}

@media (max-width: 640px) {
  .highlight-layer {
    font-size: 16px;
    line-height: 1.9;
    padding: 10px 12px;
  }
  .hl-line {
    min-height: 30.4px;
  }
}
</style>
