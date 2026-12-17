<template>
  <div v-if="visible" class="editor-tooltip astro-glass" :style="tooltipStyle">
    <template v-if="error">
      <div class="et-header">
        <span class="et-char-big">{{ error.char }}</span>
        <span v-if="error.status === 'tone-error'" class="et-badge et-badge-err">出律</span>
        <span v-else-if="error.status === 'rhyme-warn'" class="et-badge et-badge-err">韵误</span>
        <span v-else-if="error.status === 'multi-tone'" class="et-badge et-badge-multi">多音</span>
        <span v-else-if="error.status === 'unknown'" class="et-badge et-badge-unk">未录</span>
      </div>
      <div class="et-body">
        <template v-if="error.status === 'tone-error'">
          <div>实际 <strong>{{ toneLabel(error.actual) }}</strong> · 期望 <strong>{{ toneLabel(error.expected) }}</strong></div>
        </template>
        <template v-else-if="error.status === 'rhyme-warn'">
          <div>此字不在韵部「{{ error.rhymeGroup || '未收录' }}」中</div>
        </template>
        <template v-else-if="error.status === 'multi-tone'">
          <div>多音字，点击下方读音或平仄定音</div>
        </template>
        <template v-else-if="error.status === 'unknown'">
          <div>平仄字库未收录此字，请参考邻字声律</div>
        </template>
      </div>
    </template>

    <template v-if="error?.status === 'multi-tone'">
      <div class="et-divider"></div>
      <div v-if="multiToneCandidates?.length" class="et-candidates">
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
      <div class="et-manual-row">
        <button type="button" class="et-manual-btn" @click="selectCandidate({ tone: '平', reading: '平声' })">
          定为平声
        </button>
        <button type="button" class="et-manual-btn" @click="selectCandidate({ tone: '仄', reading: '仄声' })">
          定为仄声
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
  const vh = typeof window !== 'undefined' ? window.innerHeight : 9999;
  const left = Math.min(Math.max(12, props.position.x + offset), Math.max(12, vw - 276));
  const top = Math.min(Math.max(12, props.position.y - 8), Math.max(12, vh - 190));
  return {
    left: `${left}px`,
    top: `${top}px`,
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
  color: var(--text);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-md);
  box-shadow: var(--shadow-float);
  padding: 10px 14px;
  font-size: 13px;
  max-width: 264px;
  line-height: 1.6;
  font-family: var(--font-ui);
}

.et-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.et-char-big {
  font-family: var(--font-poem);
  font-size: 22px;
  font-weight: 700;
}

.et-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: var(--r-sm);
  border: 1px solid currentColor;
}

.et-badge-err {
  color: var(--seal-text);
  background: var(--seal-soft);
}

.et-badge-multi {
  color: var(--accent-2);
  background: var(--color-multi-bg);
}

.et-badge-unk {
  color: var(--muted);
}

.et-body {
  font-size: 12px;
  color: var(--muted);
}

.et-body strong {
  color: var(--text);
}

.et-divider {
  height: 1px;
  background: var(--line);
  margin: 8px 0;
}

.et-sub-title {
  font-size: 11px;
  color: var(--muted);
  margin-bottom: 4px;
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
  border-radius: var(--r-sm);
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.et-candidate:hover {
  background: var(--accent-soft);
}

.etc-suggest {
  margin-left: auto;
  font-size: 10px;
  color: var(--accent);
  flex-shrink: 0;
}

.etc-reading {
  font-weight: 600;
  min-width: 44px;
}

.etc-tone {
  font-size: 10px;
  color: var(--accent-2);
}

.etc-meaning {
  color: var(--muted);
  font-size: 11px;
}

.et-manual-row {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}

.et-manual-btn {
  flex: 1;
  padding: 4px 8px;
  font-size: 11px;
  border-radius: var(--r-sm);
  border: 1px solid var(--line-strong);
  background: var(--surface-2);
  color: var(--text);
  cursor: pointer;
}

.et-manual-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
