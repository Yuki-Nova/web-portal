<template>
  <div class="space-y-6">
    <!-- 顶部筛选与视图切换 -->
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
      <!-- 主题 + 体裁筛选 -->
      <div class="space-y-2.5">
        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            v-for="t in themeOptions"
            :key="t.id"
            type="button"
            @click="selectTheme(t.id)"
            class="px-3 py-1.5 rounded-[var(--r-pill)] border transition-colors cursor-pointer"
            :class="
              selectedTheme === t.id
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-strong)]'
            "
          >
            {{ t.name }}
            <span class="tabular text-[10px] opacity-75 ml-0.5">{{ themeCount(t.id) }}</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            @click="selectCategory(cat)"
            class="py-1 border-b-2 transition-colors cursor-pointer"
            :class="
              selectedCategory === cat
                ? 'text-[var(--text)] border-[var(--accent)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--accent)]'
            "
          >
            {{ cat }}
          </button>

          <span class="text-[var(--line-strong)]" aria-hidden="true">/</span>

          <button
            v-for="tag in tags"
            :key="tag"
            type="button"
            @click="selectTag(tag)"
            class="py-1 border-b-2 transition-colors cursor-pointer"
            :class="
              selectedTag === tag
                ? 'text-[var(--text)] border-[var(--seal)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--seal-text)]'
            "
          >
            #{{ tag }}
          </button>
        </div>
      </div>

      <!-- 右侧视图控制 -->
      <div class="flex flex-wrap items-center gap-2 text-xs flex-shrink-0">
        <div class="inline-flex rounded-[var(--r-md)] border border-[var(--line)] p-0.5 bg-[var(--surface-2)]">
          <button
            type="button"
            @click="viewMode = 'desk'"
            class="px-2.5 py-1 rounded-[var(--r-sm)] cursor-pointer transition-colors"
            :class="viewMode === 'desk' ? 'bg-[var(--surface)] text-[var(--accent)] font-medium' : 'text-[var(--muted)]'"
          >
            展读台
          </button>
          <button
            type="button"
            @click="viewMode = 'grid'"
            class="px-2.5 py-1 rounded-[var(--r-sm)] cursor-pointer transition-colors"
            :class="viewMode === 'grid' ? 'bg-[var(--surface)] text-[var(--accent)] font-medium' : 'text-[var(--muted)]'"
          >
            策展目录
          </button>
        </div>

        <button
          v-if="viewMode === 'desk'"
          type="button"
          @click="verticalMode = !verticalMode"
          class="wenku-btn wenku-btn-ghost px-2.5 py-1 min-h-[32px] text-xs"
        >
          {{ verticalMode ? '竖排' : '横排' }}
        </button>
        <button
          type="button"
          @click="randomPoem"
          class="wenku-btn wenku-btn-secondary px-3 py-1 min-h-[32px] text-xs"
        >
          随机一首
        </button>
        <span class="tabular text-[var(--muted)]">
          {{ filteredPoems.length ? currentIndex + 1 : 0 }} / {{ filteredPoems.length }}
        </span>
      </div>
    </div>

    <!-- 载入态 / 错误态 -->
    <div v-if="loading" class="py-20 text-center text-xs text-[var(--muted)]">
      正在载入诗集卷宗…
    </div>

    <div v-else-if="loadError" class="py-16 text-center text-sm text-[var(--seal-text)] astro-card">
      诗词索引加载失败：{{ loadError }}
    </div>

    <div v-else-if="!filteredPoems.length" class="py-16 text-center text-sm text-[var(--muted)] astro-card">
      当前筛选下暂无篇目，可重置主题或体裁再试。
    </div>

    <!-- 模式一：策展目录网格 -->
    <div
      v-else-if="viewMode === 'grid'"
      class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
    >
      <article
        v-for="(poem, idx) in filteredPoems"
        :key="poem.slug"
        class="astro-card p-5 flex flex-col justify-between gap-4 hover:border-[var(--accent)] cursor-pointer"
        @click="openInDesk(idx)"
      >
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <span class="px-2 py-0.5 rounded-[var(--r-pill)] bg-[var(--accent-soft)] text-[var(--accent)]">
              {{ poem.themeName }}
            </span>
            <span class="tabular text-[var(--muted)]">{{ poem.tags?.[0] || poem.categories?.[0] || '' }}</span>
          </div>

          <h2 class="font-serif text-lg font-semibold text-[var(--text)] m-0 truncate">
            {{ poem.title }}
          </h2>

          <p class="font-poem text-sm text-[var(--muted)] leading-relaxed m-0 line-clamp-3">
            {{ poem.lines?.slice(0, 2).join(' ') }}
          </p>
        </div>

        <div class="pt-3 border-t border-[var(--line)] flex items-center justify-between text-xs">
          <a
            :href="`/posts/${encodeURIComponent(poem.slug)}`"
            class="text-[var(--accent)] hover:underline no-underline"
            @click.stop
          >
            品读全文 →
          </a>
          <span class="text-[var(--muted)] tabular">{{ poem.date }}</span>
        </div>
      </article>
    </div>

    <!-- 模式二：单首主展读台 -->
    <div
      v-else
      class="relative max-w-[48rem] mx-auto select-text"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <article class="astro-card px-5 py-8 sm:px-10 sm:py-10 min-h-[420px] flex flex-col justify-between">
        <Transition name="poem-turn" mode="out-in">
          <div v-if="currentPoem" :key="currentPoem.slug" class="flex-1 flex flex-col justify-between">
            <div>
              <header class="flex flex-wrap items-start justify-between gap-4 pb-5 mb-7 border-b border-[var(--line)]">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2 text-[11px] mb-1.5">
                    <span class="px-2 py-0.5 rounded-[var(--r-pill)] bg-[var(--accent-soft)] text-[var(--accent)]">
                      {{ currentPoem.themeName }}
                    </span>
                    <span class="tabular text-[var(--muted)]">{{ currentPoem.date }}</span>
                  </div>
                  <h2 class="text-xl sm:text-2xl font-serif font-semibold text-[var(--text)] tracking-[0.14em] m-0">
                    <a
                      :href="postUrl"
                      class="text-inherit hover:text-[var(--accent)] transition-colors no-underline"
                    >
                      {{ currentPoem.title }}
                    </a>
                  </h2>
                </div>

                <div class="flex flex-wrap items-center gap-2 flex-shrink-0 text-xs">
                  <span
                    v-for="t in currentPoem.tags"
                    :key="t"
                    class="px-2 py-0.5 rounded-[var(--r-sm)] bg-[var(--surface-2)] text-[var(--muted)] border border-[var(--line)]"
                  >
                    {{ t }}
                  </span>
                </div>
              </header>

              <!-- 诗正文（结构化安全渲染，零 v-html） -->
              <div
                v-if="verticalMode && canVertical"
                class="flex justify-center overflow-x-auto py-3"
              >
                <div class="wenku-vertical max-h-[380px]">
                  <div v-for="(stanza, si) in currentPoem.stanzas" :key="si" class="pl-5">
                    <p v-for="(line, li) in stanza" :key="li" class="m-0">{{ line }}</p>
                  </div>
                </div>
              </div>
              <div v-else class="wenku-verse space-y-5 text-center sm:text-left">
                <div v-for="(stanza, si) in currentPoem.stanzas" :key="si" class="space-y-1.5">
                  <p v-for="(line, li) in stanza" :key="li" class="m-0 text-[var(--text)]">
                    {{ line }}
                  </p>
                </div>
              </div>

              <!-- 题咏影存附图 -->
              <div
                v-if="currentPoem.images?.length"
                class="mt-10 pt-6 border-t border-[var(--line)] text-left"
              >
                <div class="flex items-center justify-between mb-4 text-xs">
                  <span class="text-[var(--accent)]">题咏影存 · {{ currentPoem.images.length }} 张</span>
                  <span class="text-[11px] text-[var(--muted)]">点击查看大图</span>
                </div>
                <div
                  class="grid gap-4"
                  :class="
                    currentPoem.images.length === 1
                      ? 'grid-cols-1 max-w-md mx-auto'
                      : currentPoem.images.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-2 sm:grid-cols-3'
                  "
                >
                  <figure
                    v-for="(img, idx) in currentPoem.images"
                    :key="idx"
                    class="m-0 group cursor-zoom-in flex flex-col"
                    @click="openLightbox(idx)"
                  >
                    <div class="overflow-hidden rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface-2)] aspect-[4/3] flex items-center justify-center">
                      <div
                        v-if="failedImages.has(img.src)"
                        class="p-4 text-center text-[var(--muted)] text-xs"
                      >
                        <span class="block mb-1">{{ img.alt || '题咏配图' }}</span>
                        <span class="text-[11px] opacity-75">外链暂不可达</span>
                      </div>
                      <img
                        v-else
                        :src="img.src"
                        :alt="img.alt || currentPoem.title"
                        class="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        loading="lazy"
                        @error="onImageError(img.src)"
                      />
                    </div>
                    <figcaption v-if="img.alt" class="text-[11px] text-[var(--muted)] mt-1.5 truncate">
                      {{ img.alt }}
                    </figcaption>
                  </figure>
                </div>
              </div>
            </div>

            <footer class="mt-10 pt-4 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-4 text-xs">
              <div class="flex items-center gap-2 text-[var(--muted)]">
                <span class="seal-stamp w-4 h-4 text-[9px]" aria-hidden="true">雪</span>
                <span class="font-serif">yuki's stop</span>
              </div>

              <div class="flex flex-wrap items-center gap-3">
                <a :href="postUrl" class="text-[var(--accent)] hover:underline no-underline font-medium">
                  读全文 →
                </a>
                <a
                  v-if="workbenchUrl"
                  :href="workbenchUrl"
                  class="text-[var(--muted)] hover:text-[var(--accent)] no-underline"
                >
                  工坊验格律
                </a>
                <button
                  type="button"
                  @click="copyPoem"
                  class="text-[var(--muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                >
                  {{ copied ? '已复制' : '复制' }}
                </button>
                <button
                  type="button"
                  @click="cardOpen = true"
                  class="text-[var(--seal-text)] hover:underline cursor-pointer"
                >
                  导出诗笺
                </button>
              </div>
            </footer>
          </div>
        </Transition>
      </article>

      <!-- 上一首 / 下一首 -->
      <div class="flex items-center justify-between mt-4 text-xs">
        <button
          type="button"
          @click="prevPoem"
          class="min-h-[36px] max-[720px]:min-h-[44px] px-4 rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          ← 上一首
        </button>
        <span class="tabular text-[var(--muted)]">← → 键盘翻页</span>
        <button
          type="button"
          @click="nextPoem"
          class="min-h-[36px] max-[720px]:min-h-[44px] px-4 rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          下一首 →
        </button>
      </div>
    </div>

    <!-- 导出诗笺弹层（就地 fixed，禁 Teleport） -->
    <div
      v-if="cardOpen && currentPoem"
      class="fixed inset-0 z-[55] flex items-start justify-center overflow-y-auto bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="导出诗笺卡片"
      @click.self="cardOpen = false"
    >
      <div class="w-full max-w-lg my-8 p-5 rounded-[var(--r-lg)] bg-[var(--surface)] border border-[var(--line-strong)] shadow-[var(--shadow-float)]">
        <div class="flex items-baseline justify-between mb-3 pb-2 border-b border-[var(--line)]">
          <h3 class="text-sm font-serif font-semibold text-[var(--text)] m-0">
            {{ currentPoem.title }} · 诗笺卡片
          </h3>
          <button
            type="button"
            class="text-xs text-[var(--muted)] hover:text-[var(--text)] px-2 py-1 cursor-pointer"
            @click="cardOpen = false"
          >
            关闭 · Esc
          </button>
        </div>
        <PoemCardPanel
          :title="currentPoem.title"
          :groups="poemGroups"
          :date="currentPoem.date"
          :tags="currentPoem.tags || []"
        />
      </div>
    </div>

    <!-- 附图灯箱（就地 fixed，禁 Teleport） -->
    <div
      v-if="lightboxOpen && currentLightboxImage"
      class="fixed inset-0 z-[60] bg-black/95 flex flex-col justify-between p-4 sm:p-6 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="题咏附图大图预览"
      @click.self="lightboxOpen = false"
    >
      <div class="flex items-center justify-between text-white/80 text-xs">
        <span class="tabular">{{ lightboxIndex + 1 }} / {{ currentPoem.images.length }}</span>
        <button
          type="button"
          class="px-3 py-1.5 rounded-[var(--r-md)] border border-white/25 hover:border-white/60 text-white cursor-pointer"
          @click="lightboxOpen = false"
        >
          关闭 · Esc
        </button>
      </div>
      <div class="flex-1 min-h-0 flex items-center justify-center py-4">
        <img
          :src="currentLightboxImage.src"
          :alt="currentLightboxImage.alt || currentPoem.title"
          class="max-w-full max-h-[80vh] object-contain"
        />
      </div>
      <div class="text-center text-xs text-white/75">
        {{ currentLightboxImage.alt || currentPoem.title }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import PoemCardPanel from './PoemCardPanel.vue';
import { splitPoemGroups } from '../utils/poem-card.js';
import { POEM_THEMES } from '../utils/poem-themes.js';

let cachedList = null;

const poems = ref(cachedList || []);
const loading = ref(!cachedList);
const loadError = ref('');

const themeOptions = [{ id: 'ALL', name: '全部主题' }, ...POEM_THEMES];
const categories = ['全部', '诗', '词', '诗词'];
const tags = ['七绝', '七律', '五律', '词', '古体'];

const selectedTheme = ref('ALL');
const selectedCategory = ref('全部');
const selectedTag = ref('');
const viewMode = ref('desk');
const verticalMode = ref(false);
const currentIndex = ref(0);
const copied = ref(false);
const cardOpen = ref(false);
const lightboxOpen = ref(false);
const lightboxIndex = ref(0);
const failedImages = ref(new Set());

let touchX = 0;
let copyTimer = 0;

function themeCount(id) {
  if (id === 'ALL') return poems.value.length;
  return poems.value.filter((p) => p.themeId === id).length;
}

const filteredPoems = computed(() => {
  return poems.value.filter((p) => {
    if (selectedTheme.value !== 'ALL' && p.themeId !== selectedTheme.value) return false;
    if (selectedCategory.value !== '全部' && !(p.categories || []).includes(selectedCategory.value)) return false;
    if (selectedTag.value && !(p.tags || []).includes(selectedTag.value)) return false;
    return true;
  });
});

const currentPoem = computed(() => filteredPoems.value[currentIndex.value] || null);
const postUrl = computed(() => (currentPoem.value ? `/posts/${encodeURIComponent(currentPoem.value.slug)}` : '#'));
const canVertical = computed(() => {
  if (!currentPoem.value) return false;
  return (currentPoem.value.rawText || '').length <= 260 && !(currentPoem.value.images || []).length;
});
const workbenchUrl = computed(() => {
  const p = currentPoem.value;
  if (!p || !p.patternId) return '';
  const txt = (p.rawText || '').trim();
  return txt && txt.length <= 420
    ? `/poetry?pattern=${encodeURIComponent(p.patternId)}&text=${encodeURIComponent(txt)}`
    : `/poetry?pattern=${encodeURIComponent(p.patternId)}`;
});
const poemGroups = computed(() => splitPoemGroups(currentPoem.value?.rawText || ''));
const currentLightboxImage = computed(() => currentPoem.value?.images?.[lightboxIndex.value] || null);

function syncThemeUrl(id) {
  try {
    const url = new URL(window.location.href);
    if (id === 'ALL') url.searchParams.delete('theme');
    else url.searchParams.set('theme', id);
    window.history.replaceState({}, '', url);
  } catch (e) {}
}

function selectTheme(id) {
  selectedTheme.value = id;
  currentIndex.value = 0;
  syncThemeUrl(id);
}

function selectCategory(cat) {
  selectedCategory.value = cat;
  selectedTag.value = '';
  currentIndex.value = 0;
}

function selectTag(tag) {
  selectedTag.value = selectedTag.value === tag ? '' : tag;
  currentIndex.value = 0;
}

function openInDesk(idx) {
  currentIndex.value = idx;
  viewMode.value = 'desk';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function nextPoem() {
  if (!filteredPoems.value.length) return;
  currentIndex.value = (currentIndex.value + 1) % filteredPoems.value.length;
}

function prevPoem() {
  if (!filteredPoems.value.length) return;
  currentIndex.value = (currentIndex.value - 1 + filteredPoems.value.length) % filteredPoems.value.length;
}

function randomPoem() {
  const n = filteredPoems.value.length;
  if (n <= 1) return;
  let r = currentIndex.value;
  for (let i = 0; i < 8; i++) {
    r = Math.floor(Math.random() * n);
    if (r !== currentIndex.value) break;
  }
  currentIndex.value = r;
  viewMode.value = 'desk';
}

async function copyPoem() {
  if (!currentPoem.value) return;
  const text = `《${currentPoem.value.title}》\n${currentPoem.value.rawText}`;
  try {
    await navigator.clipboard?.writeText(text);
    copied.value = true;
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copied.value = false;
    }, 1800);
  } catch (e) {}
}

function openLightbox(idx) {
  lightboxIndex.value = idx;
  lightboxOpen.value = true;
}

function onImageError(src) {
  failedImages.value = new Set([...failedImages.value, src]);
}

function onTouchStart(e) {
  touchX = e.touches?.[0]?.clientX || 0;
}

function onTouchEnd(e) {
  const dx = (e.changedTouches?.[0]?.clientX || 0) - touchX;
  if (Math.abs(dx) < 55) return;
  if (dx > 0) prevPoem();
  else nextPoem();
}

function onKeydown(e) {
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (e.key === 'Escape') {
    if (lightboxOpen.value) lightboxOpen.value = false;
    else if (cardOpen.value) cardOpen.value = false;
    return;
  }
  if (viewMode.value === 'desk' && !cardOpen.value && !lightboxOpen.value) {
    if (e.key === 'ArrowLeft') prevPoem();
    else if (e.key === 'ArrowRight') nextPoem();
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  try {
    const params = new URLSearchParams(window.location.search);
    const urlTheme = params.get('theme');
    if (urlTheme && POEM_THEMES.some((t) => t.id === urlTheme)) {
      selectedTheme.value = urlTheme;
    }
  } catch (e) {}

  if (!cachedList) {
    loading.value = true;
    try {
      const res = await fetch('/poems-index.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      cachedList = Array.isArray(data) ? data : [];
      poems.value = cachedList;
    } catch (err) {
      loadError.value = err.message;
    } finally {
      loading.value = false;
    }
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.clearTimeout(copyTimer);
});
</script>

<style scoped>
.poem-turn-enter-active,
.poem-turn-leave-active {
  transition: opacity 180ms var(--ease), transform 180ms var(--ease);
}

.poem-turn-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.poem-turn-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .poem-turn-enter-active,
  .poem-turn-leave-active {
    transition: none;
  }
}
</style>
