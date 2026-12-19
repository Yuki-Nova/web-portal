<template>
  <div class="poetry-ide" :class="{ 'ide-disabled': disabled }">
    <EditorStatusBar
      :pattern="pattern"
      :stats="stats"
      :rhyme-book="rhymeBook"
      :analyzing="analyzing"
      :active-line="activeLine"
    />

    <!-- 多音字快速消歧条（当稿中存在多音字时显示，点击即可选读音，兼顾触屏与键盘） -->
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
              :class="{ 'is-suggested': m.suggested?.tone === c.tone }"
              :title="`${c.reading}（${c.tone}）${c.meaning || ''}`"
              @click="onCandidateSelect({ line: m.line, col: m.col, char: m.char, candidate: c })"
            >
              {{ c.reading }}·{{ c.tone }}
            </button>
          </template>
          <span v-else class="mt-fallback">请根据上下文判断</span>
        </div>
      </div>
    </div>

    <div class="ide-editor-area">
      <EditorGutter
        :lines="displayLines"
        :errors="errors"
        :active-line="activeLine"
        :pattern="pattern"
        @select-line="jumpTo($event, 0)"
      />

      <div class="ide-code-area" ref="codeAreaRef">
        <EditorHighlightLayer
          :lines="displayLines"
          :match-results="matchResults"
          :rhyme-errors="rhymeErrorList"
          :active-line="activeLine"
          :active-col="activeCol"
          :pulse-pos="pulsePos"
          @char-hover="onCharHover"
        />

        <EditorTextarea
          ref="textareaRef"
          :model-value="modelValue"
          :placeholder="placeholderText"
          :disabled="disabled"
          @update:model-value="onInput"
          @cursor-move="onCursorMove"
        />
      </div>
    </div>

    <EditorTooltip
      :error="hoveredError"
      :position="tooltipPos"
      :multi-tone-candidates="hoveredCandidates?.candidates || null"
      :suggested-tone="hoveredCandidates?.suggested?.tone || null"
      @select="onCandidateSelect"
    />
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
const codeAreaRef = ref(null);
const activeLine = ref(0);
const activeCol = ref(0);
const hoveredError = ref(null);
const tooltipPos = ref({ x: 0, y: 0 });
const hoveredCandidates = ref(null);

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

function onCharHover(payload) {
  if (payload.error) {
    hoveredError.value = payload.error;
    tooltipPos.value = { x: payload.x, y: payload.y };
    if (payload.char && props.multiToneList) {
      const found = props.multiToneList.find((m) => m.line === payload.line && m.col === payload.col);
      hoveredCandidates.value = found || null;
    } else {
      hoveredCandidates.value = null;
    }
  } else {
    hoveredError.value = null;
    hoveredCandidates.value = null;
  }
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
  border-top: 1px solid var(--line-strong);
  border-bottom: 1px solid var(--line-strong);
  border-left: 1px solid var(--line);
  border-right: 1px solid var(--line);
  box-shadow: var(--paper-edge);
  height: 100%;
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
  padding: 6px 12px;
  background: var(--indigo-soft);
  border-bottom: 1px solid var(--line);
  font-size: 12px;
}

.mt-label {
  color: var(--indigo);
  font-family: var(--font-display);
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
  color: var(--indigo);
  cursor: pointer;
  margin-right: 2px;
}

.mt-char sup {
  font-size: 9px;
  margin-left: 1px;
  opacity: 0.75;
}

.mt-btn {
  padding: 1px 6px;
  border: 1px solid var(--line-strong);
  background: var(--surface);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 11px;
  cursor: pointer;
  transition: border-color var(--t-fast) ease, color var(--t-fast) ease;
}

.mt-btn:hover,
.mt-btn.is-suggested {
  border-color: var(--indigo);
  color: var(--indigo);
}

.mt-fallback {
  font-size: 11px;
  color: var(--muted);
}

.ide-editor-area {
  display: flex;
  position: relative;
  flex: 1;
  min-height: clamp(320px, 46vh, 520px);
  overflow-y: auto;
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
  background-position: 0 10px;
}

@media (max-width: 640px) {
  .ide-editor-area {
    font-size: 16px;
    line-height: 1.875;
    min-height: 220px;
  }
  .ide-code-area {
    background-image: linear-gradient(
      to bottom,
      transparent 29px,
      var(--rail-soft) 29px,
      var(--rail-soft) 30px
    );
    background-size: 100% 30px;
    background-position: 0 8px;
  }
}
</style>
