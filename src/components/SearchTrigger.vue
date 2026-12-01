<template>
  <button
    type="button"
    @click="openSearch"
    class="inline-flex items-center gap-1.5 min-h-[36px] max-[720px]:min-h-[44px] px-2.5 text-xs font-serif text-[var(--muted)] hover:text-[var(--indigo)] hover:border-[var(--indigo)] transition-colors border border-[var(--line)] bg-transparent"
    title="全文搜索 (⌘K / Ctrl+K)"
    aria-label="打开全文搜索"
  >
    <svg class="w-[15px] h-[15px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <path stroke-linecap="square" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
    <span class="hidden sm:inline">检字</span>
    <kbd class="hidden sm:inline tabular text-[10px] text-[var(--muted)]">⌘K</kbd>
  </button>
</template>

<script setup>
const openSearch = () => {
  window.dispatchEvent(new CustomEvent('shiro:open-search'));
};
</script>
