<template>
  <button
    type="button"
    @click="toggleTheme"
    class="inline-flex items-center justify-center w-9 h-9 max-[720px]:w-11 max-[720px]:h-11 text-[var(--muted)] hover:text-[var(--indigo)] transition-colors"
    :title="isDark ? '切换至昼·雪竹纸' : '切换至夜·松烟墨'"
    :aria-label="isDark ? '切换至昼间雪竹纸主题' : '切换至夜间松烟墨主题'"
  >
    <svg
      v-if="isDark"
      class="w-[18px] h-[18px]"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="1.5"
      aria-hidden="true"
    >
      <path
        stroke-linecap="square"
        d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
      />
    </svg>
    <svg
      v-else
      class="w-[18px] h-[18px]"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="1.5"
      aria-hidden="true"
    >
      <path
        stroke-linecap="square"
        d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
      />
    </svg>
  </button>
</template>

<script setup>
import { ref, onMounted } from 'vue';

const isDark = ref(false);

const updateTheme = (dark) => {
  isDark.value = dark;
  if (dark) {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('shiro-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('shiro-theme', 'light');
  }
};

const toggleTheme = () => {
  updateTheme(!isDark.value);
};

onMounted(() => {
  try {
    const stored = localStorage.getItem('shiro-theme');
    isDark.value = stored
      ? stored === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch (e) {
    isDark.value = document.documentElement.getAttribute('data-theme') === 'dark';
  }
});
</script>
