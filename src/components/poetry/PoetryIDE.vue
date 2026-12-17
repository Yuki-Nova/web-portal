<template>
  <div class="poetry-ide" :class="{ 'ide-disabled': disabled }">
    <EditorStatusBar
      :pattern="pattern"
      :stats="stats"
      :rhyme-book="rhymeBook"
      :analyzing="analyzing"
      :active-line="activeLine"
    />

    <!-- 多音字快速消歧条（同时支持候选读音与直接定平/定仄） -->
    <div v-if="multiToneList.length" class="ide-multitone-bar">
      <span class="mt-label">多音酌定：</span>
      <div class="mt-chips">
        <div v-for="m in multiToneList.slice(0, 6)" :key="`${m.line}-${m.col}`" class="mt-group">
          <span class="mt-char" @click="jumpTo(m.line, m.col)" :title="`跳至第 ${m.line + 1} 句「${m.char}」`">
            {{ m.char }}<sup class="tabular">{{ m.line + 1 }}</sup>
          </span>
          <template v-if="m.candidates?.length">
            <button
              v-for="(c, ci) in m.candidates"
              :key="ci"
              type="button"
              class="mt-btn"
              :class="{ 'is-suggested': m.suggested?.tone === c.tone, 'is-chosen': m.chosenTone === c.tone }"
              :title="`${c.reading}（${c.tone}）${c.meaning || ''}`"
              @click="onCandidateSelect({ line: m.line, col: m.col, char: m.char, candidate: c })"
            >
              {{ c.reading }}·{{ c.tone }}
            </button>
          </template>
          <template v-else>
            <button
              type="button"
              class="mt-btn"
              :class="{ 'is-chosen': m.chosenTone === '平' }"
              @click="onCandidateSelect({ line: m.line, col: m.col, char: m.char, candidate: { tone: '平' } })"
            >
              平
            </button>
            <button
              type="button"
              class="mt-btn"
              :class="{ 'is-chosen': m.chosenTone === '仄' }"
              @click="onCandidateSelect({ line: m.line, col: m.col, char: m.char, candidate: { tone: '仄' } })"
            >
              仄
            </button>
          </template>
        </div>
      </div>
    </div>

    <div class="ide-editor-area">
      <EditorGutter
        :lines="displayLines"
        :errors="errors"
        :active-line="activeLine"
        :pattern="pattern"
        :scroll-top="scrollPos.scrollTop"
        @select-line="jumpTo($event, 0)"
      />

      <div class="ide-code-area" ref="codeAreaRef">
        <EditorHighlightLayer
          ref="highlightRef"
          :lines="displayLines"
          :match-results="matchResults"
          :rhyme-errors="rhymeErrorList"
          :active-line="activeLine"
          :active-col="activeCol"
          :pulse-pos="pulsePos"
          :scroll-top="scrollPos.scrollTop"
          :scroll-left="scrollPos.scrollLeft"
        />

        <EditorTextarea
          ref="textareaRef"
          :model-value="modelValue"
          :placeholder="placeholderText"
          :disabled="disabled"
          @update:model-value="onInput"
          @cursor-move="onCursorMove"
          @scroll-sync="onScrollSync"
          @pointer-hover="onPointerHover"
          @pointer-leave="clearTooltipDelayed"
          @pointer-click="onPointerClick"
        />
      </div>
    </div>

    <div
      @mouseenter="cancelTooltipClose"
      @mouseleave="clearTooltipDelayed"
    >
      <EditorTooltip
        :error="hoveredError"
        :position="tooltipPos"
        :multi-tone-candidates="hoveredCandidates?.candidates || null"
        :suggested-tone="hoveredCandidates?.suggested?.tone || null"
        @select="onCandidateSelect"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import EditorGutter from './EditorGutter.vue';
import EditorHighlightLayer from './EditorHighlightLayer.vue';
import EditorTextarea from './EditorTextarea.vue';
import EditorTooltip from './EditorTooltip.vue';
import EditorStatusBar from './EditorStatusBar.vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  pattern: { type: Object, default: null },
  matchResults: { type: Array, default: () => [] },
  stats: { type: Object, default: null },
  errors: { type: Array, default: () => [] },
  multiToneList: { type: Array, default: () => [] },
  rhymeBook: { type: String, default: 'xinyun' },
  analyzing: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  rhymeResult: { type: Object, default: null },
  pulsePos: { type: Object, default: null },
});

const emit = defineEmits(['update:modelValue', 'char-click', 'cursor-move', 'candidate-select']);

const textareaRef = ref(null);
const highlightRef = ref(null);
const codeAreaRef = ref(null);
const activeLine = ref(0);
const activeCol = ref(0);
const scrollPos = ref({ scrollTop: 0, scrollLeft: 0 });
const hoveredError = ref(null);
const tooltipPos = ref({ x: 0, y: 0 });
const hoveredCandidates = ref(null);
let closeTimer = 0;

const displayLines = computed(() => {
  const text = props.modelValue || '';
  return text === '' ? [''] : text.split('\n');
});

const rhymeErrorList = computed(() => {
  const errs = props.rhymeResult?.errors || [];
  if (!errs.length) return [];
  return errs.map((e) => {
    const lineRes = props.matchResults?.[e.line] || [];
    let col = -1;
    for (let j = lineRes.length - 1; j >= 0; j--) {
      const item = lineRes[j];
      if (item && item.tone !== 'skip' && item.tone !== 'punct') {
        if (item.isRhyme || item.char === e.char) {
          col = j;
        }
        break;
      }
    }
    return { line: e.line, col, char: e.char };
  });
});

const placeholderText = computed(() => {
  if (!props.pattern) return '请先选择格律模板…';
  return `请输入${props.pattern.name || '诗词'}内容，每句一行…`;
});

function onInput(val) {
  emit('update:modelValue', val);
}

function onCursorMove(pos) {
  activeLine.value = pos.line;
  activeCol.value = pos.col;
  emit('cursor-move', pos);
}

function onScrollSync(pos) {
  scrollPos.value = pos;
}

function inspectAt(clientX, clientY) {
  const hit = highlightRef.value?.hitTest?.(clientX, clientY);
  if (!hit) {
    clearTooltipDelayed();
    return;
  }
  const r = hit.result;
  const isRhymeBad = r.isRhyme && rhymeErrorList.value.some((e) => e.line === hit.line && e.col === hit.col);
  if (
    isRhymeBad ||
    r.status === 'tone-error' ||
    r.status === 'rhyme-warn' ||
    r.status === 'multi-tone' ||
    r.status === 'unknown'
  ) {
    cancelTooltipClose();
    hoveredError.value = {
      line: hit.line,
      col: hit.col,
      char: hit.char,
      status: isRhymeBad ? 'rhyme-warn' : r.status,
      expected: r.expected,
      actual: r.actual,
      isRhyme: r.isRhyme,
      rhymeGroup: r.rhymeGroup,
    };
    tooltipPos.value = { x: hit.rect.right, y: hit.rect.top };
    const found = props.multiToneList?.find((m) => m.line === hit.line && m.col === hit.col);
    hoveredCandidates.value = found || null;
  } else {
    clearTooltipDelayed();
  }
}

function onPointerHover({ clientX, clientY }) {
  inspectAt(clientX, clientY);
}

function onPointerClick({ clientX, clientY }) {
  inspectAt(clientX, clientY);
}

function cancelTooltipClose() {
  window.clearTimeout(closeTimer);
}

function clearTooltipDelayed() {
  window.clearTimeout(closeTimer);
  closeTimer = window.setTimeout(() => {
    hoveredError.value = null;
    hoveredCandidates.value = null;
  }, 160);
}

function onCandidateSelect(payload) {
  hoveredError.value = null;
  hoveredCandidates.value = null;
  emit('candidate-select', payload);
}

function jumpTo(line, col) {
  if (textareaRef.value) textareaRef.value.jumpTo(line, col);
}

defineExpose({ jumpTo });
</script>

<style scoped>
.poetry-ide {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-card);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.ide-disabled {
  opacity: 0.6;
  pointer-events: none;
}

.ide-multitone-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 14px;
  background: var(--accent-soft);
  border-bottom: 1px solid var(--line);
  font-size: 12px;
}

.mt-label {
  color: var(--accent);
  font-weight: 500;
  flex-shrink: 0;
}

.mt-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.mt-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.mt-char {
  font-family: var(--font-poem);
  font-weight: 600;
  color: var(--accent);
  cursor: pointer;
  margin-right: 2px;
}

.mt-char sup {
  font-size: 9px;
  margin-left: 1px;
  opacity: 0.75;
}

.mt-btn {
  padding: 2px 7px;
  border-radius: var(--r-sm);
  border: 1px solid var(--line-strong);
  background: var(--surface);
  color: var(--text);
  font-family: var(--font-ui);
  font-size: 11px;
  cursor: pointer;
  transition: border-color var(--t-fast) ease, color var(--t-fast) ease, background-color var(--t-fast) ease;
}

.mt-btn:hover,
.mt-btn.is-suggested {
  border-color: var(--accent);
  color: var(--accent);
}

.mt-btn.is-chosen {
  background: var(--accent);
  border-color: var(--accent);
  color: #061217;
  font-weight: 600;
}

:root[data-theme="light"] .mt-btn.is-chosen {
  color: #ffffff;
}

.ide-editor-area {
  display: flex;
  position: relative;
  min-height: clamp(380px, 54vh, 520px);
  font-family: var(--font-poem);
  font-size: 20px;
  line-height: 2.2;
}

.ide-code-area {
  flex: 1;
  position: relative;
  overflow: hidden;
  background-image: linear-gradient(
    to bottom,
    transparent 43px,
    var(--rail-soft) 43px,
    var(--rail-soft) 44px
  );
  background-size: 100% 44px;
  background-position: 0 12px;
}

@media (max-width: 640px) {
  .ide-editor-area {
    font-size: 16px;
    line-height: 1.9;
    min-height: 240px;
  }
  .ide-code-area {
    background-image: linear-gradient(
      to bottom,
      transparent 29.4px,
      var(--rail-soft) 29.4px,
      var(--rail-soft) 30.4px
    );
    background-size: 100% 30.4px;
    background-position: 0 10px;
  }
}
</style>
