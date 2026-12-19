<template>
  <div class="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-8 lg:gap-12 items-start">
    <!-- 左侧吸顶目录栏：标题 + 部居（分类）+ 韵体（标签）+ 卷次（年份） -->
    <aside class="lg:sticky lg:top-20 space-y-5">
      <header class="pb-4 border-b border-[var(--line-strong)]">
        <div class="text-xs font-serif text-[var(--indigo)] tracking-widest mb-1">文集总目</div>
        <div class="flex items-baseline justify-between gap-2">
          <h1 class="text-2xl font-serif font-semibold text-[var(--text)] tracking-[0.14em] m-0">
            归档
          </h1>
          <span class="text-xs tabular text-[var(--muted)]">
            <template v-if="hasActiveFilter">{{ filteredPosts.length }} / {{ posts.length }} 篇</template>
            <template v-else>总 {{ posts.length }} 篇</template>
          </span>
        </div>
        <button
          v-if="hasActiveFilter"
          type="button"
          @click="resetFilters"
          class="mt-2.5 text-[11px] font-serif text-[var(--seal-text)] hover:underline cursor-pointer"
        >
          重置筛选（{{ activeFilterSummary }}）
        </button>
      </header>

      <!-- 部居（分类） -->
      <section aria-label="按部居分类筛选" class="space-y-1.5">
        <div class="text-[11px] font-serif text-[var(--muted)] tracking-widest">部居 · 分类</div>
        <ul class="list-none m-0 p-0 flex flex-wrap lg:flex-col gap-1 lg:gap-0.5 text-[13px] font-serif">
          <li>
            <button
              type="button"
              @click="setCat('')"
              class="w-full flex items-center justify-between gap-3 px-2.5 py-1.5 border-l-2 transition-colors cursor-pointer text-left"
              :class="
                !selectedCat
                  ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--text)] font-semibold'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--indigo)] hover:bg-[var(--indigo-soft)]/50'
              "
            >
              <span>全部</span>
              <span class="text-[11px] tabular opacity-75">{{ posts.length }}</span>
            </button>
          </li>
          <li v-for="(item, idx) in categoryList" :key="item.name">
            <button
              type="button"
              @click="setCat(item.name)"
              class="w-full flex items-center justify-between gap-3 px-2.5 py-1.5 border-l-2 transition-colors cursor-pointer text-left"
              :class="
                selectedCat === item.name
                  ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--text)] font-semibold'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--indigo)] hover:bg-[var(--indigo-soft)]/50'
              "
            >
              <span class="flex items-baseline gap-1.5 min-w-0">
                <span class="text-[10px] text-[var(--indigo)] hidden lg:inline opacity-80">{{ toChineseNumeral(idx + 1) }}、</span>
                <span class="truncate">{{ item.name }}</span>
              </span>
              <span class="text-[11px] tabular opacity-75 flex-shrink-0">{{ item.count }}</span>
            </button>
          </li>
        </ul>
      </section>

      <!-- 韵体（标签） -->
      <section aria-label="按韵体标签筛选" class="pt-4 border-t border-[var(--line)] space-y-2">
        <div class="text-[11px] font-serif text-[var(--muted)] tracking-widest">韵体 · 标签</div>
        <div class="flex flex-wrap gap-x-3 gap-y-1.5 text-[12.5px] font-serif">
          <button
            v-for="item in tagList"
            :key="item.name"
            type="button"
            @click="setTag(selectedTag === item.name ? '' : item.name)"
            class="inline-flex items-baseline gap-1 py-0.5 border-b-[1.5px] transition-colors cursor-pointer"
            :class="
              selectedTag === item.name
                ? 'text-[var(--indigo)] border-[var(--indigo)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--indigo)]'
            "
          >
            <span>{{ item.name }}</span>
            <span class="text-[10px] tabular opacity-70">{{ item.count }}</span>
          </button>
        </div>
      </section>

      <!-- 卷次（年份） -->
      <section aria-label="按卷次年份筛选" class="pt-4 border-t border-[var(--line)] space-y-2">
        <div class="text-[11px] font-serif text-[var(--muted)] tracking-widest">卷次 · 年份</div>
        <div class="flex flex-wrap gap-x-3 gap-y-1.5 text-xs tabular">
          <button
            type="button"
            @click="setYear('')"
            class="py-0.5 border-b-[1.5px] font-serif transition-colors cursor-pointer"
            :class="
              !selectedYear
                ? 'text-[var(--indigo)] border-[var(--indigo)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--indigo)]'
            "
          >
            全部
          </button>
          <button
            v-for="item in yearList"
            :key="item.name"
            type="button"
            @click="setYear(selectedYear === item.name ? '' : item.name)"
            class="inline-flex items-baseline gap-1 py-0.5 border-b-[1.5px] transition-colors cursor-pointer"
            :class="
              selectedYear === item.name
                ? 'text-[var(--indigo)] border-[var(--indigo)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--indigo)]'
            "
          >
            <span>{{ item.name === '早期' ? '早期' : `${item.name}` }}</span>
            <span class="text-[10px] opacity-65">{{ item.count }}</span>
          </button>
        </div>
      </section>
    </aside>

    <!-- 右侧编年清单 -->
    <div class="min-w-0">
      <div
        v-if="filteredPosts.length === 0"
        class="py-16 text-center text-sm font-serif text-[var(--muted)] border-t border-b border-[var(--line)]"
      >
        当前筛选条件下暂无篇目，
        <button
          type="button"
          @click="resetFilters"
          class="text-[var(--indigo)] underline underline-offset-4 cursor-pointer"
        >
          重置筛选
        </button>
      </div>

      <div v-else class="space-y-10">
        <section v-for="group in groupedPagePosts" :key="group.year">
          <div class="flex items-baseline justify-between border-b border-[var(--line)] pb-2.5 mb-1.5">
            <h2 class="text-lg sm:text-xl font-serif font-semibold text-[var(--text)] flex items-baseline gap-3 m-0">
              <span class="text-xs text-[var(--indigo)] font-serif">卷{{ toChineseNumeral(group.juan) }}</span>
              <span>{{ group.year === '早期' ? '早期' : `${group.year} 年` }}</span>
            </h2>
            <span class="text-xs tabular text-[var(--muted)]">
              {{ group.posts.length }} 篇
            </span>
          </div>

          <div class="divide-y divide-[var(--rail-soft)]">
            <article
              v-for="post in group.posts"
              :key="post.slug"
              class="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4 group"
            >
              <div class="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 min-w-0">
                <span class="hidden sm:inline text-xs tabular text-[var(--muted)] w-12 flex-shrink-0">
                  {{ post.md }}
                </span>
                <a
                  :href="`/posts/${encodeURIComponent(post.slug)}/`"
                  class="font-poem text-[15px] sm:text-base text-[var(--text)] group-hover:text-[var(--indigo)] transition-colors sm:truncate no-underline"
                >
                  {{ post.title }}
                </a>
              </div>

              <div class="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="sm:hidden tabular text-[var(--muted)]">
                    {{ post.md }}
                  </span>
                  <span v-if="post.genre" class="font-serif text-[var(--indigo)]">
                    {{ post.genre }}
                  </span>
                </div>
                <span
                  class="text-[var(--muted)] group-hover:text-[var(--indigo)] group-hover:translate-x-0.5 transition-all"
                  aria-hidden="true"
                >
                  →
                </span>
              </div>
            </article>
          </div>
        </section>
      </div>

      <!-- 分页 -->
      <nav
        v-if="totalPages > 1"
        aria-label="归档分页"
        class="mt-12 pt-5 border-t border-[var(--line)] flex items-center justify-center gap-5 text-xs"
      >
        <button
          type="button"
          :disabled="currentPage <= 1"
          :aria-disabled="currentPage <= 1"
          @click="goPage(currentPage - 1)"
          class="min-h-[36px] max-[720px]:min-h-[44px] px-3.5 border border-[var(--line)] font-serif transition-colors"
          :class="
            currentPage <= 1
              ? 'text-[var(--muted)] opacity-40 cursor-not-allowed'
              : 'text-[var(--text)] hover:border-[var(--indigo)] hover:text-[var(--indigo)] cursor-pointer'
          "
        >
          ‹ 上页
        </button>

        <span class="tabular text-[var(--muted)]">
          {{ currentPage }} / {{ totalPages }}
        </span>

        <button
          type="button"
          :disabled="currentPage >= totalPages"
          :aria-disabled="currentPage >= totalPages"
          @click="goPage(currentPage + 1)"
          class="min-h-[36px] max-[720px]:min-h-[44px] px-3.5 border border-[var(--line)] font-serif transition-colors"
          :class="
            currentPage >= totalPages
              ? 'text-[var(--muted)] opacity-40 cursor-not-allowed'
              : 'text-[var(--text)] hover:border-[var(--indigo)] hover:text-[var(--indigo)] cursor-pointer'
          "
        >
          下页 ›
        </button>
      </nav>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { toChineseNumeral } from '../utils/zh-numeral.js';

const props = defineProps({
  posts: { type: Array, required: true },
  initialCat: { type: String, default: '' },
  initialTag: { type: String, default: '' },
  initialYear: { type: String, default: '' },
});

const PAGE_SIZE = 20;

const selectedCat = ref(props.initialCat || '');
const selectedTag = ref(props.initialTag || '');
const selectedYear = ref(props.initialYear || '');
const currentPage = ref(1);

const categoryList = computed(() => {
  const counts = new Map();
  for (const post of props.posts) {
    const cats = post.categories?.length ? post.categories : ['未分类'];
    for (const c of cats) {
      counts.set(c, (counts.get(c) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
});

const tagList = computed(() => {
  const counts = new Map();
  for (const post of props.posts) {
    const tags = post.tags?.length ? post.tags : ['未标记'];
    for (const t of tags) {
      counts.set(t, (counts.get(t) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
});

const yearList = computed(() => {
  const counts = new Map();
  for (const post of props.posts) {
    const y = post.year || '早期';
    counts.set(y, (counts.get(y) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => {
      if (a.name === '早期') return 1;
      if (b.name === '早期') return -1;
      return b.name.localeCompare(a.name);
    });
});

const filteredPosts = computed(() => {
  return props.posts.filter((post) => {
    const cats = post.categories?.length ? post.categories : ['未分类'];
    const tags = post.tags?.length ? post.tags : ['未标记'];
    const year = post.year || '早期';
    if (selectedCat.value && !cats.includes(selectedCat.value)) return false;
    if (selectedTag.value && !tags.includes(selectedTag.value)) return false;
    if (selectedYear.value && year !== selectedYear.value) return false;
    return true;
  });
});

const hasActiveFilter = computed(
  () => !!(selectedCat.value || selectedTag.value || selectedYear.value)
);

const activeFilterSummary = computed(() => {
  return [selectedCat.value, selectedTag.value, selectedYear.value].filter(Boolean).join(' · ');
});

const totalPages = computed(() => Math.ceil(filteredPosts.value.length / PAGE_SIZE) || 1);

const pagePosts = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE;
  return filteredPosts.value.slice(start, start + PAGE_SIZE);
});

const groupedPagePosts = computed(() => {
  const map = new Map();
  for (const post of pagePosts.value) {
    const y = post.year || '早期';
    if (!map.has(y)) map.set(y, []);
    map.get(y).push(post);
  }
  const years = Array.from(map.keys()).sort((a, b) => {
    if (a === '早期') return 1;
    if (b === '早期') return -1;
    return b.localeCompare(a);
  });
  return years.map((year, idx) => ({
    year,
    juan: idx + 1,
    posts: map.get(year),
  }));
});

function syncUrl() {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams();
  if (selectedCat.value) params.set('cat', selectedCat.value);
  if (selectedTag.value) params.set('tag', selectedTag.value);
  if (selectedYear.value) params.set('year', selectedYear.value);
  if (currentPage.value > 1) params.set('page', String(currentPage.value));
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
  window.history.replaceState(null, '', nextUrl);
}

function setCat(val) {
  selectedCat.value = val;
  currentPage.value = 1;
  syncUrl();
}

function setTag(val) {
  selectedTag.value = val;
  currentPage.value = 1;
  syncUrl();
}

function setYear(val) {
  selectedYear.value = val;
  currentPage.value = 1;
  syncUrl();
}

function resetFilters() {
  selectedCat.value = '';
  selectedTag.value = '';
  selectedYear.value = '';
  currentPage.value = 1;
  syncUrl();
}

function goPage(p) {
  if (p < 1 || p > totalPages.value) return;
  currentPage.value = p;
  syncUrl();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

onMounted(() => {
  const params = new URLSearchParams(window.location.search);
  const cat = params.get('cat');
  const tag = params.get('tag');
  const year = params.get('year');
  const page = parseInt(params.get('page') || '', 10);

  if (cat) selectedCat.value = cat;
  if (tag) selectedTag.value = tag;
  if (year) selectedYear.value = year;
  if (Number.isFinite(page) && page >= 1) {
    currentPage.value = Math.min(page, totalPages.value);
  }
});
</script>
