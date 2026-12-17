/**
 * useAnalysis.js — 分析流程封装（支持多韵书与多音字读音覆盖标记）
 */

import { ref, computed, watch } from 'vue'
import { analyzeText } from '../core/toneAnalyzer'
import { checkRhyme, extractRhymeChars, defaultRhymeBook, RHYME_BOOKS, RHYME_BOOK_LABELS } from '../core/rhymeChecker'
import { matchPattern, collectErrors } from '../core/patternMatcher'
import { findAllMultiTone } from '../core/charClassifier'

export function useAnalysis(text, pattern, rhymeBookOverride) {
  const analyzing = ref(false)
  const lineResults = ref([])
  const matchResults = ref([])
  const rhymeResult = ref({
    valid: true, group: null, rhymeBook: 'xinyun', rhymeBookLabel: '',
    allSame: true, errors: [], neighborWarning: null
  })
  const errors = ref([])
  const multiToneList = ref([])
  const toneOverrides = ref({})

  const effectiveRhymeBook = computed(() => {
    if (rhymeBookOverride?.value) return rhymeBookOverride.value
    return defaultRhymeBook(pattern.value?.type)
  })

  const stats = computed(() => {
    let totalChars = 0, okCount = 0, errorCount = 0, multiCount = 0
    matchResults.value.forEach(line => {
      line.forEach(item => {
        if (item.status === 'skip') return
        totalChars++
        if (item.status === 'ok' || item.status === 'ok-rhyme') okCount++
        else if (item.status === 'tone-error') errorCount++
        else if (item.status === 'multi-tone') multiCount++
      })
    })
    return {
      totalChars,
      okCount,
      errorCount,
      multiCount,
      accuracy: totalChars > 0 ? Math.round((okCount / totalChars) * 100) : 100
    }
  })

  const allCorrect = computed(() => stats.value.errorCount === 0 && rhymeResult.value.valid)

  function applyToneOverrides(lines) {
    const overrides = toneOverrides.value
    if (!Object.keys(overrides).length) return lines
    return lines.map((line, li) =>
      line.map((item, ci) => {
        const ov = overrides[`${li}:${ci}`]
        if (ov && ov.char === item.char) {
          return { ...item, tone: ov.tone, isMulti: false }
        }
        return item
      })
    )
  }

  function runAnalysis() {
    const rawText = typeof text.value === 'string' ? text.value : ''
    if (!rawText.trim()) {
      lineResults.value = []
      matchResults.value = []
      rhymeResult.value = { valid: true, group: null, rhymeBook: effectiveRhymeBook.value, rhymeBookLabel: '', allSame: true, errors: [], neighborWarning: null }
      errors.value = []
      multiToneList.value = []
      return
    }

    analyzing.value = true
    try {
      const lines = analyzeText(rawText, effectiveRhymeBook.value)
      lineResults.value = lines

      const template = pattern.value?.sentences || []
      const rb = effectiveRhymeBook.value
      const matched = matchPattern(applyToneOverrides(lines), template, rb)
      matchResults.value = matched

      // 若同行存在分句，按 sentenceIndex 提取对应句末韵脚；否则沿用 extractRhymeChars
      const multiRhymeChars = []
      let hasMatchedRhyme = false
      matched.forEach((row, li) => {
        row.forEach((cell) => {
          if (cell.isRhyme) {
            hasMatchedRhyme = true
            const sMeta = template[cell.sentenceIndex] || {}
            multiRhymeChars.push({
              char: cell.char,
              line: li,
              sentence: cell.sentenceIndex ?? li,
              rhymeType: sMeta.rhymeType || '平韵'
            })
          }
        })
      })
      const rhymeChars = hasMatchedRhyme ? multiRhymeChars : extractRhymeChars(lines, template)
      const rhyme = checkRhyme(rhymeChars, rb)

      rhymeResult.value = rhyme
      errors.value = collectErrors(matched, rhyme)
      multiToneList.value = findAllMultiTone(lines).map(item => {
        const ov = toneOverrides.value[`${item.line}:${item.col}`]
        return {
          ...item,
          chosenTone: ov && ov.char === item.char ? ov.tone : null
        }
      })
    } catch (err) {
      console.error('[useAnalysis] 分析出错:', err)
    } finally {
      analyzing.value = false
    }
  }

  watch(
    [text, pattern, effectiveRhymeBook],
    () => runAnalysis(),
    { immediate: true }
  )

  function setToneOverride(line, col, char, tone) {
    const key = `${line}:${col}`
    const prev = toneOverrides.value[key]
    if (prev && prev.char === char && prev.tone === tone) {
      const copy = { ...toneOverrides.value }
      delete copy[key]
      toneOverrides.value = copy
    } else {
      toneOverrides.value = {
        ...toneOverrides.value,
        [key]: { char, tone }
      }
    }
    runAnalysis()
  }

  return {
    analyzing, lineResults, matchResults, rhymeResult,
    errors, multiToneList, stats, allCorrect,
    runAnalysis, effectiveRhymeBook, setToneOverride,
    RHYME_BOOKS, RHYME_BOOK_LABELS
  }
}
