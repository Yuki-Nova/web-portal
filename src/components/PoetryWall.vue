<template>
  <div class="poetry-wall-wrapper grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6 lg:gap-10 items-start">
    <!-- 左侧吸顶目录栏（桌面端竖排；移动端收拢于顶部） -->
    <aside class="lg:sticky lg:top-20 space-y-4 lg:space-y-5">
      <header class="flex lg:block items-baseline justify-between gap-3 pb-3 border-b border-[var(--line-strong)]">
        <div>
          <div class="text-xs font-serif text-[var(--indigo)] tracking-widest mb-1">诗集展读</div>
          <h1 class="text-2xl font-serif font-semibold text-[var(--text)] tracking-[0.16em] m-0">
            诗词墙
          </h1>
        </div>
        <div class="text-xs tabular text-[var(--muted)] lg:mt-2">
          {{ filteredPoems.length ? currentIndex + 1 : 0 }} / {{ filteredPoems.length }}
          <span v-if="filteredPoems.length !== poems.length" class="ml-1 opacity-70">（共 {{ poems.length }}）</span>
        </div>
      </header>

      <!-- 体裁筛选 -->
      <section aria-label="按体裁筛选" class="space-y-1.5">
        <div class="text-[11px] font-serif text-[var(--muted)] tracking-widest hidden lg:block">体裁</div>
        <ul class="list-none m-0 p-0 flex flex-wrap lg:flex-col gap-1 lg:gap-0.5 text-[13px] font-serif">
          <li v-for="cat in categories" :key="cat">
            <button
              type="button"
              @click="selectCategory(cat)"
              class="w-full flex items-center justify-between gap-3 px-2.5 py-1.5 lg:py-1.5 border-l-2 transition-colors cursor-pointer text-left"
              :class="
                selectedCategory === cat
                  ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--text)] font-semibold'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--indigo)] hover:bg-[var(--indigo-soft)]/50'
              "
            >
              <span>{{ cat }}</span>
              <span class="text-[11px] tabular opacity-75">{{ getCategoryCount(cat) }}</span>
            </button>
          </li>
        </ul>
      </section>

      <!-- 格律筛选（显示当前体裁下的实时篇数） -->
      <section aria-label="按格律筛选" class="space-y-1.5 pt-3 border-t border-[var(--line)]">
        <div class="text-[11px] font-serif text-[var(--muted)] tracking-widest hidden lg:block">格律</div>
        <div class="flex flex-wrap gap-x-3 gap-y-1.5 text-[13px] font-serif">
          <button
            v-for="tag in popularTags"
            :key="tag"
            type="button"
            @click="selectTag(tag)"
            class="inline-flex items-baseline gap-1 py-0.5 border-b-[1.5px] transition-colors cursor-pointer"
            :class="
              selectedTag === tag
                ? 'text-[var(--indigo)] border-[var(--indigo)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--indigo)]'
            "
          >
            <span>{{ tag }}</span>
            <span class="text-[10px] tabular opacity-70">{{ getTagCount(tag) }}</span>
          </button>
        </div>
      </section>

      <!-- 视图与随机 -->
      <section class="pt-3 border-t border-[var(--line)] space-y-2">
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="verticalMode = !verticalMode"
            class="wenku-btn wenku-btn-ghost flex-1 px-2 py-1 min-h-[34px] text-xs border border-[var(--line)]"
            :title="verticalMode ? '切换为横排界行' : '切换为竖排诗笺'"
          >
            {{ verticalMode ? '竖排' : '横排' }}
          </button>
          <button
            type="button"
            @click="randomPoem"
            class="wenku-btn wenku-btn-secondary flex-1 px-2 py-1 min-h-[34px] text-xs"
          >
            随机一首
          </button>
        </div>
        <p class="hidden lg:block text-[11px] tabular text-[var(--muted)] m-0">
          ← → 键盘翻阅
        </p>
      </section>
    </aside>

    <!-- 右侧主展台 -->
    <div class="min-w-0">
      <!-- 空态 -->
      <div v-if="!currentPoem" class="py-16 text-center text-sm font-serif text-[var(--muted)] border-t border-b border-[var(--line)]">
        当前筛选下暂无篇目，可重置体裁或格律再试。
      </div>

      <!-- 单首主展台 -->
      <div
        v-else
        class="relative select-text"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
      <article
        class="bg-[var(--surface)] border-t border-b border-[var(--line-strong)] paper-folio px-4 py-6 sm:px-10 sm:py-10 min-h-[300px] sm:min-h-[420px] flex flex-col justify-between"
      >
        <Transition name="poem-turn" mode="out-in">
          <div :key="currentPoem.title" class="flex-1 flex flex-col justify-between">
            <div>
              <!-- 题头 -->
              <header class="flex items-start justify-between gap-4 pb-4 sm:pb-5 mb-5 sm:mb-7 border-b border-[var(--line)]">
                <div class="min-w-0">
                  <span class="text-[11px] tabular text-[var(--muted)] block mb-1">
                    {{ currentPoem.date }}
                  </span>
                  <h2 class="text-lg sm:text-2xl font-serif font-semibold text-[var(--text)] tracking-[0.08em] sm:tracking-[0.18em] m-0">
                    <a
                      :href="postUrl"
                      class="text-inherit hover:text-[var(--indigo)] transition-colors no-underline"
                      title="阅读全文"
                    >
                      {{ currentPoem.title }}
                    </a>
                  </h2>
                </div>

                <div class="flex flex-wrap items-center gap-2 flex-shrink-0 text-xs font-serif">
                  <span
                    v-for="t in currentPoem.tags"
                    :key="t"
                    class="text-[var(--indigo)]"
                  >
                    {{ t }}
                  </span>
                </div>
              </header>

              <!-- 诗正文：支持竖排 / 横排界行 -->
              <div
                v-if="verticalMode && canVertical"
                class="overflow-x-auto py-3"
              >
                <div class="wenku-vertical max-h-[360px] w-max mx-auto" v-html="poemParsed.textHtml"></div>
              </div>
              <div
                v-else
                class="wenku-verse text-center sm:text-left whitespace-pre-wrap"
                v-html="poemParsed.textHtml"
              ></div>

              <!-- 题咏影存附图 -->
              <div
                v-if="poemParsed.images.length > 0"
                class="mt-10 pt-6 border-t border-[var(--line)] text-left"
              >
                <div class="flex items-center justify-between mb-4 text-xs">
                  <span class="font-serif text-[var(--indigo)]">
                    题咏影存 · {{ poemParsed.images.length }} 张
                  </span>
                  <span class="text-[11px] text-[var(--muted)]">点击查看大图</span>
                </div>

                <div
                  class="grid gap-4"
                  :class="
                    poemParsed.images.length === 1
                      ? 'grid-cols-1 max-w-md mx-auto'
                      : poemParsed.images.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-2 sm:grid-cols-3'
                  "
                >
                  <figure
                    v-for="(img, idx) in poemParsed.images"
                    :key="idx"
                    class="m-0 group cursor-zoom-in flex flex-col"
                    @click="openLightbox(idx)"
                  >
                    <div class="overflow-hidden border border-[var(--line)] bg-[var(--surface-2)] aspect-[4/3] flex items-center justify-center">
                      <div
                        v-if="failedImages.has(img.src)"
                        class="p-4 text-center text-[var(--muted)] font-serif text-xs"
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
                    <figcaption
                      v-if="img.alt"
                      class="text-[11px] font-serif text-[var(--muted)] mt-1.5 truncate"
                    >
                      {{ img.alt }}
                    </figcaption>
                  </figure>
                </div>
              </div>
            </div>

            <!-- 底部操作与翻页 -->
            <footer class="mt-10 pt-4 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-4 text-xs">
              <div class="flex items-center gap-2 text-[var(--muted)] font-serif">
                <span class="seal-stamp w-4 h-4 text-[9px]" aria-hidden="true">雪</span>
                <span>yuki's stop</span>
              </div>

              <div class="flex flex-wrap items-center gap-4 font-serif">
                <a
                  :href="postUrl"
                  class="text-[var(--indigo)] hover:underline no-underline"
                >
                  读全文 →
                </a>
                <button
                  type="button"
                  @click="copyPoem"
                  class="text-[var(--muted)] hover:text-[var(--indigo)] transition-colors cursor-pointer"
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

      <!-- 左右换诗条 -->
      <div class="flex items-center justify-between mt-5 text-xs">
        <button
          type="button"
          @click="prevPoem"
          class="wenku-btn wenku-btn-secondary min-h-[40px] max-[720px]:min-h-[44px]"
          aria-label="上一首"
        >
          ← 上一首
        </button>
        <span class="tabular text-[var(--muted)]">
          {{ currentIndex + 1 }} / {{ filteredPoems.length }}
        </span>
        <button
          type="button"
          @click="nextPoem"
          class="wenku-btn wenku-btn-secondary min-h-[40px] max-[720px]:min-h-[44px]"
          aria-label="下一首"
        >
          下一首 →
        </button>
      </div>
    </div>
    </div>

    <!-- 灯箱（纯黑底，就地 fixed，禁 Teleport） -->
    <div
      v-if="isLightboxOpen && activeImage"
      class="fixed inset-0 z-[50] flex flex-col items-center justify-between bg-black p-4 sm:p-6 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="附图大图"
      @click.self="closeLightbox"
    >
      <div class="w-full max-w-5xl flex items-center justify-between text-white/85 py-2 text-xs">
        <div class="flex items-center gap-2 font-serif">
          <span>{{ currentPoem?.title }}</span>
          <span class="text-white/40">|</span>
          <span class="tabular text-white/70">
            {{ activeImageIndex + 1 }} / {{ poemParsed.images.length }}
          </span>
        </div>

        <button
          type="button"
          @click="closeLightbox"
          class="px-3 py-1.5 border border-white/25 hover:border-white/60 text-xs font-serif text-white transition-colors"
          aria-label="关闭大图预览"
        >
          关闭 · Esc
        </button>
      </div>

      <div class="relative w-full max-w-5xl flex-1 flex items-center justify-center min-h-0 py-2">
        <button
          v-if="poemParsed.images.length > 1"
          type="button"
          @click="prevImage"
          class="absolute left-2 sm:left-4 z-10 w-11 h-11 bg-black/60 hover:bg-black text-white border border-white/25 flex items-center justify-center text-xl"
          aria-label="上一张"
        >
          ‹
        </button>

        <img
          :src="activeImage.src"
          :alt="activeImage.alt || currentPoem?.title"
          class="max-h-[76vh] max-w-[92vw] sm:max-w-[85vw] object-contain"
        />

        <button
          v-if="poemParsed.images.length > 1"
          type="button"
          @click="nextImage"
          class="absolute right-2 sm:right-4 z-10 w-11 h-11 bg-black/60 hover:bg-black text-white border border-white/25 flex items-center justify-center text-xl"
          aria-label="下一张"
        >
          ›
        </button>
      </div>

      <div class="w-full max-w-2xl text-center py-2 min-h-[2rem]">
        <p v-if="activeImage.alt" class="text-xs font-serif text-white/85 tracking-wider m-0">
          {{ activeImage.alt }}
        </p>
      </div>
    </div>

    <!-- 笺纸卡片浮层（就地 fixed，禁 Teleport） -->
    <div
      v-if="cardOpen && currentPoem"
      class="fixed inset-0 z-[55] flex items-start justify-center overflow-y-auto bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="导出笺纸卡片"
      @click.self="cardOpen = false"
    >
      <div class="w-full max-w-lg my-8 p-5 bg-[var(--surface)] border border-[var(--line-strong)]">
        <div class="flex items-baseline justify-between mb-3 pb-2 border-b border-[var(--line)]">
          <h3 class="font-serif text-sm text-[var(--text)] m-0">笺纸卡片 · {{ currentPoem.title }}</h3>
          <button
            type="button"
            class="text-xs font-serif text-[var(--muted)] hover:text-[var(--indigo)] transition-colors px-2 py-1"
            @click="cardOpen = false"
          >
            关闭
          </button>
        </div>
        <PoemCardPanel
          :title="currentPoem.title"
          :groups="cardGroups"
          :date="currentPoem.date"
          :tags="cardTags"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import PoemCardPanel from './PoemCardPanel.vue';
import { splitGroupsFromHtml } from '../utils/poem-card.js';

const props = defineProps({
  poems: { type: Array, required: true },
});

const selectedCategory = ref('全部');
const selectedTag = ref('全部');
const currentIndex = ref(0);
const copied = ref(false);
const cardOpen = ref(false);
const verticalMode = ref(false);

const isLightboxOpen = ref(false);
const activeImageIndex = ref(0);
const failedImages = ref(new Set());

const categories = ['全部', '诗', '词', '诗词'];
const popularTags = ['全部', '七绝', '七律', '五律', '词'];

let touchStartX = 0;

const selectCategory = (cat) => {
  selectedCategory.value = cat;
  currentIndex.value = 0;
  closeLightbox();
};

const selectTag = (tag) => {
  selectedTag.value = tag;
  currentIndex.value = 0;
  closeLightbox();
};

const getCategoryCount = (cat) => {
  if (cat === '全部') return props.poems.length;
  return props.poems.filter((p) => p.categories && p.categories.includes(cat)).length;
};

const getTagCount = (tag) => {
  const base =
    selectedCategory.value === '全部'
      ? props.poems
      : props.poems.filter((p) => p.categories && p.categories.includes(selectedCategory.value));
  if (tag === '全部') return base.length;
  return base.filter((p) => p.tags && p.tags.includes(tag)).length;
};

const filteredPoems = computed(() => {
  return props.poems.filter((p) => {
    const matchCat =
      selectedCategory.value === '全部' ||
      (p.categories && p.categories.includes(selectedCategory.value));
    const matchTag =
      selectedTag.value === '全部' ||
      (p.tags && p.tags.includes(selectedTag.value));
    return matchCat && matchTag;
  });
});

const currentPoem = computed(() => {
  if (filteredPoems.value.length === 0) return null;
  return filteredPoems.value[currentIndex.value] || filteredPoems.value[0];
});

const postUrl = computed(() => {
  if (!currentPoem.value) return '/poems';
  const slug = currentPoem.value.slug || currentPoem.value.title?.replace(/\s+/g, '-');
  return `/posts/${encodeURIComponent(slug)}/`;
});

const poemParsed = computed(() => {
  if (!currentPoem.value || !currentPoem.value.content) {
    return { textHtml: '', images: [] };
  }
  const raw = currentPoem.value.content;
  const images = [];

  const imgTagRegex = /<img\b([^>]*?)(\/?>)/gi;
  let match;
  while ((match = imgTagRegex.exec(raw)) !== null) {
    const attrs = match[1];
    const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
    const altMatch = attrs.match(/alt=["']([^"']*)["']/i);
    if (srcMatch && srcMatch[1]) {
      images.push({ src: srcMatch[1], alt: altMatch ? altMatch[1] : '' });
    }
  }

  const mdImgRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  while ((match = mdImgRegex.exec(raw)) !== null) {
    images.push({ alt: match[1] || '', src: match[2].trim() });
  }

  const cleanHtml = raw
    .replace(/<img\b[^>]*\/?>/gi, '')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '')
    .replace(/(<br\s*\/?>\s*)+(?=<\/p>)/gi, '')
    .replace(/<p>\s*(<br\s*\/?>\s*)*<\/p>/gi, '')
    .trim();

  return { textHtml: cleanHtml, images };
});

const cardGroups = computed(() => splitGroupsFromHtml(poemParsed.value.textHtml));
const cardTags = computed(() => currentPoem.value?.tags || []);
const canVertical = computed(() => cardGroups.value.length > 0 && cardGroups.value.length <= 16);

const onImageError = (src) => {
  failedImages.value.add(src);
};

const openLightbox = (index) => {
  activeImageIndex.value = index;
  isLightboxOpen.value = true;
};

const closeLightbox = () => {
  isLightboxOpen.value = false;
};

const activeImage = computed(() => {
  const imgs = poemParsed.value.images;
  if (imgs.length === 0) return null;
  return imgs[activeImageIndex.value] || imgs[0];
});

const nextImage = () => {
  const total = poemParsed.value.images.length;
  if (total <= 1) return;
  activeImageIndex.value = (activeImageIndex.value + 1) % total;
};

const prevImage = () => {
  const total = poemParsed.value.images.length;
  if (total <= 1) return;
  activeImageIndex.value = (activeImageIndex.value - 1 + total) % total;
};

const nextPoem = () => {
  closeLightbox();
  if (!filteredPoems.value.length) return;
  currentIndex.value = (currentIndex.value + 1) % filteredPoems.value.length;
};

const prevPoem = () => {
  closeLightbox();
  if (!filteredPoems.value.length) return;
  currentIndex.value = (currentIndex.value - 1 + filteredPoems.value.length) % filteredPoems.value.length;
};

const randomPoem = () => {
  closeLightbox();
  if (filteredPoems.value.length < 2) return;
  let r;
  do {
    r = Math.floor(Math.random() * filteredPoems.value.length);
  } while (r === currentIndex.value);
  currentIndex.value = r;
};

const copyPoem = () => {
  if (!currentPoem.value) return;
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = poemParsed.value.textHtml;
  const plain = tempDiv.innerText || tempDiv.textContent || '';
  const text = `《${currentPoem.value.title}》\n\n${plain.trim()}\n\n—— yuki's stop`;
  navigator.clipboard?.writeText(text).then(() => {
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  });
};

const onTouchStart = (e) => {
  if (e.touches?.length === 1) touchStartX = e.touches[0].clientX;
};

const onTouchEnd = (e) => {
  if (!touchStartX || !e.changedTouches?.length) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  touchStartX = 0;
  if (Math.abs(dx) >= 48) {
    if (dx > 0) prevPoem();
    else nextPoem();
  }
};

const handleKeyDown = (e) => {
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (cardOpen.value && e.key === 'Escape') {
    cardOpen.value = false;
    return;
  }
  if (isLightboxOpen.value) {
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') prevImage();
    if (e.key === 'ArrowRight') nextImage();
    return;
  }
  if (e.key === 'ArrowLeft') prevPoem();
  if (e.key === 'ArrowRight') nextPoem();
};

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<style scoped>
.poem-turn-enter-active,
.poem-turn-leave-active {
  transition: opacity 200ms var(--ease), transform 200ms var(--ease);
}

.poem-turn-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.poem-turn-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (prefers-reduced-motion: reduce) {
  .poem-turn-enter-active,
  .poem-turn-leave-active {
    transition: none;
  }
}
</style>
