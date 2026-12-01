<template>
  <div class="editor-statusbar">
    <div class="es-left">
      <span v-if="pattern" class="es-item">
        <span class="es-name">{{ pattern.name }}</span>
        <span class="es-type">{{ pattern.type }}</span>
      </span>
    </div>
    <div class="es-right tabular">
      <template v-if="stats">
        <span class="es-stat">{{ stats.totalChars }} 字</span>
        <span class="es-stat es-ok">{{ stats.okCount }} 合律</span>
        <span v-if="stats.errorCount" class="es-stat es-err">{{ stats.errorCount }} 出律</span>
        <span v-if="stats.multiCount" class="es-stat es-multi">{{ stats.multiCount }} 多音</span>
      </template>
      <span v-if="analyzing" class="es-analyzing">校勘中</span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  pattern: { type: Object, default: null },
  stats: { type: Object, default: null },
  rhymeBook: { type: String, default: 'xinyun' },
  analyzing: { type: Boolean, default: false },
});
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
  gap: 4px 12px;
  user-select: none;
}

.es-left,
.es-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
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
