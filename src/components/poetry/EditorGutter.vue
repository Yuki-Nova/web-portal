<template>
  <div class="editor-gutter">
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
      <span v-if="lineError(li)" class="err-dot" aria-label="本行存在格律或押韵问题"></span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  lines: { type: Array, default: () => [''] },
  errors: { type: Array, default: () => [] },
  activeLine: { type: Number, default: 0 },
  pattern: { type: Object, default: null },
});

defineEmits(['select-line']);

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
</script>

<style scoped>
.editor-gutter {
  width: 44px;
  min-width: 44px;
  background: var(--bg);
  border-right: 1px solid var(--line);
  padding: 10px 0;
  user-select: none;
  overflow: hidden;
}

.gutter-line {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  position: relative;
  transition: background-color 120ms ease;
  cursor: pointer;
}

.gutter-num {
  font-size: 11px;
  color: var(--muted);
  pointer-events: none;
}

.gutter-active {
  background: var(--indigo-soft);
}

.gutter-active .gutter-num {
  color: var(--indigo);
  font-weight: 700;
}

.gutter-error {
  background: var(--seal-soft);
}

.err-dot {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  width: 5px;
  height: 5px;
  border-radius: 0;
  background: var(--seal);
}

@media (max-width: 640px) {
  .editor-gutter {
    width: 30px;
    min-width: 30px;
    padding: 8px 0;
  }
  .gutter-line {
    height: 30px;
  }
  .gutter-num {
    font-size: 10px;
  }
  .err-dot {
    width: 4px;
    height: 4px;
    right: 3px;
  }
}
</style>
