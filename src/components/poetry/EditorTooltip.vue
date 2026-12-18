<template>
  <div v-if="visible" class="editor-tooltip" :style="tooltipStyle">
    <template v-if="error">
      <div class="et-header">
        <span class="et-char-big">{{ error.char }}</span>
        <span v-if="error.status === 'tone-error'" class="et-badge et-badge-err">出律</span>
        <span v-else-if="error.status === 'rhyme-warn'" class="et-badge et-badge-err">韵误</span>
        <span v-else-if="error.status === 'multi-tone'" class="et-badge et-badge-multi">多音</span>
      </div>
      <div class="et-body">
        <template v-if="error.status === 'tone-error'">
          <div>实际 <strong>{{ toneLabel(error.actual) }}</strong> · 期望 <strong>{{ toneLabel(error.expected) }}</strong></div>
        </template>
        <template v-else-if="error.status === 'rhyme-warn'">
          <div>此字不在韵部「{{ error.rhymeGroup }}」中</div>
        </template>
        <template v-else-if="error.status === 'multi-tone'">
          <div>多音字，请根据上下文判断</div>
        </template>
      </div>
    </template>

    <template v-if="multiToneCandidates?.length">
      <div class="et-divider" v-if="error"></div>
      <div class="et-candidates">
        <div class="et-sub-title">候选读音（点击应用）</div>
        <button
          v-for="(c, i) in multiToneCandidates"
          :key="i"
          class="et-candidate"
          type="button"
          @click="selectCandidate(c)"
        >
          <span class="etc-reading">{{ c.reading }}</span>
          <span class="etc-tone">{{ c.tone }}</span>
          <span class="etc-meaning">{{ c.meaning }}</span>
          <span v-if="suggestedTone === c.tone" class="etc-suggest">推荐</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  error: { type: Object, default: null },
  position: { type: Object, default: () => ({ x: 0, y: 0 }) },
  multiToneCandidates: { type: Array, default: null },
  suggestedTone: { type: String, default: null },
});

const emit = defineEmits(['select']);

const visible = computed(() => !!props.error);

const tooltipStyle = computed(() => {
  const offset = 14;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 9999;
  const left = Math.min(props.position.x + offset, Math.max(12, vw - 272));
  return {
    left: `${left}px`,
    top: `${props.position.y - 8}px`,
  };
});

function toneLabel(t) {
  const map = { 平: '平声', 仄: '仄声', 多音: '多音字' };
  return map[t] || t || '未知';
}

function selectCandidate(candidate) {
  if (!props.error) return;
  emit('select', {
    line: props.error.line,
    col: props.error.col,
    char: props.error.char,
    candidate,
  });
}
</script>

<style scoped>
.editor-tooltip {
  position: fixed;
  z-index: 60;
  pointer-events: auto;
  background: var(--inverse-bg);
  color: var(--inverse-text);
  border: 1px solid var(--line-strong);
  border-radius: 0;
  padding: 10px 14px;
  font-size: 13px;
  max-width: 260px;
  line-height: 1.65;
  font-family: var(--font-poem);
}

.et-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.et-char-big {
  font-size: 24px;
  font-weight: 700;
}

.et-badge {
  font-size: 10px;
  padding: 1px 6px;
  border: 1px solid currentColor;
  font-family: var(--font-sans);
}

.et-badge-err {
  color: var(--seal);
}

.et-badge-multi {
  color: var(--indigo);
}

.et-body {
  font-size: 12px;
  opacity: 0.9;
}

.et-divider {
  height: 1px;
  background: var(--line);
  margin: 8px 0;
}

.et-sub-title {
  font-size: 11px;
  opacity: 0.7;
  margin-bottom: 4px;
  font-family: var(--font-sans);
}

.et-candidate {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
  font-size: 12px;
  width: 100%;
  background: transparent;
  border: 0;
  color: inherit;
  font-family: var(--font-sans);
  text-align: left;
  cursor: pointer;
}

.et-candidate:hover {
  background: rgb(var(--indigo-rgb) / 0.16);
}

.etc-suggest {
  margin-left: auto;
  font-size: 10px;
  color: var(--indigo);
  flex-shrink: 0;
}

.etc-reading {
  font-weight: 600;
  min-width: 44px;
}

.etc-tone {
  font-size: 10px;
  opacity: 0.85;
}

.etc-meaning {
  opacity: 0.75;
  font-size: 11px;
}

@media (max-width: 640px) {
  .editor-tooltip {
    max-width: min(80vw, 260px);
  }
}
</style>
