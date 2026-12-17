<template>
  <div class="astro-card p-5 sm:p-6 flex flex-col justify-between gap-4">
    <div class="flex items-start justify-between gap-3">
      <div>
        <div class="flex items-center gap-2 text-[11px] tabular text-[var(--accent)] mb-1">
          <span>METRICAL SANDBOX</span>
          <span aria-hidden="true">·</span>
          <span>153 词牌</span>
        </div>
        <h3 class="text-base font-serif font-semibold text-[var(--text)] m-0">
          一秒试格律
        </h3>
      </div>

      <div class="inline-flex rounded-[var(--r-md)] border border-[var(--line)] p-0.5 bg-[var(--surface-2)] text-[11px]">
        <button
          type="button"
          class="px-2 py-1 rounded-[var(--r-sm)] cursor-pointer transition-colors"
          :class="book === 'classic' ? 'bg-[var(--surface)] text-[var(--accent)] font-medium' : 'text-[var(--muted)]'"
          @click="book = 'classic'"
        >
          平水/词林
        </button>
        <button
          type="button"
          class="px-2 py-1 rounded-[var(--r-sm)] cursor-pointer transition-colors"
          :class="book === 'modern' ? 'bg-[var(--surface)] text-[var(--accent)] font-medium' : 'text-[var(--muted)]'"
          @click="book = 'modern'"
        >
          中华新韵
        </button>
      </div>
    </div>

    <div class="space-y-2.5">
      <input
        v-model="lineInput"
        type="text"
        placeholder="输入一句诗，立即拆解平仄（如：星环借力日风相送）…"
        aria-label="一秒试格律输入框"
        class="sandbox-input w-full px-3.5 py-2.5 rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface-2)]/70 font-poem text-base text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        @focus="ensureDict"
      />

      <!-- 逐字平仄胶囊结果 -->
      <div class="min-h-[44px] flex flex-wrap items-center gap-1.5">
        <span v-if="loading" class="text-xs text-[var(--muted)]">正在载入平仄字典…</span>
        <span v-else-if="loadError" class="text-xs text-[var(--seal-text)]">{{ loadError }}</span>
        <template v-else-if="tokens.length">
          <span
            v-for="(t, i) in tokens"
            :key="i"
            class="inline-flex flex-col items-center px-2 py-1 rounded-[var(--r-sm)] border text-xs leading-tight"
            :class="tokenClass(t.tone)"
          >
            <span class="font-poem text-sm text-[var(--text)]">{{ t.char }}</span>
            <span class="text-[10px] tabular mt-0.5">{{ t.tone }}</span>
          </span>
        </template>
        <span v-else class="text-xs text-[var(--muted)]">
          点击输入框即刻加载轻量声律表
        </span>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)] text-xs">
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="sample in samples"
          :key="sample"
          type="button"
          @click="trySample(sample)"
          class="px-2 py-0.5 rounded-[var(--r-pill)] bg-[var(--surface-2)] text-[11px] text-[var(--muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
        >
          {{ sample }}
        </button>
      </div>
      <a
        :href="workbenchUrl"
        class="text-[var(--accent)] hover:underline no-underline font-medium flex-shrink-0"
      >
        进入完整工坊 →
      </a>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';

let cachedDict = null;

const samples = ['举目天河似练', '当铸残身为剑骨', '星环借力'];
const lineInput = ref('举目天河似练');
const book = ref('classic');
const dict = ref(cachedDict);
const loading = ref(false);
const loadError = ref('');

const PUNCT_RE = /^[\s，。！？、；：“”‘’《》〈〉「」『』（）〔〕【】…—·～\-,.!?;:'"()]$/;

async function ensureDict() {
  if (dict.value || loading.value) return;
  loading.value = true;
  loadError.value = '';
  try {
    const res = await fetch('/tone-quick.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cachedDict = data;
    dict.value = data;
  } catch (err) {
    loadError.value = '字典载入失败，可直接进入工坊试写';
  } finally {
    loading.value = false;
  }
}

function trySample(sample) {
  lineInput.value = sample;
  ensureDict();
}

const tokens = computed(() => {
  const chars = [...(lineInput.value || '')].filter((ch) => !PUNCT_RE.test(ch));
  if (!chars.length || !dict.value) return [];
  const primary = book.value === 'modern' ? dict.value.modern : dict.value.classic;
  const fallback = book.value === 'modern' ? dict.value.classic : dict.value.modern;
  const custom = dict.value.custom || {};

  return chars.slice(0, 18).map((char) => {
    const raw = custom[char] ?? primary[char] ?? fallback[char];
    const tone = raw === '多' || raw === '多音' ? '多' : raw || '?';
    return { char, tone };
  });
});

const workbenchUrl = computed(() => {
  const text = (lineInput.value || '').trim();
  return text ? `/poetry?text=${encodeURIComponent(text)}` : '/poetry';
});

function tokenClass(tone) {
  if (tone === '平') return 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]';
  if (tone === '仄') return 'border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--muted)]';
  if (tone === '多') return 'border-[var(--accent-2)]/40 bg-[var(--surface-2)] text-[var(--accent-2)]';
  return 'border-dashed border-[var(--line)] text-[var(--muted)]';
}
</script>

<style scoped>
.sandbox-input::placeholder {
  color: rgb(var(--muted-rgb) / 0.65);
}
</style>
