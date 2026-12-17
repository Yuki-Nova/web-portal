<template>
  <div ref="gutterRef" class="editor-gutter">
    <div
      v-for="(_, li) in lines"
      :key="li"
      class="gutter-line"
      :class="{
        'gutter-active': li === activeLine,
        'gutter-error': lineError(li)
      }"
      @click="$emit('select-line', li)"
    >
      <span class="gutter-num tabular">{{ li + 1 }}</span>
      <span
        v-if="sentenceAt(li)"
        class="gutter-hint tabular"
        :class="{ 'is-rhyme': sentenceAt(li).isRhyme }"
        :title="sentenceTitle(sentenceAt(li))"
      >
        {{ sentenceAt(li).pattern.length }}<span v-if="sentenceAt(li).isRhyme" class="gutter-rhyme-mark">韵</span>
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  lines: { type: Array, default: () => [''] },
  errors: { type: Array, default: () => [] },
  activeLine: { type: Number, default: 0 },
  pattern: { type: Object, default: null },
  scrollTop: { type: Number, default: 0 },
});

defineEmits(['select-line']);
const gutterRef = ref(null);

watch(
  () => props.scrollTop,
  (st) => {
    if (gutterRef.value) gutterRef.value.scrollTop = st || 0;
  }
);

const errorByLine = computed(() => {
  const map = {};
  props.errors.forEach((err) => {
    if (err.type === 'tone' || err.type === 'rhyme') map[err.line] = true;
    else if (!(err.line in map)) map[err.line] = false;
  });
  return map;
});

function lineError(li) {
  return errorByLine.value[li] || false;
}

function sentenceAt(li) {
  return props.pattern?.sentences?.[li] || null;
}

function sentenceTitle(s) {
  return s.isRhyme ? `本句 ${s.pattern.length} 字（${s.rhymeType || '押韵'}）` : `本句 ${s.pattern.length} 字`;
}
</script>

<style scoped>
.editor-gutter {
  width: 64px;
  min-width: 64px;
  background: var(--surface-2);
  border-right: 1px solid var(--line);
  padding: 12px 0;
  user-select: none;
  overflow: hidden;
}

.gutter-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px 0 9px;
  height: 44px;
  position: relative;
  border-left: 2px solid transparent;
  transition: background-color 120ms ease, border-color 120ms ease;
  cursor: pointer;
}

.gutter-num {
  font-size: 11px;
  color: var(--muted);
  pointer-events: none;
}

.gutter-hint {
  font-size: 10px;
  color: var(--muted);
  opacity: 0.72;
  pointer-events: none;
}

.gutter-hint.is-rhyme {
  color: var(--seal-text);
  opacity: 1;
}

.gutter-rhyme-mark {
  margin-left: 1px;
}

.gutter-active {
  background: var(--accent-soft);
  border-left-color: var(--accent);
}

.gutter-active .gutter-num {
  color: var(--accent);
  font-weight: 700;
}

.gutter-error {
  background: var(--seal-soft);
  border-left-color: var(--seal);
}

@media (max-width: 640px) {
  .editor-gutter {
    width: 48px;
    min-width: 48px;
    padding: 10px 0;
  }
  .gutter-line {
    height: 30.4px;
    padding: 0 4px 0 5px;
  }
  .gutter-num {
    font-size: 10px;
  }
  .gutter-hint {
    font-size: 9px;
  }
}
</style>
