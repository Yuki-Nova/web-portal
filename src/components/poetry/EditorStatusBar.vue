<template>
  <div class="editor-statusbar">
    <div class="es-left">
      <template v-if="currentSentence">
        <span class="es-line-tag tabular">第 {{ activeLine + 1 }} 句</span>
        <span class="es-meter" aria-label="当前句格律">
          <span
            v-for="(tone, idx) in currentSentence.pattern"
            :key="idx"
            class="es-glyph"
            :class="{
              'is-rhyme': tone === '韵脚' || (currentSentence.isRhyme && idx === currentSentence.pattern.length - 1),
              'is-ke': tone === '可平可仄',
            }"
          >{{ glyphFor(tone) }}</span>
        </span>
        <span class="es-cue tabular">
          {{ currentSentence.pattern.length }}字<template v-if="currentSentence.isRhyme"> · <span class="es-cue-rhyme">{{ currentSentence.rhymeType || '押韵' }}</span></template>
        </span>
      </template>
      <span v-else-if="pattern?.sentences?.length" class="es-over tabular">
        超出词谱（共 {{ pattern.sentences.length }} 句）
      </span>
      <span v-else-if="pattern" class="es-item">
        <span class="es-name">{{ pattern.name }}</span>
        <span class="es-type">{{ pattern.type }}</span>
      </span>
    </div>
    <div class="es-right tabular">
      <template v-if="stats">
        <span class="es-stat">
          {{ stats.totalChars }}<template v-if="pattern?.charCount"> / {{ pattern.charCount }}</template> 字
        </span>
        <span class="es-stat es-ok">{{ stats.okCount }} 合律</span>
        <span v-if="stats.errorCount" class="es-stat es-err">{{ stats.errorCount }} 出律</span>
        <span v-if="stats.multiCount" class="es-stat es-multi">{{ stats.multiCount }} 多音</span>
      </template>
      <span v-if="analyzing" class="es-analyzing">校勘中</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  pattern: { type: Object, default: null },
  stats: { type: Object, default: null },
  rhymeBook: { type: String, default: 'xinyun' },
  analyzing: { type: Boolean, default: false },
  activeLine: { type: Number, default: 0 },
});

const currentSentence = computed(() => props.pattern?.sentences?.[props.activeLine] || null);

function glyphFor(tone) {
  if (tone === '平') return '○';
  if (tone === '仄') return '●';
  return '◎';
}
</script>

<style scoped>
.editor-statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
  font-size: 12px;
  flex-wrap: wrap;
  gap: 6px 12px;
  user-select: none;
}

.es-left,
.es-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.es-line-tag {
  font-size: 11px;
  color: var(--indigo);
  font-family: var(--font-display);
  font-weight: 600;
}

.es-meter {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-family: var(--font-mono);
  font-size: 12.5px;
  letter-spacing: 0.02em;
}

.es-glyph {
  color: var(--text);
}

.es-glyph.is-ke {
  color: var(--muted);
  opacity: 0.78;
}

.es-glyph.is-rhyme {
  color: var(--seal-text);
  font-weight: 700;
  opacity: 1;
}

.es-cue {
  font-size: 11px;
  color: var(--muted);
}

.es-cue-rhyme {
  color: var(--seal-text);
  font-family: var(--font-display);
}

.es-over {
  font-size: 11px;
  color: var(--warn);
}

.es-item {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
}

.es-name {
  color: var(--text);
  font-family: var(--font-display);
  font-weight: 600;
}

.es-type {
  font-size: 11px;
  color: var(--indigo);
  font-family: var(--font-display);
}

.es-stat {
  color: var(--muted);
}

.es-ok {
  color: var(--ok);
}

.es-err {
  color: var(--seal-text);
}

.es-multi {
  color: var(--indigo);
}

.es-analyzing {
  color: var(--indigo);
}
</style>
