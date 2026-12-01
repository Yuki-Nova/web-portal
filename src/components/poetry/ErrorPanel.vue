<template>
  <!-- 朱笔眉批栏：仅在有错误或已输入内容时出现 -->
  <div v-if="errors.length" class="marginalia-box">
    <div class="mb-head" @click="collapsed = !collapsed">
      <span class="mb-title">【朱批眉批】共 {{ errors.length }} 处待酌</span>
      <span class="mb-toggle">{{ collapsed ? '展开 ▸' : '收起 ▾' }}</span>
    </div>
    <div v-if="!collapsed" class="mb-list">
      <button
        v-for="(err, i) in errors"
        :key="i"
        type="button"
        class="mb-item"
        @click="$emit('jump', err.line, err.col)"
      >
        <span class="mb-loc tabular">第 {{ err.line + 1 }} 句</span>
        <span v-if="err.col >= 0" class="mb-char">「{{ err.char }}」</span>
        <span class="mb-msg">{{ err.message }}</span>
        <span class="mb-go">定位 →</span>
      </button>
    </div>
  </div>

  <div v-else-if="showEmpty" class="marginalia-ok">
    ✓ 格律押韵合度
  </div>
</template>

<script setup>
import { ref } from 'vue';

defineProps({
  errors: { type: Array, default: () => [] },
  showEmpty: { type: Boolean, default: false },
});

defineEmits(['jump']);
const collapsed = ref(false);
</script>

<style scoped>
.marginalia-box {
  background: var(--seal-soft);
  border-left: 2px solid var(--seal);
  border-bottom: 1px solid var(--seal-border);
}

.marginalia-ok {
  padding: 8px 12px;
  border-left: 2px solid var(--ok);
  background: var(--surface);
  font-size: 12.5px;
  font-family: var(--font-poem);
  color: var(--ok);
}

.mb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  cursor: pointer;
  user-select: none;
}

.mb-title {
  font-family: var(--font-poem);
  font-size: 13px;
  font-weight: 600;
  color: var(--seal-text);
}

.mb-toggle {
  font-size: 11px;
  color: var(--muted);
}

.mb-list {
  border-top: 1px solid var(--seal-border);
  max-height: 180px;
  overflow-y: auto;
}

.mb-item {
  width: 100%;
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 12px;
  border: 0;
  background: transparent;
  text-align: left;
  font-size: 12.5px;
  font-family: var(--font-poem);
  color: var(--seal-text);
  cursor: pointer;
  transition: background-color 100ms ease;
}

.mb-item:hover {
  background: rgb(var(--seal-rgb) / 0.12);
}

.mb-loc {
  font-size: 11px;
  color: var(--muted);
  min-width: 50px;
  flex-shrink: 0;
}

.mb-char {
  font-weight: 600;
  color: var(--text);
  flex-shrink: 0;
}

.mb-msg {
  flex: 1;
}

.mb-go {
  font-size: 11px;
  font-family: var(--font-sans);
  opacity: 0.75;
  flex-shrink: 0;
}
</style>
