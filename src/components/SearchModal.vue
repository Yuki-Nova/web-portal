<template>
  <div
    v-if="isOpen"
    class="fixed inset-0 z-[50] bg-black/55 flex items-start justify-center pt-4 sm:pt-24 px-4"
    role="dialog"
    aria-modal="true"
    aria-label="全文搜索"
    @click.self="closeModal"
  >
    <div class="w-full max-w-xl bg-[var(--surface)] border border-[var(--line-strong)] overflow-hidden flex flex-col max-h-[82dvh] sm:max-h-[75vh]">
      <div class="flex items-center gap-2.5 sm:gap-3 px-4 py-3 border-b border-[var(--line)] bg-[var(--bg)]">
        <svg class="w-[18px] h-[18px] text-[var(--indigo)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path stroke-linecap="square" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          ref="inputRef"
          type="text"
          v-model="query"
          placeholder="检索篇名、词牌或诗句…"
          aria-label="搜索篇名或字句"
          class="w-full bg-transparent text-base sm:text-sm font-serif text-[var(--text)] placeholder-[var(--muted)]/60 focus:outline-none focus:shadow-none"
          @keydown.esc="closeModal"
          @keydown.down.prevent="selectNext"
          @keydown.up.prevent="selectPrev"
          @keydown.enter.prevent="selectCurrent"
        />
        <button
          v-if="query"
          type="button"
          @click="query = ''"
          aria-label="清空关键词"
          class="text-xs text-[var(--muted)] hover:text-[var(--text)] px-2 py-1 shrink-0"
        >
          清空
        </button>
        <button
          type="button"
          @click="closeModal"
          aria-label="关闭搜索"
          class="sm:hidden text-xs font-serif text-[var(--muted)] hover:text-[var(--indigo)] px-2 py-1 shrink-0"
        >
          关闭
        </button>
        <kbd class="hidden sm:inline-block tabular text-[10px] text-[var(--muted)] px-1.5 py-0.5 border border-[var(--line)]">ESC</kbd>
      </div>

      <div class="overflow-y-auto flex-1 divide-y divide-[var(--line)] p-2">
        <div v-if="indexLoading" class="py-10 text-center text-xs font-serif text-[var(--muted)]">
          正在装载检索索引…
        </div>

        <div v-else-if="indexError" class="py-10 text-center text-xs font-serif text-[var(--seal-text)]">
          检索索引加载失败：{{ indexError }}
        </div>

        <div v-else-if="query.trim() === ''" class="py-10 text-center text-xs font-serif text-[var(--muted)]">
          输入关键词检索篇目与诗句
        </div>

        <div v-else-if="filteredResults.length === 0" class="py-10 text-center text-xs font-serif text-[var(--muted)]">
          未见「{{ query }}」相关篇目
        </div>

        <button
          v-for="(item, idx) in filteredResults"
          :key="item.slug"
          type="button"
          @click="goToPost(item.slug)"
          class="w-full text-left p-3 cursor-pointer transition-colors block border-l-2"
          :class="selectedIndex === idx ? 'bg-[var(--indigo-soft)] border-[var(--indigo)]' : 'border-transparent hover:bg-[var(--indigo-soft)]'"
        >
          <div class="flex items-center justify-between gap-2 mb-1">
            <span class="font-serif font-semibold text-sm text-[var(--text)] truncate">
              {{ item.title }}
            </span>
            <div class="flex items-center gap-2 flex-shrink-0 text-[11px] tabular text-[var(--muted)]">
              <span v-for="t in item.tags?.slice(0, 1)" :key="t" class="font-serif text-[var(--indigo)]">
                {{ t }}
              </span>
              <span>{{ item.date }}</span>
            </div>
          </div>

          <p class="text-xs font-poem text-[var(--muted)] line-clamp-2 leading-relaxed m-0" v-html="highlight(item.snippet, query)"></p>
        </button>
      </div>

      <div class="px-4 py-2 border-t border-[var(--line)] bg-[var(--bg)] flex items-center justify-between text-[11px] text-[var(--muted)]">
        <span class="tabular">{{ filteredResults.length }} 条结果</span>
        <span class="hidden sm:inline tabular">↑↓ 选择 · Enter 打开</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue';

const INDEX_URL = '/search-index.json';

const isOpen = ref(false);
const query = ref('');
const selectedIndex = ref(0);
const inputRef = ref(null);
let lastFocused = null;

const indexData = ref([]);
const indexLoading = ref(false);
const indexError = ref(null);

async function ensureIndex() {
  if (indexData.value.length || indexLoading.value) return;
  indexLoading.value = true;
  indexError.value = null;
  try {
    const res = await fetch(INDEX_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('索引格式异常');
    indexData.value = data;
  } catch (err) {
    indexError.value = err.message;
    console.error('[SearchModal] 检索索引加载失败:', err);
  } finally {
    indexLoading.value = false;
  }
}

const openModal = () => {
  lastFocused = document.activeElement;
  isOpen.value = true;
  query.value = '';
  selectedIndex.value = 0;
  ensureIndex();
  nextTick(() => {
    inputRef.value?.focus();
  });
};

const closeModal = () => {
  isOpen.value = false;
  if (lastFocused && typeof lastFocused.focus === 'function') {
    lastFocused.focus();
    lastFocused = null;
  }
};

const filteredResults = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return [];

  return indexData.value
    .map((p) => {
      const titleMatch = (p.title || '').toLowerCase().includes(q);
      const catMatch = (p.categories || []).some((c) => c.toLowerCase().includes(q));
      const tagMatch = (p.tags || []).some((t) => t.toLowerCase().includes(q));
      const body = (p.body || '').replace(/---[\s\S]*?---/, '');
      const bodyIdx = body.toLowerCase().indexOf(q);

      if (titleMatch || catMatch || tagMatch || bodyIdx !== -1) {
        let snippet = '';
        if (bodyIdx !== -1) {
          const start = Math.max(0, bodyIdx - 30);
          const end = Math.min(body.length, bodyIdx + 50);
          snippet = (start > 0 ? '...' : '') + body.substring(start, end).trim() + (end < body.length ? '...' : '');
        } else {
          snippet = body.substring(0, 70).trim() + '...';
        }

        return {
          ...p,
          snippet: snippet.replace(/[\n\r]+/g, ' '),
          score: titleMatch ? 10 : (catMatch || tagMatch ? 5 : 1),
        };
      }
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 15);
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const highlight = (text, q) => {
  const safeText = escapeHtml(text || '');
  if (!safeText || !q) return safeText;
  const escaped = escapeHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safeText.replace(new RegExp(`(${escaped})`, 'gi'), '<span class="text-[var(--seal-text)] font-semibold underline">$1</span>');
};

const selectNext = () => {
  if (!filteredResults.value.length) return;
  selectedIndex.value = (selectedIndex.value + 1) % filteredResults.value.length;
};

const selectPrev = () => {
  if (!filteredResults.value.length) return;
  selectedIndex.value = (selectedIndex.value - 1 + filteredResults.value.length) % filteredResults.value.length;
};

const selectCurrent = () => {
  const target = filteredResults.value[selectedIndex.value];
  if (target) {
    goToPost(target.slug);
  }
};

const goToPost = async (slug) => {
  const url = `/posts/${encodeURIComponent(slug)}`;
  isOpen.value = false;
  try {
    const { navigate } = await import('astro:transitions/client');
    await navigate(url);
  } catch (err) {
    console.error('[SearchModal] 客户端路由跳转失败，回退整页跳转:', err);
    window.location.href = url;
  }
};

const handleOpenRequest = () => {
  if (!isOpen.value) openModal();
};

const handleGlobalKey = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (isOpen.value) closeModal();
    else openModal();
  } else if (e.key === 'Escape' && isOpen.value) {
    e.preventDefault();
    closeModal();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKey);
  window.addEventListener('shiro:open-search', handleOpenRequest);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKey);
  window.removeEventListener('shiro:open-search', handleOpenRequest);
});
</script>
