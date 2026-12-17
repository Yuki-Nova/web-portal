<template>
  <section
    class="astro-card relative overflow-hidden p-6 sm:p-8 lg:p-10"
    aria-label="时空星笺台"
  >
    <!-- 极细星轨装饰环 -->
    <div class="stage-orbit" aria-hidden="true"></div>

    <div class="relative flex flex-col lg:flex-row gap-8 lg:gap-10 items-stretch justify-between">
      <!-- 左：元信息 + 声律星轨点阵 + 控制台 -->
      <div class="flex flex-col justify-between gap-6 lg:w-64 flex-shrink-0 order-2 lg:order-1">
        <div class="space-y-3">
          <div class="flex items-center gap-2 text-xs">
            <span class="seal-stamp w-5 h-5 text-[10px]" aria-hidden="true">雪</span>
            <span class="tabular uppercase tracking-[0.18em] text-[var(--accent)] font-medium">
              TODAY · STAR-VERSE
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span
              v-if="current?.themeName"
              class="px-2 py-0.5 rounded-[var(--r-pill)] bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25"
            >
              {{ current.themeName }}
            </span>
            <span
              v-if="current?.genre"
              class="px-2 py-0.5 rounded-[var(--r-pill)] bg-[var(--surface-2)] text-[var(--muted)] border border-[var(--line)]"
            >
              {{ current.genre }}
            </span>
          </div>

          <div class="text-xs tabular text-[var(--muted)]">
            星笺 {{ currentIndex + 1 }} / {{ poems.length }}
            <span v-if="current?.date"> · {{ current.date }}</span>
          </div>

          <!-- 平仄星轨点阵（构建期预计算，0 运行时词典开销） -->
          <div v-if="current?.toneDots?.length" class="pt-2 space-y-1.5" aria-label="平仄声律点阵">
            <div class="text-[11px] text-[var(--muted)] flex items-center justify-between">
              <span>声律星点</span>
              <span class="tabular text-[10px] opacity-80">○平 ●仄 ◎多</span>
            </div>
            <div class="space-y-1">
              <div
                v-for="(row, ri) in current.toneDots.slice(0, 4)"
                :key="ri"
                class="flex flex-wrap items-center gap-1"
              >
                <span
                  v-for="(dot, ci) in row"
                  :key="ci"
                  class="tone-dot"
                  :class="`is-${dot.tone}`"
                  :title="`${dot.char}：${dotLabel(dot.tone)}`"
                ></span>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部交互条 -->
        <div class="space-y-3 pt-2 border-t border-[var(--line)]">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <a
              v-if="current?.slug"
              :href="`/posts/${encodeURIComponent(current.slug)}`"
              class="wenku-btn wenku-btn-primary min-h-[34px] px-3 py-1.5 text-xs"
            >
              品读全文
            </a>
            <a
              v-if="current?.patternId"
              :href="`/poetry?pattern=${encodeURIComponent(current.patternId)}`"
              class="wenku-btn wenku-btn-secondary min-h-[34px] px-3 py-1.5 text-xs"
            >
              和韵填词 →
            </a>
          </div>

          <div class="flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                @click="prev"
                aria-label="上一签"
                class="w-9 h-9 max-[720px]:w-11 max-[720px]:h-11 inline-flex items-center justify-center rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface-2)]/70 text-[var(--muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                ‹
              </button>
              <button
                type="button"
                @click="next"
                aria-label="换一签"
                class="w-9 h-9 max-[720px]:w-11 max-[720px]:h-11 inline-flex items-center justify-center rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface-2)]/70 text-[var(--muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                ›
              </button>
              <button
                type="button"
                @click="copyQuote"
                class="min-h-[36px] px-2.5 rounded-[var(--r-md)] text-[var(--muted)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
              >
                {{ copied ? '已复制' : '摘句' }}
              </button>
            </div>

            <button
              type="button"
              @click="hasInteracted = true; vertical = !vertical"
              class="min-h-[36px] px-2.5 rounded-[var(--r-md)] border border-[var(--line)] text-[11px] text-[var(--muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              :title="vertical ? '切换横排阅读' : '切换竖排诗笺'"
            >
              {{ vertical ? '竖排' : '横排' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 右：诗境主展区（支持竖排 / 横排） -->
      <div class="flex-1 flex items-center justify-center min-h-[280px] sm:min-h-[330px] overflow-x-auto py-2 order-1 lg:order-2">
        <Transition :name="hasInteracted ? 'poem-turn' : ''" mode="out-in">
          <div
            v-if="current"
            :key="`${current.title}-${vertical}`"
            :class="vertical ? 'wenku-vertical max-h-[460px] select-text' : 'w-full max-w-lg text-center lg:text-left space-y-5 select-text'"
          >
            <h2
              class="font-serif font-semibold text-[var(--text)] m-0"
              :class="vertical ? 'text-xl sm:text-[22px] tracking-[0.26em] pl-5 whitespace-nowrap' : 'text-2xl sm:text-[28px] tracking-[0.14em] leading-snug'"
            >
              <a
                :href="`/posts/${encodeURIComponent(current.slug)}`"
                class="no-underline text-inherit hover:text-[var(--accent)] transition-colors"
              >
                {{ current.title }}
              </a>
            </h2>

            <div :class="vertical ? 'contents' : 'space-y-2 font-poem text-lg sm:text-[21px] leading-[2.05] text-[var(--text)]/95'">
              <p
                v-for="(line, idx) in displayLines"
                :key="idx"
                class="m-0"
                :class="vertical && line.length <= 20 ? 'whitespace-nowrap' : ''"
              >
                {{ line }}
              </p>
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </section>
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
const vertical = ref(false);
const hasInteracted = ref(false);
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

function dotLabel(tone) {
  if (tone === 'ping') return '平声';
  if (tone === 'ze') return '仄声';
  if (tone === 'multi') return '多音字';
  return '未收录';
}

function pickRandomIndex() {
  const n = props.poems.length;
  if (n <= 1) return 0;
  for (let i = 0; i < 8; i += 1) {
    const r = Math.floor(Math.random() * n);
    if (r !== currentIndex.value) return r;
  }
  return (currentIndex.value + 1) % n;
}

function next() {
  if (!props.poems.length) return;
  hasInteracted.value = true;
  if (historyPos.value < history.value.length - 1) {
    historyPos.value += 1;
    currentIndex.value = history.value[historyPos.value];
  } else {
    const idx = pickRandomIndex();
    history.value.push(idx);
    historyPos.value = history.value.length - 1;
    currentIndex.value = idx;
  }
}

function prev() {
  if (!props.poems.length) return;
  hasInteracted.value = true;
  if (historyPos.value > 0) {
    historyPos.value -= 1;
    currentIndex.value = history.value[historyPos.value];
  } else {
    currentIndex.value = (currentIndex.value - 1 + props.poems.length) % props.poems.length;
    history.value.unshift(currentIndex.value);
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
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.clearTimeout(copyTimer);
});
</script>

<style scoped>
.stage-orbit {
  position: absolute;
  right: -110px;
  top: -120px;
  width: 360px;
  height: 360px;
  border-radius: 9999px;
  border: 1px dashed rgb(var(--accent-rgb) / 0.18);
  pointer-events: none;
}

.stage-orbit::after {
  content: '';
  position: absolute;
  inset: 38px;
  border-radius: 9999px;
  border: 1px solid rgb(var(--accent-2-rgb) / 0.12);
}

.tone-dot {
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  display: inline-block;
  transition: transform var(--t-fast) var(--ease);
}

.tone-dot:hover {
  transform: scale(1.3);
}

.tone-dot.is-ping {
  border: 1.5px solid var(--accent);
  background: transparent;
}

.tone-dot.is-ze {
  background: var(--text);
  opacity: 0.78;
}

.tone-dot.is-multi {
  border: 1.5px solid var(--accent-2);
  background: rgb(var(--accent-2-rgb) / 0.3);
}

.tone-dot.is-unk {
  border: 1px dashed var(--muted);
}

.poem-turn-enter-active,
.poem-turn-leave-active {
  transition: opacity 200ms var(--ease), transform 200ms var(--ease);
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
