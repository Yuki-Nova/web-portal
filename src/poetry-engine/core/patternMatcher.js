/**
 * patternMatcher.js — 格律匹配引擎
 *
 * 将 toneAnalyzer 的逐字分析结果与格律模板逐位比对，
 * 标出每个字的匹配状态。
 *
 * 状态值：
 *   "ok"         — 平仄正确
 *   "tone-error" — 平仄错误（出律）
 *   "multi-tone" — 多音字（待人工判断）
 *   "unknown"    — 字典未收录
 *   "skip"       — 空格/标点，不参与比对
 */

import { getRhymeGroup } from './rhymeChecker'

/**
 * 单字匹配：判断实际声调是否满足格律要求
 *
 * @param {string} actual - 实际声调 "平"|"仄"|"多音"|"?"|"skip"|"punct"
 * @param {string} expected - 格律要求 "平"|"仄"|"可平可仄"|"韵脚"
 * @param {string|null} rhymeType - 韵脚类型 "平韵"|"仄韵"|"可平可仄"（仅 expected 为 "韵脚" 时使用）
 * @returns {string} 匹配状态
 */
function matchChar(actual, expected, rhymeType) {
  // 空格/标点不参与比对
  if (actual === 'skip' || actual === 'punct') return 'skip'

  // 字典未收录
  if (actual === '?') return 'unknown'

  // 多音字（兼容 "多音" 和 "多" 两种标注）
  if (actual === '多音' || actual === '多') return 'multi-tone'

  // 可平可仄：无论如何都算对
  if (expected === '可平可仄') return 'ok'

  // 韵脚：具体声调要求由 rhymeType 决定（平韵→平，仄韵→仄）
  if (expected === '韵脚') {
    const required = rhymeType === '仄韵' ? '仄'
      : rhymeType === '可平可仄' ? '可平可仄'
      : '平'
    if (required === '可平可仄') return 'ok'
    return actual === required ? 'ok-rhyme' : 'rhyme-warn'
  }

  // 精确匹配
  return actual === expected ? 'ok' : 'tone-error'
}

/**
 * 将整首诗的分析结果与格律模板逐字比对
 *
 * @param {{char: string, tone: string, isMulti: boolean}[][]} lineResults - analyzeText 输出
 * @param {{pattern: string[], isRhyme: boolean, rhymeType: string|null}[]} template - 格律模板 sentences 数组
 * @param {string} [rhymeBook] - 韵书标识（用于回填韵脚字的韵部）
 * @returns {{
 *   char: string,
 *   expected: string,
 *   actual: string,
 *   isRhyme: boolean,
 *   rhymeGroup: string|null,
 *   status: string
 * }[][]}
 */
export function matchPattern(lineResults, template, rhymeBook) {
  if (!lineResults || !template) return []

  return lineResults.map((line, li) => {
    const sentenceMeta = template[li] || null
    if (!sentenceMeta) {
      // 超出模板的行：全部标为未知
      return line.map(item => ({
        char: item.char,
        expected: '?',
        actual: item.tone,
        isRhyme: false,
        rhymeGroup: null,
        status: 'unknown'
      }))
    }

    const { pattern, isRhyme, rhymeType } = sentenceMeta

    // 对每个字进行匹配
    return line.map((item, ci) => {
      const expected = pattern[ci] || '?'
      const status = matchChar(item.tone, expected, rhymeType)
      // 韵脚：该字是本行最后一个非标点/非空白字符（跳过行尾句读）
      let isRhymeFoot = false
      if (isRhyme) {
        let later = false
        for (let j = ci + 1; j < line.length; j++) {
          if (line[j].tone !== 'skip' && line[j].tone !== 'punct') { later = true; break }
        }
        isRhymeFoot = !later && item.tone !== 'skip' && item.tone !== 'punct'
      }

      return {
        char: item.char,
        expected,
        actual: item.tone,
        isRhyme: isRhymeFoot,
        rhymeGroup: isRhymeFoot ? getRhymeGroup(item.char, rhymeBook) : null,
        status
      }
    })
  })
}

/**
 * 汇总所有错误（出律 + 出韵）
 *
 * @param {object[][]} matchResults - matchPattern 输出
 * @param {{
 *   valid: boolean,
 *   group: string|null,
 *   errors: {char: string, group: string|null, index: number, segmentIndex?: number, segment?: number, line?: number}[]
 * }} rhymeResult - checkRhyme 输出。`index` 是韵脚字在全部韵脚中的全局序号；
 *   `line` 为该韵脚字的真实行号（新版本必填，旧调用方可只给 index，按 index 回退）。
 * @returns {{line: number, col: number, char: string, type: 'tone'|'unknown'|'rhyme', message: string}[]}
 *   `col` 为列号（0 起）；押韵错误固定为 -1，调用方用 `line` 在匹配结果里定位韵脚列。
 */
export function collectErrors(matchResults, rhymeResult) {
  const errors = []

  matchResults.forEach((line, li) => {
    line.forEach((item, ci) => {
      if (item.status === 'tone-error') {
        errors.push({
          line: li,
          col: ci,
          char: item.char,
          type: 'tone',
          message: `"${item.char}" 应为 ${item.expected} 声，实际为 ${item.actual} 声（出律）`
        })
      }
      if (item.status === 'unknown') {
        errors.push({
          line: li,
          col: ci,
          char: item.char,
          type: 'unknown',
          message: `"${item.char}" 未在平仄字典中收录`
        })
      }
      // 多音字不视为出律，不在错误列表中显示
    })
  })

  // 添加押韵错误（line 为韵脚字的真实行号，由 checkRhyme 随字带出）
  if (rhymeResult && rhymeResult.errors) {
    rhymeResult.errors.forEach(e => {
      errors.push({
        line: e.line !== undefined ? e.line : e.index,
        col: -1,
        char: e.char,
        type: 'rhyme',
        message: e.group
          ? `"${e.char}" 属 "${e.group}" 韵，与基准韵部 "${rhymeResult.group}" 不同（出韵）`
          : `"${e.char}" 未在韵书中收录`
      })
    })
  }

  return errors
}
