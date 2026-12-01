<template>
  <button
    type="button"
    class="snow-toggle"
    :class="{ 'is-on': enabled, 'is-paused': paused }"
    :aria-pressed="enabled"
    :title="title"
    @click="toggle"
  >
    <svg
      class="snow-toggle__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="square"
      aria-hidden="true"
    >
      <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
      <path d="M12 6.6l2-2M12 6.6l-2-2M12 17.4l2 2M12 17.4l-2 2" />
    </svg>
    <span class="snow-toggle__label">飘雪</span>
  </button>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { REDUCED_MOTION_QUERY, prefersReducedMotion, watchMedia } from '../scripts/motion.js';
import { setSnowEnabled, snowEnabled } from '../scripts/snow-state.js';

const enabled = ref(true);
const paused = ref(false);

const title = computed(() => {
  if (paused.value) return '系统已开启「减弱动效」，飘雪暂停';
  return enabled.value ? '关闭飘雪' : '开启飘雪';
});

function toggle() {
  enabled.value = !enabled.value;
  setSnowEnabled(enabled.value);
}

onMounted(() => {
  enabled.value = snowEnabled();
  paused.value = prefersReducedMotion();
  watchMedia(REDUCED_MOTION_QUERY, (matches) => {
    paused.value = matches;
  });
});
</script>

<style scoped>
.snow-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.45rem;
  border: 1px solid transparent;
  border-radius: 0;
  background: none;
  color: var(--muted);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  transition: color var(--t-fast) var(--ease), border-color var(--t-fast) var(--ease), background-color var(--t-fast) var(--ease);
}

.snow-toggle:hover {
  color: var(--indigo);
  border-color: var(--line);
}

.snow-toggle.is-on {
  color: var(--indigo);
  border-color: var(--line);
  background-color: var(--indigo-soft);
}

.snow-toggle.is-paused {
  opacity: 0.55;
}

.snow-toggle__icon {
  width: 12px;
  height: 12px;
}

.snow-toggle:not(.is-on) .snow-toggle__icon {
  opacity: 0.5;
}

@media (prefers-reduced-motion: reduce) {
  .snow-toggle {
    transition: none;
  }
}
</style>
