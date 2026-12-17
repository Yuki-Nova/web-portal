<template>
  <div class="poetry-workbench">
    <!-- 顶部控制条 -->
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 mb-5 border-b border-[var(--line)]">
      <div class="flex-1 min-w-0">
        <PatternSelector
          :grouped="groupedPatterns"
          :current="activePattern || currentPattern"
          :selected-id="selectedId"
          @select="selectPattern"
        />
      </div>

      <div class="flex flex-wrap items-center gap-3 text-xs">
        <div class="flex items-center gap-2">
          <span class="text-[var(--muted)]">韵书：</span>
          <button
            v-for="(label, key) in RHYME_BOOK_LABELS"
            :key="key"
            type="button"
            @click="rhymeBook = key"
            class="pb-0.5 border-b-2 transition-colors cursor-pointer"
            :class="
              effectiveRhymeBook === key
                ? 'text-[var(--text)] border-[var(--accent)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--accent)]'
            "
          >
            {{ label }}
          </button>
          <button
            v-if="rhymeBook"
            type="button"
            @click="rhymeBook = ''"
            class="text-[11px] text-[var(--muted)] hover:text-[var(--accent)] underline cursor-pointer"
            title="恢复按体裁自动匹配韵书"
          >
            自动
          </button>
        </div>

        <span class="text-[var(--line-strong)]" aria-hidden="true">|</span>

        <button
          type="button"
          @click="panelOpen = !panelOpen"
          class="wenku-btn wenku-btn-secondary min-h-[32px] px-3 py-1 text-xs"
        >
          {{ panelOpen ? '专注写作' : '展开光谱' }}
        </button>
      </div>
    </div>

    <!-- 词牌载入状态与错误提示 -->
    <div
      v-if="cipaiLoading"
      class="mb-4 px-3.5 py-2.5 rounded-[var(--r-md)] text-xs bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)]"
    >
      正在装载 153 词牌格律库…
    </div>
    <div
      v-else-if="cipaiError"
      class="mb-4 px-3.5 py-2.5 rounded-[var(--r-md)] flex items-center justify-between gap-3 text-xs bg-[var(--seal-soft)] border border-[var(--seal-border)] text-[var(--seal-text)]"
    >
      <span>词牌库载入失败（{{ cipaiError }}），当前仅展示基础诗体模板。</span>
      <button type="button" class="underline cursor-pointer" @click="refreshCipai">重试</button>
    </div>

    <!-- 草稿恢复提示 -->
    <div
      v-if="draftRestored"
      class="mb-4 px-3.5 py-2 rounded-[var(--r-md)] flex items-center justify-between gap-3 text-xs bg-[var(--accent-soft)] border border-[var(--accent)]/25 text-[var(--accent)]"
    >
      <span>已自动恢复上次草稿（含词牌、变体与韵书）</span>
      <button
        type="button"
        @click="clearDraft"
        class="underline hover:text-[var(--seal-text)] transition-colors cursor-pointer"
      >
        清空草稿
      </button>
    </div>

    <!-- 主工作区 -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div :class="panelOpen ? 'lg:col-span-7' : 'lg:col-span-12'" class="space-y-3 min-w-0">
        <ErrorPanel
          :errors="errors"
          :show-empty="inputText.trim().length > 0"
          @jump="onJumpToError"
        />

        <PoetryIDE
          ref="ideRef"
          v-model="inputText"
          :pattern="activePattern"
          :match-results="matchResults"
          :stats="stats"
          :errors="errors"
          :multi-tone-list="multiToneList"
          :rhyme-book="effectiveRhymeBook"
          :rhyme-result="rhymeResult"
          :analyzing="analyzing"
          :pulse-pos="pulsePos"
          @char-click="onCharClick"
          @cursor-move="onCursorMove"
          @candidate-select="onCandidateSelect"
        />

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="copyDraft"
              :disabled="!inputText.trim()"
              class="wenku-btn wenku-btn-secondary min-h-[32px] px-3 py-1 text-xs disabled:opacity-40"
            >
              {{ copied ? '已复制' : '复制全文' }}
            </button>
            <button
              type="button"
              @click="exportOpen = true"
              :disabled="!inputText.trim()"
              class="wenku-btn wenku-btn-primary min-h-[32px] px-3 py-1 text-xs disabled:opacity-40"
            >
              导出诗笺
            </button>
            <button
              v-if="inputText.trim()"
              type="button"
              @click="clearDraft"
              class="wenku-btn wenku-btn-ghost min-h-[32px] px-2.5 py-1 text-xs"
            >
              清空
            </button>
          </div>

          <span class="text-[11px] tabular text-[var(--muted)]">
            {{ inputText.trim() ? '草稿已本地保存' : '输入法选词完成后自动校验 · 悬停或点击标红字看详解' }}
          </span>
        </div>

        <RhymeHint
          :rhyme-result="rhymeResult"
          :rhyme-book="effectiveRhymeBook"
        />
      </div>

      <!-- 右侧栏：声律光谱矩阵 / 词牌文献 -->
      <aside v-show="panelOpen" class="lg:col-span-5 lg:sticky lg:top-20">
        <div class="astro-card px-4 py-3.5">
          <div class="flex items-baseline justify-between gap-3 pb-2.5 mb-2.5 border-b border-[var(--line)]">
            <div class="flex items-baseline gap-5" role="tablist" aria-label="词牌参考视图">
              <button
                type="button"
                role="tab"
                :aria-selected="rightTab === 'pattern'"
                @click="rightTab = 'pattern'"
                class="pb-2 -mb-[11px] text-[13px] tracking-wider border-b-2 transition-colors cursor-pointer"
                :class="
                  rightTab === 'pattern'
                    ? 'text-[var(--text)] border-[var(--accent)] font-semibold'
                    : 'text-[var(--muted)] border-transparent hover:text-[var(--accent)]'
                "
              >
                声律光谱
                <span v-if="activePattern?.sentences?.length" class="ml-1 text-[11px] font-normal text-[var(--muted)] tabular">
                  {{ activePattern.sentences.length }}句
                </span>
              </button>

              <button
                type="button"
                role="tab"
                :aria-selected="rightTab === 'info'"
                @click="rightTab = 'info'"
                class="pb-2 -mb-[11px] text-[13px] tracking-wider border-b-2 transition-colors cursor-pointer"
                :class="
                  rightTab === 'info'
                    ? 'text-[var(--text)] border-[var(--accent)] font-semibold'
                    : 'text-[var(--muted)] border-transparent hover:text-[var(--accent)]'
                "
              >
                词牌文献
                <span v-if="activePattern?.examples?.length" class="ml-1 text-[11px] font-normal text-[var(--accent)] tabular">
                  例{{ activePattern.examples.length }}
                </span>
              </button>
            </div>

            <button
              type="button"
              @click="panelOpen = false"
              class="text-[11px] text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer shrink-0"
              title="收起右侧参校栏"
            >
              收起
            </button>
          </div>

          <PatternPreview
            v-show="rightTab === 'pattern'"
            embedded
            :pattern="activePattern"
            :formats="currentPattern?.formats || []"
            :format-index="formatIndex"
            :match-results="matchResults"
            :pulse-pos="pulsePos"
            :active-line="activeLine"
            @change-format="formatIndex = $event"
            @jump="onPreviewJump"
          />

          <CipaiInfoPanel
            v-show="rightTab === 'info'"
            embedded
            :pattern="activePattern"
          />

          <div
            v-if="rightTab === 'pattern' && hasCipaiInfo"
            class="mt-3 pt-2.5 border-t border-[var(--line)] flex items-center justify-between text-[11px]"
          >
            <span class="text-[var(--muted)] truncate">
              {{ activePattern?.examples?.[0]?.author ? `例词：${activePattern.examples[0].author}` : '含词牌按语' }}
            </span>
            <button
              type="button"
              @click="rightTab = 'info'"
              class="text-[var(--accent)] hover:underline cursor-pointer shrink-0"
            >
              查看按语与例词 →
            </button>
          </div>
        </div>
      </aside>
    </div>

    <!-- 专注写作模式下保留底部词谱条 -->
    <div v-if="!panelOpen" class="mt-5">
      <PatternPreview
        :pattern="activePattern"
        :formats="currentPattern?.formats || []"
        :format-index="formatIndex"
        :match-results="matchResults"
        :pulse-pos="pulsePos"
        :active-line="activeLine"
        @change-format="formatIndex = $event"
        @jump="onPreviewJump"
      />
    </div>

    <!-- 导出诗笺浮层（就地 fixed，禁 Teleport） -->
    <div
      v-if="exportOpen"
      class="fixed inset-0 z-[55] flex items-start justify-center overflow-y-auto bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="导出诗笺卡片"
      @click.self="exportOpen = false"
    >
      <div class="w-full max-w-lg my-8 p-5 rounded-[var(--r-lg)] bg-[var(--surface)] border border-[var(--line-strong)] shadow-[var(--shadow-float)]">
        <div class="flex items-baseline justify-between mb-3 pb-2 border-b border-[var(--line)]">
          <h3 class="font-serif text-sm text-[var(--text)] m-0">
            诗笺预览 · {{ activePattern?.name || '填词习作' }}
          </h3>
          <button
            type="button"
            class="text-xs text-[var(--muted)] hover:text-[var(--accent)] px-2 py-1 cursor-pointer"
            @click="exportOpen = false"
          >
            关闭
          </button>
        </div>
        <PoemCardPanel
          :title="activePattern?.name || '习作'"
          :groups="exportGroups"
          :tags="activePattern?.type ? [activePattern.type] : []"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue';
import PatternSelector from './PatternSelector.vue';
import PatternPreview from './PatternPreview.vue';
import PoetryIDE from './PoetryIDE.vue';
import RhymeHint from './RhymeHint.vue';
import ErrorPanel from './ErrorPanel.vue';
import CipaiInfoPanel from './CipaiInfoPanel.vue';
import PoemCardPanel from '../PoemCardPanel.vue';

import { RHYME_BOOK_LABELS } from '../../poetry-engine/index.js';
import { splitPoemGroups } from '../../utils/poem-card.js';
import { usePattern } from '../../poetry-engine/composables/usePattern.js';
import { useAnalysis } from '../../poetry-engine/composables/useAnalysis.js';
import { useDraft } from '../../poetry-engine/composables/useDraft.js';
import { useCipai } from '../../poetry-engine/composables/useCipai.js';

const ideRef = ref(null);
const panelOpen = ref(true);
const rightTab = ref('pattern');
const activeLine = ref(0);
const formatIndex = ref(0);
const copied = ref(false);
const exportOpen = ref(false);
const pulsePos = ref(null);
let pulseTimer = 0;

const { list: cipaiList, loading: cipaiLoading, error: cipaiError, refresh: refreshCipai } = useCipai();
const {
  selectedId,
  currentPattern,
  groupedPatterns,
  selectPattern: selectPatternById,
} = usePattern(cipaiList);

const rhymeBook = ref('');
const inputText = ref('');

const activePattern = computed(() => {
  if (!currentPattern.value) return null;
  const formats = currentPattern.value.formats;
  if (formats && formats.length > 0 && formats[formatIndex.value]) {
    return {
      ...currentPattern.value,
      ...formats[formatIndex.value],
      name: currentPattern.value.name,
      label: currentPattern.value.label,
    };
  }
  return currentPattern.value;
});

const hasCipaiInfo = computed(() => {
  const p = activePattern.value;
  return !!(p?.notes || p?.examples?.length);
});

const {
  analyzing,
  matchResults,
  stats,
  errors,
  multiToneList,
  rhymeResult,
  effectiveRhymeBook,
  setToneOverride,
} = useAnalysis(inputText, activePattern, rhymeBook);

const { load: loadDraft, clear: clearStoredDraft } = useDraft({
  text: inputText,
  patternId: selectedId,
  rhymeBook,
  formatIndex,
});

const draftRestored = ref(false);
let pendingPatternId = null;
let pendingFormatIndex = 0;

const exportGroups = computed(() => splitPoemGroups(inputText.value));

const selectPattern = (id) => {
  selectPatternById(id);
  formatIndex.value = 0;
};

const clearDraft = () => {
  inputText.value = '';
  activeLine.value = 0;
  clearStoredDraft();
  draftRestored.value = false;
};

const onCursorMove = (pos) => {
  if (pos && typeof pos.line === 'number') {
    activeLine.value = pos.line;
  }
};

function triggerPulse(line, col) {
  pulsePos.value = { line, col: col ?? 0, nonce: Date.now() };
  window.clearTimeout(pulseTimer);
  pulseTimer = window.setTimeout(() => {
    pulsePos.value = null;
  }, 1400);
}

const onPreviewJump = (line, col) => {
  const text = inputText.value;
  const currentLineCount = text === '' ? 1 : text.split('\n').length;
  const targetLine = line + 1;
  if (targetLine > currentLineCount) {
    inputText.value = text + '\n'.repeat(targetLine - currentLineCount);
  }
  nextTick(() => {
    ideRef.value?.jumpTo?.(line, col ?? 0);
    triggerPulse(line, col ?? 0);
  });
};

const onJumpToError = (line, col) => {
  const safeCol = col >= 0 ? col : 0;
  ideRef.value?.jumpTo?.(line, safeCol);
  triggerPulse(line, safeCol);
};

const onCharClick = () => {};

const onCandidateSelect = ({ line, col, char, candidate }) => {
  if (candidate?.tone) setToneOverride(line, col, char, candidate.tone);
};

async function copyDraft() {
  if (!inputText.value.trim()) return;
  try {
    await navigator.clipboard?.writeText(inputText.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 1800);
  } catch (e) {}
}

watch(cipaiList, (list) => {
  if (pendingPatternId && Array.isArray(list) && list.length > 0) {
    selectPatternById(pendingPatternId);
    formatIndex.value = pendingFormatIndex;
    pendingPatternId = null;
  }
});

onMounted(() => {
  let hasQueryOverride = false;
  try {
    const params = new URLSearchParams(window.location.search);
    const qPattern = params.get('pattern');
    const qText = params.get('text');
    if (qPattern) {
      hasQueryOverride = true;
      selectPatternById(qPattern);
      pendingPatternId = qPattern;
      pendingFormatIndex = 0;
    }
    if (qText) {
      hasQueryOverride = true;
      inputText.value = qText;
    }
  } catch (e) {}

  if (!hasQueryOverride) {
    const saved = loadDraft();
    if (saved) {
      if (saved.rhymeBook) rhymeBook.value = saved.rhymeBook;
      if (typeof saved.formatIndex === 'number') {
        formatIndex.value = saved.formatIndex;
        pendingFormatIndex = saved.formatIndex;
      }
      if (saved.patternId) {
        selectPatternById(saved.patternId);
        pendingPatternId = saved.patternId;
      }
      if (saved.text) {
        inputText.value = saved.text;
        draftRestored.value = true;
      }
    }
  }
});
</script>
