<template>
  <aside v-if="pattern" class="cipai-info" :class="{ 'ci-embedded': embedded }">
    <div v-if="!embedded" class="ci-header">
      <span class="ci-title">词牌文献</span>
      <button
        v-if="hasContent"
        class="ci-toggle"
        type="button"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起' : '展开' }}
      </button>
    </div>

    <div class="ci-body" :class="{ 'ci-body-scroll': embedded }">
      <div class="ci-summary">
        <span class="ci-name">{{ pattern.name }}</span>
        <span v-if="pattern.alias?.length" class="ci-alias">{{ pattern.alias.join('，') }}</span>
      </div>

      <template v-if="embedded || expanded">
        <div v-if="pattern.charCount" class="ci-stats tabular">
          {{ pattern.charCount }} 字 · {{ pattern.sentences?.length || 0 }} 句
          <span v-if="pattern.sourceFormat" class="ci-fmt">{{ pattern.sourceFormat }}</span>
        </div>

        <div v-if="pattern.notes" class="ci-section">
          <h4 class="ci-section-title">按语</h4>
          <p class="ci-notes">{{ pattern.notes }}</p>
        </div>

        <div v-if="examples.length" class="ci-section">
          <h4 class="ci-section-title">例词 <span class="ci-count tabular">{{ examples.length }}</span></h4>
          <div v-for="(ex, i) in examples" :key="i" class="ci-example">
            <div class="ci-ex-author">{{ ex.author || '佚名' }}</div>
            <p class="ci-ex-text">{{ ex.text }}</p>
            <p v-if="ex.note" class="ci-ex-note">{{ ex.note }}</p>
          </div>
        </div>

        <p v-if="!hasContent" class="ci-empty">该词牌暂无备注与例词</p>
      </template>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, watch } from 'vue';

const props = defineProps({
  pattern: { type: Object, default: null },
  embedded: { type: Boolean, default: false },
});

const expanded = ref(true);

watch(
  () => props.pattern?.id,
  () => {
    expanded.value = true;
  }
);

const examples = computed(() => props.pattern?.examples || []);
const hasContent = computed(() => !!(props.pattern?.notes) || examples.value.length > 0);
</script>

<style scoped>
.cipai-info {
  background: var(--surface);
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  padding: 12px 14px;
  font-size: 13px;
  line-height: 1.75;
}

.cipai-info.ci-embedded {
  background: transparent;
  border: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.ci-body-scroll {
  max-height: 360px;
  overflow-y: auto;
  padding-top: 4px;
}

@media (min-width: 1024px) {
  .ci-body-scroll {
    flex: 1;
    min-height: 0;
    max-height: none;
  }
}

.ci-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--rail-soft);
}

.ci-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--indigo);
  font-family: var(--font-display);
  letter-spacing: 0.08em;
}

.ci-toggle {
  font-size: 11px;
  font-family: var(--font-display);
  background: transparent;
  border: 0;
  color: var(--muted);
  cursor: pointer;
}

.ci-toggle:hover {
  color: var(--indigo);
}

.ci-summary {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
}

.ci-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
  font-family: var(--font-display);
}

.ci-alias {
  font-size: 12px;
  color: var(--muted);
  font-family: var(--font-poem);
}

.ci-stats {
  font-size: 11px;
  color: var(--muted);
  margin-top: 2px;
}

.ci-fmt {
  margin-left: 6px;
  color: var(--indigo);
  font-family: var(--font-display);
}

.ci-section {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--rail-soft);
}

.ci-section-title {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  font-family: var(--font-display);
}

.ci-count {
  font-weight: 400;
}

.ci-notes {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  font-family: var(--font-poem);
}

.ci-example {
  margin-bottom: 10px;
}

.ci-ex-author {
  font-size: 12px;
  font-weight: 600;
  color: var(--indigo);
  font-family: var(--font-display);
}

.ci-ex-text {
  margin: 2px 0 0;
  color: var(--text);
  font-family: var(--font-poem);
  letter-spacing: 0.04em;
}

.ci-ex-note {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--muted);
}

.ci-empty {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 12px;
}
</style>
