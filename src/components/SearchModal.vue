<template>
  <div
    v-if="isOpen"
    ref="backdropRef"
    class="fixed inset-0 z-[50] bg-black/65 backdrop-blur-sm flex items-start justify-center pt-14 sm:pt-24 px-4"
    role="dialog"
    aria-modal="true"
    aria-label="命令面板与全站检索"
    @click.self="closeModal"
  >
    <div
      ref="dialogRef"
      class="w-full max-w-2xl rounded-[var(--r-lg)] bg-[var(--surface)] border border-[var(--line-strong)] shadow-[var(--shadow-float)] overflow-hidden flex flex-col max-h-[78vh]"
    >
      <!-- 搜索框 -->
      <div class="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--line)] bg-[var(--surface-2)]/60">
        <svg class="w-[18px] h-[18px] text-[var(--accent)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          ref="inputRef"
          type="text"
          v-model="query"
          placeholder="检索诗名、词句、153 个词牌，或输入指令（暗夜/白昼/飘雪/工坊）…"
          aria-label="搜索篇名、字句、词牌或快捷指令"
          class="cmd-input w-full bg-transparent text-sm text-[var(--text)] focus:outline-none focus:shadow-none"
          @keydown.esc.prevent="closeModal"
          @keydown.down.prevent="selectNext"
          @keydown.up.prevent="selectPrev"
          @keydown.enter.prevent="selectCurrent"
          @keydown.tab="trapFocus"
        />
        <button
          v-if="query"
          type="button"
          @click="query = ''"
          aria-label="清空关键词"
          class="text-xs text-[var(--muted)] hover:text-[var(--text)] px-2 py-1 rounded-[var(--r-sm)] hover:bg-[var(--surface-2)] cursor-pointer"
        >
          清空
        </button>
        <kbd class="tabular text-[10px] text-[var(--muted)] px-1.5 py-0.5 rounded-[var(--r-sm)] border border-[var(--line)] bg-[var(--surface)]">ESC</kbd>
      </div>

      <!-- 结果区 -->
      <div class="overflow-y-auto flex-1 divide-y divide-[var(--line)] p-2">
        <div v-if="indexLoading" class="py-10 text-center text-xs text-[var(--muted)]">
          正在装载星图检索索引…
        </div>

        <div v-else-if="indexError" class="py-10 text-center text-xs text-[var(--seal-text)]">
          检索索引加载失败：{{ indexError }}
        </div>

        <template v-else-if="items.length === 0">
          <div class="py-10 text-center text-xs text-[var(--muted)]">
            未见「{{ query }}」相关篇目、词牌或指令
          </div>
        </template>

        <template v-else>
          <button
            v-for="(item, idx) in items"
            :key="item.uid"
            type="button"
            @click="activateItem(item)"
            @mouseenter="selectedIndex = idx"
            class="w-full text-left px-3.5 py-2.5 rounded-[var(--r-md)] cursor-pointer transition-colors block border-l-2"
            :class="selectedIndex === idx ? 'bg-[var(--accent-soft)] border-[var(--accent)]' : 'border-transparent hover:bg-[var(--surface-2)]/70'"
          >
            <div class="flex items-center justify-between gap-2 mb-0.5">
              <div class="flex items-center gap-2 min-w-0">
                <span
                  class="text-[10px] tabular px-1.5 py-0.5 rounded-[var(--r-sm)] border flex-shrink-0"
                  :class="badgeClass(item.kind)"
                >
                  {{ kindLabel(item.kind) }}
                </span>
                <span class="font-medium text-sm text-[var(--text)] truncate" :class="item.kind === 'poem' ? 'font-serif' : ''">
                  {{ item.title }}
                </span>
              </div>
              <div class="flex items-center gap-2 flex-shrink-0 text-[11px] tabular text-[var(--muted)]">
                <span v-if="item.meta" class="text-[var(--accent)]">{{ item.meta }}</span>
                <span v-if="item.date">{{ item.date }}</span>
              </div>
            </div>

            <p
              v-if="item.snippet"
              class="text-xs text-[var(--muted)] line-clamp-2 leading-relaxed m-0 pl-1"
              :class="item.kind === 'poem' ? 'font-poem' : ''"
              v-html="highlight(item.snippet, query)"
            ></p>
          </button>
        </template>
      </div>

      <div class="px-4 py-2.5 border-t border-[var(--line)] bg-[var(--surface-2)]/40 flex items-center justify-between text-[11px] text-[var(--muted)]">
        <span class="tabular">{{ query.trim() ? `${items.length} 条命中` : '快捷指令与直达入口' }}</span>
        <span class="tabular">↑↓ 选择 · Enter 执行 · Esc 关闭</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue';
import { setSnowEnabled, snowEnabled } from '../scripts/snow-state.js';

const INDEX_URL = '/search-index.json';
const CIPAI_INDEX_URL = '/cipai-index.json';

/** 模块级缓存：ClientRouter 换页不重新拉取 */
let cachedPosts = null;
let cachedCipai = null;

const isOpen = ref(false);
const query = ref('');
const selectedIndex = ref(0);
const inputRef = ref(null);
const dialogRef = ref(null);
let lastFocused = null;

const indexData = ref(cachedPosts || []);
const cipaiData = ref(cachedCipai || []);
const indexLoading = ref(false);
const indexError = ref(null);

async function ensureIndex() {
  if (cachedPosts && cachedCipai) {
    indexData.value = cachedPosts;
    cipaiData.value = cachedCipai;
    return;
  }
  if (indexLoading.value) return;
  indexLoading.value = true;
  indexError.value = null;
  try {
    const [postsRes, cipaiRes] = await Promise.all([
      cachedPosts ? Promise.resolve(null) : fetch(INDEX_URL),
      cachedCipai ? Promise.resolve(null) : fetch(CIPAI_INDEX_URL).catch(() => null),
    ]);

    if (postsRes) {
      if (!postsRes.ok) throw new Error(`HTTP ${postsRes.status}`);
      const posts = await postsRes.json();
      if (!Array.isArray(posts)) throw new Error('索引格式异常');
      cachedPosts = posts;
      indexData.value = posts;
    }

    if (cipaiRes && cipaiRes.ok) {
      const cipai = await cipaiRes.json();
      if (Array.isArray(cipai)) {
        cachedCipai = cipai;
        cipaiData.value = cipai;
      }
    }
  } catch (err) {
    indexError.value = err.message;
    console.error('[SearchModal] 检索索引加载失败:', err);
  } finally {
    indexLoading.value = false;
  }
}

const quickActions = [
  {
    uid: 'act:poetry',
    kind: 'action',
    title: '前往填词工坊（153 词牌声律 IDE）',
    meta: '/poetry',
    snippet: '逐字平仄校验、三本韵书切换与同韵推敲',
    keywords: '填词 工坊 词牌 平仄 poetry',
    run: () => navigateTo('/poetry'),
  },
  {
    uid: 'act:poems',
    kind: 'action',
    title: '展阅诗词墙与五大主题策展',
    meta: '/poems',
    snippet: '星海与型月、经行山河、史咏人间等 81 篇作品',
    keywords: '诗词 诗集 主题 poems',
    run: () => navigateTo('/poems'),
  },
  {
    uid: 'act:images',
    kind: 'action',
    title: '进入影廊原比例画册',
    meta: '/images',
    snippet: '443 幅经行摄影与二次元插画归档',
    keywords: '相册 影廊 图录 images gallery',
    run: () => navigateTo('/images'),
  },
  {
    uid: 'act:theme',
    kind: 'action',
    title: '切换昼夜视觉模式（冬夜天文台 / 冷雪釉）',
    meta: 'Theme',
    snippet: '立即切换全站深浅配色并写入本地记忆',
    keywords: '切换 主题 暗夜 白昼 深色 浅色 theme dark light',
    run: () => {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const next = isLight ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('shiro-theme', next); } catch (e) {}
      closeModal();
    },
  },
  {
    uid: 'act:snow',
    kind: 'action',
    title: '开关星雪背景粒子',
    meta: 'Snow',
    snippet: '切换飘雪动效并保存偏好',
    keywords: '飘雪 下雪 snow 开关',
    run: () => {
      setSnowEnabled(!snowEnabled());
      closeModal();
    },
  },
];

const items = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return quickActions;

  const hits = [];

  for (const act of quickActions) {
    if (`${act.title} ${act.keywords} ${act.snippet}`.toLowerCase().includes(q)) {
      hits.push({ ...act, score: 6 });
    }
  }

  for (const p of indexData.value) {
    const titleMatch = (p.title || '').toLowerCase().includes(q);
    const catMatch = (p.categories || []).some((c) => c.toLowerCase().includes(q));
    const tagMatch = (p.tags || []).some((t) => t.toLowerCase().includes(q));
    const body = (p.body || '').replace(/---[\s\S]*?---/, '');
    const bodyIdx = body.toLowerCase().indexOf(q);

    if (titleMatch || catMatch || tagMatch || bodyIdx !== -1) {
      let snippet = '';
      if (bodyIdx !== -1) {
        const start = Math.max(0, bodyIdx - 28);
        const end = Math.min(body.length, bodyIdx + 52);
        snippet = (start > 0 ? '…' : '') + body.substring(start, end).trim() + (end < body.length ? '…' : '');
      } else {
        snippet = body.substring(0, 68).trim() + (body.length > 68 ? '…' : '');
      }
      hits.push({
        uid: `poem:${p.slug}`,
        kind: 'poem',
        title: p.title,
        slug: p.slug,
        meta: p.tags?.[0] || p.categories?.[0] || '',
        date: p.date || '',
        snippet: snippet.replace(/[\n\r]+/g, ' '),
        score: titleMatch ? 12 : catMatch || tagMatch ? 7 : 3,
      });
    }
  }

  for (const cp of cipaiData.value) {
    const nameMatch = (cp.name || '').toLowerCase().includes(q);
    const aliasMatch = (cp.aliases || []).some((a) => String(a).toLowerCase().includes(q));
    if (nameMatch || aliasMatch) {
      hits.push({
        uid: `cipai:${cp.id}`,
        kind: 'cipai',
        title: cp.name,
        patternId: cp.id,
        meta: `${cp.charCount || ''}字`,
        date: cp.type || '词牌',
        snippet: `在填词工坊打开《${cp.name}》格律模板`,
        score: nameMatch ? 9 : 5,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, 18);
});

watch(query, () => {
  selectedIndex.value = 0;
});

function kindLabel(kind) {
  if (kind === 'poem') return '诗作';
  if (kind === 'cipai') return '词牌';
  return '指令';
}

function badgeClass(kind) {
  if (kind === 'poem') return 'border-[var(--seal-border)] bg-[var(--seal-soft)] text-[var(--seal-text)]';
  if (kind === 'cipai') return 'border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)]';
  return 'border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--muted)]';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlight(text, q) {
  const safeText = escapeHtml(text || '');
  const trimmed = (q || '').trim();
  if (!safeText || !trimmed) return safeText;
  const escaped = escapeHtml(trimmed).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safeText.replace(new RegExp(`(${escaped})`, 'gi'), '<mark class="bg-transparent text-[var(--seal-text)] font-semibold underline">$1</mark>');
}

const openModal = () => {
  lastFocused = document.activeElement;
  isOpen.value = true;
  query.value = '';
  selectedIndex.value = 0;
  document.body.style.overflow = 'hidden';
  ensureIndex();
  nextTick(() => {
    inputRef.value?.focus();
  });
};

const closeModal = () => {
  isOpen.value = false;
  document.body.style.overflow = '';
  if (lastFocused && typeof lastFocused.focus === 'function') {
    lastFocused.focus();
    lastFocused = null;
  }
};

const selectNext = () => {
  if (!items.value.length) return;
  selectedIndex.value = (selectedIndex.value + 1) % items.value.length;
};

const selectPrev = () => {
  if (!items.value.length) return;
  selectedIndex.value = (selectedIndex.value - 1 + items.value.length) % items.value.length;
};

const selectCurrent = () => {
  const target = items.value[selectedIndex.value];
  if (target) activateItem(target);
};

async function navigateTo(url) {
  isOpen.value = false;
  document.body.style.overflow = '';
  try {
    const { navigate } = await import('astro:transitions/client');
    await navigate(url);
  } catch (err) {
    window.location.href = url;
  }
}

function activateItem(item) {
  if (item.kind === 'poem') {
    navigateTo(`/posts/${encodeURIComponent(item.slug)}`);
  } else if (item.kind === 'cipai') {
    navigateTo(`/poetry?pattern=${encodeURIComponent(item.patternId)}`);
  } else if (typeof item.run === 'function') {
    item.run();
  }
}

function trapFocus(e) {
  const root = dialogRef.value;
  if (!root) return;
  const focusables = [...root.querySelectorAll('input, button, a[href]')];
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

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
  document.body.style.overflow = '';
  window.removeEventListener('keydown', handleGlobalKey);
  window.removeEventListener('shiro:open-search', handleOpenRequest);
});
</script>

<style scoped>
.cmd-input::placeholder {
  color: rgb(var(--muted-rgb) / 0.65);
}
</style>
