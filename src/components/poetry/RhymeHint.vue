<template>
  <div class="rhyme-hint" :class="{ 'is-empty': !rhymeResult?.group && !rhymeResult?.errors?.length }">
    <div class="rhyme-head">
      <span class="rhyme-dot" :class="{ valid: rhymeResult?.valid, invalid: rhymeResult && !rhymeResult.valid }"></span>
      <span v-if="rhymeResult?.group" class="rhyme-group">{{ rhymeResult.group }}</span>
      <span v-else class="rhyme-none">尚无韵脚可辨</span>
      <span class="rhyme-book-tag">{{ rhymeResult?.rhymeBookLabel || rhymeBookLabel }}</span>
    </div>

    <div v-if="rhymeResult?.errors?.length" class="rhyme-errors">
      <div v-for="err in rhymeResult.errors" :key="err.index" class="rhyme-err-item">
        第 {{ (err.line ?? err.index) + 1 }} 句「{{ err.char }}」{{ err.group ? `属「${err.group}」` : '未收录' }}
      </div>
    </div>

    <div v-if="sameRhymeChars.length" class="rhyme-ref">
      <span class="rhyme-ref-label">同韵参考</span>
      <span class="rhyme-ref-chars">{{ sameRhymeChars.slice(0, 24).join('、') }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { RHYME_BOOKS, RHYME_BOOK_LABELS } from '../../poetry-engine/index.js';

const props = defineProps({
  rhymeResult: { type: Object, default: null },
  rhymeBook: { type: String, default: 'xinyun' },
});

const rhymeBookLabel = computed(() => RHYME_BOOK_LABELS[props.rhymeBook] || props.rhymeBook);

const sameRhymeChars = computed(() => {
  if (!props.rhymeResult?.group) return [];
  const book = RHYME_BOOKS[props.rhymeBook];
  if (!book) return [];
  const group = book.groups.find((g) => g.name === props.rhymeResult.group);
  return group?.chars || [];
});
</script>

<style scoped>
.rhyme-hint {
  background: var(--surface);
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  padding: 10px 14px;
}

.rhyme-hint.is-empty {
  padding: 8px 14px;
}

.rhyme-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.rhyme-dot {
  width: 6px;
  height: 6px;
  border-radius: 0;
  background: var(--muted);
  flex-shrink: 0;
}

.rhyme-dot.valid {
  background: var(--ok);
}

.rhyme-dot.invalid {
  background: var(--seal);
}

.rhyme-group {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 14px;
  color: var(--text);
}

.rhyme-none {
  color: var(--muted);
  font-size: 13px;
  font-family: var(--font-display);
}

.rhyme-book-tag {
  font-size: 11px;
  font-family: var(--font-display);
  color: var(--indigo);
  margin-left: auto;
}

.rhyme-errors {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--rail-soft);
}

.rhyme-err-item {
  font-size: 12.5px;
  font-family: var(--font-poem);
  color: var(--seal-text);
  padding: 2px 0;
}

.rhyme-ref {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--rail-soft);
}

.rhyme-ref-label {
  font-size: 11px;
  font-family: var(--font-display);
  color: var(--indigo);
  margin-right: 8px;
}

.rhyme-ref-chars {
  font-size: 14px;
  font-family: var(--font-poem);
  color: var(--muted);
  line-height: 1.9;
  letter-spacing: 0.04em;
}
</style>
