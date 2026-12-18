<template>
  <div>
    <button
      type="button"
      class="wenku-btn wenku-btn-secondary min-h-[34px] px-3 py-1 text-xs"
      @click="openDrawer"
    >
      韵书速查
    </button>

    <!-- 抽屉就地 fixed 定位；全项目禁止 <Teleport> -->
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[50] bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="韵书速查抽屉"
      @click.self="closeDrawer"
    >
      <aside class="absolute right-0 top-0 h-full w-full max-w-sm bg-[var(--surface)] border-l border-[var(--line-strong)] overflow-y-auto px-5 pt-5 pb-10 sm:pb-5" style="padding-bottom: max(2.5rem, calc(1.25rem + env(safe-area-inset-bottom, 0px)));">
        <header class="flex items-center justify-between pb-3 mb-4 border-b border-[var(--line)]">
          <h2 class="font-serif text-sm font-semibold text-[var(--text)] tracking-wider m-0">韵书速查</h2>
          <button
            type="button"
            class="min-h-[36px] text-xs font-serif text-[var(--muted)] hover:text-[var(--indigo)] transition-colors px-2 py-1"
            @click="closeDrawer"
          >
            关闭<span class="hidden sm:inline"> · Esc</span>
          </button>
        </header>

        <div class="flex flex-wrap gap-4 mb-5 border-b border-[var(--line)] pb-2">
          <button
            v-for="b in bookOptions"
            :key="b.key"
            type="button"
            class="pb-1 text-xs font-serif border-b-[1.5px] transition-colors cursor-pointer"
            :class="
              book === b.key
                ? 'border-[var(--indigo)] text-[var(--text)] font-semibold'
                : 'border-transparent text-[var(--muted)] hover:text-[var(--indigo)]'
            "
            @click="book = b.key"
          >
            {{ b.label }}
          </button>
        </div>

        <label class="block mb-5">
          <span class="block text-xs font-serif text-[var(--muted)] mb-1.5">输入一个汉字，反查韵部与同韵字</span>
          <input
            ref="inputRef"
            v-model="rawChar"
            type="text"
            class="w-full px-3 py-2 border border-[var(--line)] bg-[var(--surface-2)] text-base sm:text-sm font-poem text-[var(--text)] focus:outline-none focus:border-[var(--indigo)]"
            placeholder="例如：东"
            @keydown.esc="closeDrawer"
          />
        </label>

        <p v-if="!lookupChar" class="text-xs font-serif text-[var(--muted)] leading-relaxed">
          支持《中华新韵》《平水韵》《词林正韵》三套韵书；多音字跨部时会列出全部韵部。
        </p>

        <template v-else>
          <p v-if="matchedGroups.length === 0" class="text-xs font-serif text-[var(--muted)]">
            「{{ lookupChar }}」未被《{{ currentLabel }}》收录。
          </p>

          <div v-else class="space-y-5">
            <section v-for="group in matchedGroups" :key="group.name">
              <div class="flex items-baseline justify-between mb-1.5">
                <h3 class="font-serif text-xs font-semibold text-[var(--seal-text)] m-0">{{ group.name }}</h3>
                <span class="tabular text-[11px] text-[var(--muted)]">{{ group.chars.length }} 字</span>
              </div>
              <p class="text-sm font-poem text-[var(--text)] leading-loose tracking-wide break-all m-0">
                {{ visibleChars(group).join(' ') }}<span v-if="!isExpanded(group.name) && group.chars.length > PREVIEW_COUNT" class="text-[var(--muted)]"> …</span>
              </p>
              <button
                v-if="group.chars.length > PREVIEW_COUNT"
                type="button"
                class="mt-1.5 text-xs font-serif text-[var(--indigo)] hover:underline cursor-pointer"
                @click="toggleExpand(group.name)"
              >
                {{ isExpanded(group.name) ? '收起' : `展开全部 ${group.chars.length} 字` }}
              </button>
            </section>
          </div>

          <section class="mt-6 pt-4 border-t border-[var(--line)]">
            <h3 class="font-serif text-xs text-[var(--muted)] mb-2 m-0">在其他韵书中</h3>
            <ul class="list-none m-0 p-0 space-y-1.5">
              <li v-for="b in bookOptions" :key="b.key" class="flex items-baseline justify-between gap-2">
                <span class="text-xs font-serif text-[var(--muted)] shrink-0">{{ b.label }}</span>
                <span class="text-xs font-serif text-[var(--text)] text-right">
                  {{ crossBook[b.key].length ? crossBook[b.key].join('、') : '未收录' }}
                </span>
              </li>
            </ul>
            <p class="mt-3 text-[11px] font-serif text-[var(--muted)] leading-relaxed m-0">
              韵部名本身含声调信息（如「入声一屋」）；平水韵同编号韵部需按平上去入名称区分。
            </p>
          </section>
        </template>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { RHYME_BOOKS, RHYME_BOOK_LABELS, getRhymeGroups } from '../../poetry-engine/index.js';

const bookOptions = Object.keys(RHYME_BOOKS).map((key) => ({
  key,
  label: RHYME_BOOK_LABELS[key] || key,
}));

const PREVIEW_COUNT = 60;

const isOpen = ref(false);
const book = ref('xinyun');
const rawChar = ref('');
const expanded = ref(new Set());
const inputRef = ref(null);
let lastFocused = null;

const lookupChar = computed(() => (rawChar.value || '').trim().slice(0, 1));
const currentLabel = computed(() => RHYME_BOOK_LABELS[book.value] || book.value);

const matchedGroups = computed(() => {
  const char = lookupChar.value;
  if (!char) return [];
  const data = RHYME_BOOKS[book.value];
  if (!data) return [];
  return data.groups.filter((group) => group.chars.includes(char));
});

const crossBook = computed(() => {
  const char = lookupChar.value;
  const result = {};
  bookOptions.forEach((b) => {
    result[b.key] = char ? getRhymeGroups(char, b.key) : [];
  });
  return result;
});

function openDrawer() {
  lastFocused = document.activeElement;
  isOpen.value = true;
  nextTick(() => {
    inputRef.value?.focus();
  });
}

function closeDrawer() {
  isOpen.value = false;
  if (lastFocused && typeof lastFocused.focus === 'function') {
    lastFocused.focus();
    lastFocused = null;
  }
}

function isExpanded(name) {
  return expanded.value.has(name);
}

function toggleExpand(name) {
  const next = new Set(expanded.value);
  if (next.has(name)) next.delete(name);
  else next.add(name);
  expanded.value = next;
}

function visibleChars(group) {
  if (isExpanded(group.name) || group.chars.length <= PREVIEW_COUNT) return group.chars;
  return group.chars.slice(0, PREVIEW_COUNT);
}

function onKeydown(e) {
  if (e.key === 'Escape' && isOpen.value) closeDrawer();
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>
