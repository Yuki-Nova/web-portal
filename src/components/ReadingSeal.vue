<template>
  <!-- 顶部极细阅读进度丝线（复用下方滚动测量，无额外监听） -->
  <div
    class="reading-progress-rail"
    :class="{ 'is-active': progress > 0.005 }"
    aria-hidden="true"
  >
    <div
      class="reading-progress-fill"
      :style="{ '--seal-progress': progress }"
    ></div>
  </div>

  <button
    type="button"
    class="reading-seal"
    :class="{ 'is-visible': visible, 'is-stamping': stamping }"
    :style="{ '--seal-progress': progress }"
    :data-progress="percent"
    :aria-label="`阅读进度 ${percent}%，点击回到顶部`"
    title="回顶"
    @click="backToTop"
  >
    <span class="reading-seal__ink" aria-hidden="true"></span>
    <span class="reading-seal__glyph" aria-hidden="true">顶</span>
  </button>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const progress = ref(0);
const visible = ref(false);
const stamping = ref(false);

const percent = computed(() => Math.round(progress.value * 100));

let frameId = 0;
let stampTimer = 0;

function measure() {
  frameId = 0;
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  progress.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  visible.value = window.scrollY > 120;
}

function onScroll() {
  if (frameId) return;
  frameId = window.requestAnimationFrame(measure);
}

function backToTop() {
  let reduceMotion = false;
  try {
    reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    reduceMotion = false;
  }
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });

  stamping.value = true;
  window.clearTimeout(stampTimer);
  stampTimer = window.setTimeout(() => {
    stamping.value = false;
  }, 300);
}

onMounted(() => {
  measure();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('resize', onScroll);
  if (frameId) window.cancelAnimationFrame(frameId);
  window.clearTimeout(stampTimer);
});
</script>

<style scoped>
.reading-progress-rail {
  position: fixed;
  top: 56px;
  left: 0;
  right: 0;
  height: 1.5px;
  z-index: 25;
  pointer-events: none;
  opacity: 0;
  transition: opacity var(--t-fast) var(--ease);
}

.reading-progress-rail.is-active {
  opacity: 1;
}

.reading-progress-fill {
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, var(--indigo), var(--seal));
  transform: scaleX(var(--seal-progress, 0));
  transform-origin: left center;
}

.reading-seal {
  position: fixed;
  right: 1.25rem;
  bottom: calc(1.25rem + env(safe-area-inset-bottom, 0px));
  z-index: 30;
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--seal-border);
  border-radius: 0;
  background-color: var(--surface);
  cursor: pointer;
  opacity: 0;
  transform: scale(1.08);
  pointer-events: none;
  transition: opacity var(--t-base) var(--ease), transform var(--t-base) var(--ease), border-color var(--t-fast) var(--ease);
}

@media (min-width: 640px) {
  .reading-seal {
    right: 1.75rem;
    bottom: 2rem;
  }
}

.reading-seal.is-visible {
  opacity: 1;
  transform: scale(1);
  pointer-events: auto;
}

.reading-seal:hover {
  border-color: var(--seal);
}

.reading-seal__ink {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: calc(var(--seal-progress, 0) * 100%);
  background-color: var(--seal-soft);
  border-top: 1px solid var(--seal-border);
  transition: height 0.12s linear;
}

.reading-seal__glyph {
  position: relative;
  font-family: var(--font-display);
  font-size: 18px;
  line-height: 1;
  font-weight: 600;
  color: var(--seal-text);
  user-select: none;
}

.reading-seal.is-stamping {
  animation: reading-seal-press 0.28s var(--ease);
}

@keyframes reading-seal-press {
  0% { transform: scale(1); }
  40% { transform: scale(0.91) translateY(1px); }
  100% { transform: scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  .reading-progress-rail {
    transition: none;
  }
  .reading-seal,
  .reading-seal.is-visible {
    transform: none;
    transition: opacity 0.15s linear;
  }
  .reading-seal__ink {
    transition: none;
  }
  .reading-seal.is-stamping {
    animation: none;
  }
}
</style>
