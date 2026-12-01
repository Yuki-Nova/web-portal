<template>
  <div class="poetry-workbench">
    <!-- 顶部控制条：词牌选择 + 韵书切换 + 说明开关 -->
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 mb-5 border-b border-[var(--line)]">
      <div class="flex-1 min-w-0">
        <PatternSelector
          :grouped="groupedPatterns"
          :current="currentPattern"
          :selected-id="selectedId"
          @select="selectPattern"
        />
      </div>

      <div class="flex flex-wrap items-center gap-3 text-xs font-serif">
        <div class="flex items-center gap-2">
          <span class="text-[var(--muted)]">韵书：</span>
          <button
            v-for="(label, key) in RHYME_BOOK_LABELS"
            :key="key"
            type="button"
            @click="rhymeBook = key"
            class="pb-0.5 border-b-[1.5px] transition-colors cursor-pointer"
            :class="
              effectiveRhymeBook === key
                ? 'text-[var(--text)] border-[var(--indigo)] font-semibold'
                : 'text-[var(--muted)] border-transparent hover:text-[var(--indigo)]'
            "
          >
            {{ label }}
          </button>
          <button
            v-if="rhymeBook"
            type="button"
            @click="rhymeBook = ''"
            class="text-[11px] text-[var(--muted)] hover:text-[var(--indigo)] underline cursor-pointer"
            title="恢复按体裁自动匹配韵书"
          >
            自动
          </button>
        </div>

        <span class="text-[var(--line)]" aria-hidden="true">|</span>

        <button
          type="button"
          @click="panelOpen = !panelOpen"
          class="wenku-btn wenku-btn-secondary min-h-[32px] px-2.5 py-1 text-xs"
        >
          {{ panelOpen ? '收起词牌说明' : '词牌说明' }}
        </button>
      </div>
    </div>

    <!-- 草稿恢复提示 -->
    <div
      v-if="draftRestored"
      class="mb-4 px-3 py-2 flex items-center justify-between gap-3 text-xs font-serif bg-[var(--indigo-soft)] border-l-2 border-[var(--indigo)] text-[var(--indigo)]"
    >
      <span>已自动恢复上次草稿（含词牌与韵书）</span>
      <button
        type="button"
        @click="clearDraft"
        class="underline hover:text-[var(--seal-text)] transition-colors cursor-pointer"
      >
        清空草稿
      </button>
    </div>

    <!-- 主工作区：左稿纸与眉批 + 右词谱与说明 -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div :class="panelOpen ? 'lg:col-span-8' : 'lg:col-span-12'" class="space-y-4 min-w-0">
        <!-- 朱笔眉批：置于编辑器上方，点击跳转到对应字并触发词谱联动闪烁 -->
        <ErrorPanel
          :errors="errors"
          :show-empty="inputText.trim().length > 0"
          @jump="onJumpToError"
        />

        <!-- 填词稿纸 IDE -->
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
          @candidate-select="onCandidateSelect"
        />

        <!-- 底部操作与韵段提示 -->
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
            {{ inputText.trim() ? '草稿已本地保存' : '输入法选词完成后自动校验' }}
          </span>
        </div>

        <!-- 韵段与同韵字提示 -->
        <RhymeHint
          :rhyme-result="rhymeResult"
          :rhyme-book="effectiveRhymeBook"
        />
      </div>

      <!-- 右侧栏：传统 ○ ● ◎ 圈点词谱 + 词牌说明 -->
      <aside v-show="panelOpen" class="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
        <PatternPreview
          :pattern="activePattern"
          :formats="currentPattern?.formats || []"
          :format-index="formatIndex"
          :pulse-pos="pulsePos"
          @change-format="formatIndex = $event"
          @jump="onPreviewJump"
        />

        <CipaiInfoPanel :pattern="activePattern" />
      </aside>
    </div>

    <!-- 若收起右侧栏，仍可在编辑器下方展开词谱 -->
    <div v-if="!panelOpen" class="mt-6">
      <PatternPreview
        :pattern="activePattern"
        :formats="currentPattern?.formats || []"
        :format-index="formatIndex"
        :pulse-pos="pulsePos"
        @change-format="formatIndex = $event"
        @jump="onPreviewJump"
      />
    </div>

    <!-- 导出诗笺浮层（就地 fixed，禁 Teleport） -->
    <div
      v-if="exportOpen"
      class="fixed inset-0 z-[55] flex items-start justify-center overflow-y-auto bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="导出诗笺卡片"
      @click.self="exportOpen = false"
    >
      <div class="w-full max-w-lg my-8 p-5 bg-[var(--surface)] border border-[var(--line-strong)]">
        <div class="flex items-baseline justify-between mb-3 pb-2 border-b border-[var(--line)]">
          <h3 class="font-serif text-sm text-[var(--text)] m-0">
            诗笺预览 · {{ activePattern?.name || '填词习作' }}
          </h3>
          <button
            type="button"
            class="text-xs font-serif text-[var(--muted)] hover:text-[var(--indigo)] px-2 py-1"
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
const formatIndex = ref(0);
const copied = ref(false);
const exportOpen = ref(false);
const pulsePos = ref(null);
let pulseTimer = 0;

const { list: cipaiList } = useCipai();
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
    };
  }
  return currentPattern.value;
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
});

const draftRestored = ref(false);
let pendingPatternId = null;

const exportGroups = computed(() => splitPoemGroups(inputText.value));

const selectPattern = (id) => {
  selectPatternById(id);
  formatIndex.value = 0;
};

const clearDraft = () => {
  inputText.value = '';
  clearStoredDraft();
  draftRestored.value = false;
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

// 词牌 JSON 异步加载完成后，补还之前待恢复的 patternId
watch(cipaiList, (list) => {
  if (pendingPatternId && Array.isArray(list) && list.length > 0) {
    selectPatternById(pendingPatternId);
    pendingPatternId = null;
  }
});

onMounted(() => {
  const saved = loadDraft();
  if (saved) {
    if (saved.rhymeBook) {
      rhymeBook.value = saved.rhymeBook;
    }
    if (saved.patternId) {
      selectPatternById(saved.patternId);
      // 若词牌列表尚未加载完成，先记住待异步补选
      if (selectedId.value !== saved.patternId) {
        pendingPatternId = saved.patternId;
      }
    }
    if (saved.text) {
      inputText.value = saved.text;
      draftRestored.value = true;
    }
  }
});
</script>
