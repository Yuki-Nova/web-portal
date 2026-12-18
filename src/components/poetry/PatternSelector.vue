<template>
  <div class="pattern-selector" ref="rootEl">
    <div class="search-wrapper">
      <input
        ref="inputEl"
        v-model="query"
        class="search-input"
        :placeholder="currentName || '搜索词牌或诗律模板…'"
        aria-label="搜索并选择词牌或格律"
        @focus="open = true"
        @click="open = true"
        @keydown.down.prevent="moveDown"
        @keydown.up.prevent="moveUp"
        @keydown.enter.prevent="selectHighlighted"
        @keydown.escape="open = false"
      />
      <span class="search-icon" aria-hidden="true">▾</span>
    </div>

    <div v-if="current" class="current-meta">
      <span class="meta-type">{{ current.type }}</span>
      <span v-if="current.charCount" class="meta-count tabular">{{ current.charCount }} 字</span>
      <span v-if="current.sentences?.length" class="meta-count tabular">· {{ current.sentences.length }} 句</span>
    </div>

    <div v-if="open" class="dropdown" role="listbox" aria-label="格律列表">
      <div v-if="filtered.length === 0" class="dropdown-empty">无匹配词牌</div>
      <div
        v-for="(item, idx) in filtered"
        :key="item.id"
        role="option"
        :aria-selected="item.id === selectedId"
        class="dropdown-item"
        :class="{ active: item.id === selectedId, hl: idx === highlightIdx }"
        @click="selectItem(item)"
        @mouseenter="highlightIdx = idx"
      >
        <span class="item-name">{{ item.label }}</span>
        <span class="item-tag">{{ item.type }}</span>
        <span v-if="item.charCount" class="item-count tabular">{{ item.charCount }} 字</span>
      </div>
    </div>

    <div v-if="open" class="dropdown-mask" @click="open = false"></div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  grouped: { type: Object, required: true },
  current: { type: Object, default: null },
  selectedId: { type: String, default: '' },
});

const emit = defineEmits(['select']);
const query = ref('');
const open = ref(false);
const highlightIdx = ref(0);
const rootEl = ref(null);
const inputEl = ref(null);

const allPatterns = computed(() => {
  const list = [];
  for (const [, patterns] of Object.entries(props.grouped)) {
    for (const p of patterns) list.push(p);
  }
  return list;
});

const currentName = computed(() => props.current?.label || '');

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allPatterns.value;
  return allPatterns.value.filter(
    (p) =>
      p.label.toLowerCase().includes(q) ||
      (p.id && p.id.toLowerCase().includes(q)) ||
      (p.alias && p.alias.some((a) => a.toLowerCase().includes(q))) ||
      (p.type && p.type.toLowerCase().includes(q)) ||
      (p.notes && p.notes.toLowerCase().includes(q))
  );
});

function moveDown() {
  if (!open.value) open.value = true;
  highlightIdx.value = Math.min(highlightIdx.value + 1, filtered.value.length - 1);
}
function moveUp() {
  highlightIdx.value = Math.max(highlightIdx.value - 1, 0);
}
function selectHighlighted() {
  const item = filtered.value[highlightIdx.value];
  if (item) selectItem(item);
}

function selectItem(item) {
  emit('select', item.id);
  query.value = '';
  open.value = false;
  highlightIdx.value = 0;
}

watch(open, (val) => {
  if (val) highlightIdx.value = 0;
});

function onClickOutside(e) {
  if (rootEl.value && !rootEl.value.contains(e.target)) open.value = false;
}
onMounted(() => document.addEventListener('click', onClickOutside));
onUnmounted(() => document.removeEventListener('click', onClickOutside));
</script>

<style scoped>
.pattern-selector {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  position: relative;
  z-index: 15;
}

.search-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.search-input {
  width: 280px;
  padding: 7px 30px 7px 12px;
  font-size: 14px;
  font-family: var(--font-display);
  border: 1px solid var(--line);
  border-radius: 0;
  background: var(--surface);
  color: var(--text);
  outline: none;
  cursor: pointer;
  transition: border-color var(--t-fast) var(--ease);
}

.search-input:focus {
  border-color: var(--indigo);
}

.search-input::placeholder {
  color: var(--text);
}

.search-icon {
  position: absolute;
  right: 10px;
  font-size: 12px;
  color: var(--muted);
  pointer-events: none;
}

.current-meta {
  display: flex;
  gap: 8px;
  align-items: baseline;
  font-size: 12px;
}

.meta-type {
  color: var(--indigo);
  font-family: var(--font-display);
}

.meta-count {
  color: var(--muted);
}

.dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  width: 380px;
  max-width: calc(100vw - 32px);
  max-height: 340px;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 0;
  z-index: 25;
  margin-top: 2px;
}

.dropdown-empty {
  padding: 20px;
  text-align: center;
  color: var(--muted);
  font-size: 13px;
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  cursor: pointer;
  font-size: 13.5px;
  font-family: var(--font-display);
  border-left: 2px solid transparent;
  transition: background-color 80ms ease;
}

.dropdown-item:hover,
.dropdown-item.hl {
  background: var(--indigo-soft);
}

.dropdown-item.active {
  background: var(--indigo-soft);
  border-left-color: var(--indigo);
  color: var(--indigo);
  font-weight: 600;
}

.item-name {
  flex: 1;
}

.item-tag {
  font-size: 11px;
  color: var(--indigo);
}

.item-count {
  font-size: 11px;
  color: var(--muted);
}

.dropdown-mask {
  position: fixed;
  inset: 0;
  z-index: 20;
}

@media (max-width: 640px) {
  .search-wrapper,
  .search-input {
    width: 100%;
    min-width: 0;
    font-size: 16px;
  }
  .dropdown {
    width: 100%;
  }
}
</style>
