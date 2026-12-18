<template>
  <article
    class="bg-[var(--surface)] border-t border-b border-[var(--line-strong)] p-5 sm:p-9 flex flex-col sm:flex-row items-stretch justify-between gap-5 sm:gap-8 sm:min-h-[360px]"
    data-tilt
    :data-slug="current?.slug || ''"
    :data-title="current?.title || ''"
  >
    <!-- 信息与控制栏：移动端分作顶部元信息与底部操作行，桌面/平板为左侧竖栏 -->
    <div class="contents sm:flex sm:flex-col sm:justify-between sm:items-start sm:gap-4 sm:w-36 sm:flex-shrink-0 sm:order-1">
      <div class="flex sm:flex-col items-baseline sm:items-start justify-between gap-2 sm:gap-0 sm:space-y-1.5 order-1">
        <div class="flex items-baseline gap-2.5 sm:block sm:space-y-1.5">
          <div class="text-xs font-serif text-[var(--indigo)] tracking-widest">今日一签</div>
          <div class="text-xs tabular text-[var(--muted)]">
            No. {{ currentIndex + 1 }} / {{ poems.length }}
          </div>
        </div>
        <div v-if="current?.genre" class="text-[11px] font-serif text-[var(--muted)] sm:pt-1">
          {{ current.genre }}
        </div>
      </div>

      <div class="flex flex-wrap sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-3 pt-3 border-t border-[var(--line)] sm:pt-0 sm:border-t-0 order-3 sm:order-none w-full sm:w-auto">
        <div class="flex items-center gap-2 text-xs">
          <span class="seal-stamp w-4 h-4 text-[9px]" aria-hidden="true">雪</span>
          <span v-if="current?.date" class="tabular text-[11px] text-[var(--muted)]">{{ current.date }}</span>
        </div>

        <div class="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-3">
          <div class="flex items-center gap-3 text-xs font-serif">
            <button
              type="button"
              @click="copyQuote"
              class="min-h-[36px] px-1 text-[var(--muted)] hover:text-[var(--indigo)] transition-colors cursor-pointer"
            >
              {{ copied ? '已复制' : '复制' }}
            </button>
            <a
              v-if="current?.slug"
              :href="`/posts/${encodeURIComponent(current.slug)}`"
              class="min-h-[36px] inline-flex items-center px-1 text-[var(--seal-text)] hover:underline no-underline"
            >
              全文 →
            </a>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              @click="prev"
              aria-label="上一签"
              class="w-9 h-9 max-[720px]:w-11 max-[720px]:h-11 inline-flex items-center justify-center border border-[var(--line)] text-[var(--muted)] hover:text-[var(--indigo)] hover:border-[var(--indigo)] transition-colors cursor-pointer"
            >
              ‹
            </button>
            <button
              type="button"
              @click="next"
              aria-label="换一签"
              class="w-9 h-9 max-[720px]:w-11 max-[720px]:h-11 inline-flex items-center justify-center border border-[var(--line)] text-[var(--muted)] hover:text-[var(--indigo)] hover:border-[var(--indigo)] transition-colors cursor-pointer"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 主视觉：手机端横排诗笺，平板/桌面端竖排诗笺 -->
    <div class="flex-1 sm:flex sm:items-center overflow-x-auto py-1 sm:py-2 order-2 sm:order-2">
      <Transition name="poem-turn" mode="out-in">
        <div v-if="current" :key="current.title" class="w-full sm:w-max sm:mx-auto select-text">
          <!-- 移动端横排 -->
          <div class="sm:hidden space-y-3">
            <h2 class="font-serif font-semibold text-lg text-[var(--text)] tracking-[0.14em] m-0">
              <a
                :href="`/posts/${encodeURIComponent(current.slug)}`"
                class="no-underline text-inherit hover:text-[var(--indigo)] transition-colors"
              >
                {{ current.title }}
              </a>
            </h2>
            <div class="wenku-verse space-y-0.5">
              <p
                v-for="(line, idx) in displayLines"
                :key="idx"
                class="m-0 text-[var(--text)]"
              >
                {{ line }}
              </p>
            </div>
          </div>

          <!-- 平板及桌面端竖排 -->
          <div class="hidden sm:block wenku-vertical max-h-[330px]">
            <h2 class="font-serif font-semibold text-[21px] text-[var(--text)] tracking-[0.26em] pl-4 m-0">
              <a
                :href="`/posts/${encodeURIComponent(current.slug)}`"
                class="no-underline text-inherit hover:text-[var(--indigo)] transition-colors"
              >
                {{ current.title }}
              </a>
            </h2>
            <p
              v-for="(line, idx) in displayLines"
              :key="idx"
              class="m-0 text-[var(--text)]"
            >
              {{ line }}
            </p>
          </div>
        </div>
      </Transition>
    </div>
  </article>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({
  poems: { type: Array, default: () => [] },
});

const currentIndex = ref(0);
const history = ref([0]);
const historyPos = ref(0);
const copied = ref(false);
let copyTimer = 0;

const current = computed(() => props.poems[currentIndex.value] || props.poems[0] || null);

const displayLines = computed(() => {
  if (!current.value) return [];
  if (Array.isArray(current.value.lines) && current.value.lines.length > 0) {
    return current.value.lines;
  }
  return String(current.value.quote || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
});

function pickRandomIndex() {
  const n = props.poems.length;
  if (n <= 1) return 0;
  let candidate = currentIndex.value;
  for (let i = 0; i < 8; i += 1) {
    const r = Math.floor(Math.random() * n);
    if (r !== currentIndex.value) {
      candidate = r;
      break;
    }
  }
  return candidate;
}

function next() {
  if (!props.poems.length) return;
  if (historyPos.value < history.value.length - 1) {
    historyPos.value += 1;
    currentIndex.value = history.value[historyPos.value];
  } else {
    const idx = pickRandomIndex();
    history.value.push(idx);
    historyPos.value = history.value.length - 1;
    currentIndex.value = idx;
  }
  syncDebug();
}

function prev() {
  if (!props.poems.length) return;
  if (historyPos.value > 0) {
    historyPos.value -= 1;
    currentIndex.value = history.value[historyPos.value];
  } else {
    currentIndex.value = (currentIndex.value - 1 + props.poems.length) % props.poems.length;
    history.value.unshift(currentIndex.value);
  }
  syncDebug();
}

function syncDebug() {
  if (current.value) {
    window.__shiroFortune = { ...current.value };
  }
}

async function copyQuote() {
  if (!current.value) return;
  const text = `${current.value.quote}\n——《${current.value.title}》`;
  try {
    await navigator.clipboard?.writeText(text);
    copied.value = true;
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copied.value = false;
    }, 1800);
  } catch (e) {}
}

function onKeydown(e) {
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') prev();
  else if (e.key === 'ArrowRight') next();
}

onMounted(() => {
  // 首次进页随机抽一签，保证每次刷新都有新鲜诗意
  if (props.poems.length > 1) {
    const initial = Math.floor(Math.random() * props.poems.length);
    currentIndex.value = initial;
    history.value = [initial];
    historyPos.value = 0;
  }
  syncDebug();
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.clearTimeout(copyTimer);
});
</script>

<style scoped>
.poem-turn-enter-active,
.poem-turn-leave-active {
  transition: opacity 200ms var(--ease), transform 200ms var(--ease);
}

.poem-turn-enter-from {
  opacity: 0;
  transform: translateX(-8px);
}

.poem-turn-leave-to {
  opacity: 0;
  transform: translateX(8px);
}

@media (prefers-reduced-motion: reduce) {
  .poem-turn-enter-active,
  .poem-turn-leave-active {
    transition: none;
  }
}
</style>
