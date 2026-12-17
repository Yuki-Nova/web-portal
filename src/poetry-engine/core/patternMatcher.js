/**
 * patternMatcher.js — 格律匹配引擎
 *
 * 修复行内标点/空白错位：仅为非 skip/punct 实字推进模板位序 patIdx，
 * 确保行中逗号、顿号、空格不导致后续字全部错格。
 */

import { getRhymeGroup } from './rhymeChecker'

function matchChar(actual, expected, rhymeType) {
  if (actual === 'skip' || actual === 'punct') return 'skip'
  if (actual === '?') return 'unknown'
  if (actual === '多音' || actual === '多') return 'multi-tone'
  if (expected === '可平可仄') return 'ok'

  if (expected === '韵脚') {
    const required = rhymeType === '仄韵' ? '仄'
      : rhymeType === '可平可仄' ? '可平可仄'
      : '平'
    if (required === '可平可仄') return 'ok'
    return actual === required ? 'ok-rhyme' : 'rhyme-warn'
  }

  return actual === expected ? 'ok' : 'tone-error'
}

function nextClauseBoundary(line, startIdx) {
  let seenPunct = false
  for (let j = startIdx + 1; j < line.length; j++) {
    const t = line[j].tone
    if (t === 'punct') {
      seenPunct = true
    } else if (t !== 'skip') {
      return seenPunct
    }
  }
  return false
}

export function matchPattern(lineResults, template, rhymeBook) {
  if (!lineResults || !template) return []

  let sentIdx = 0

  return lineResults.map((line) => {
    if (sentIdx >= template.length) {
      return line.map(item => ({
        char: item.char,
        expected: '?',
        actual: item.tone,
        isRhyme: false,
        rhymeGroup: null,
        status: 'unknown'
      }))
    }

    let patIdx = 0
    const row = []

    for (let ci = 0; ci < line.length; ci++) {
      const item = line[ci]
      const isNonChar = item.tone === 'skip' || item.tone === 'punct'
      const curSentMeta = template[sentIdx] || null

      if (isNonChar) {
        row.push({
          char: item.char,
          expected: 'skip',
          actual: item.tone,
          isRhyme: false,
          rhymeGroup: null,
          status: 'skip'
        })
        // 行内分句标点：当前分句字数已收尾且同行后方仍有实字与下一模板句时，顺延到下一句模板
        if (
          item.tone === 'punct' &&
          curSentMeta &&
          patIdx >= curSentMeta.pattern.length &&
          sentIdx + 1 < template.length &&
          line.slice(ci + 1).some(x => x.tone !== 'skip' && x.tone !== 'punct')
        ) {
          sentIdx += 1
          patIdx = 0
        }
        continue
      }

      if (!curSentMeta) {
        row.push({
          char: item.char,
          expected: '?',
          actual: item.tone,
          isRhyme: false,
          rhymeGroup: null,
          status: 'unknown'
        })
        continue
      }

      const curSentIdx = sentIdx
      const curPatCol = patIdx
      const { pattern, isRhyme, rhymeType } = curSentMeta
      const expected = pattern[patIdx++] || '?'
      const status = matchChar(item.tone, expected, rhymeType)

      let isRhymeFoot = false
      if (isRhyme) {
        let later = false
        for (let j = ci + 1; j < line.length; j++) {
          if (line[j].tone !== 'skip' && line[j].tone !== 'punct') {
            later = true
            break
          }
        }
        const finishesClauseAtPunct =
          later &&
          patIdx >= pattern.length &&
          sentIdx + 1 < template.length &&
          nextClauseBoundary(line, ci)
        isRhymeFoot = !later || finishesClauseAtPunct
      }

      row.push({
        char: item.char,
        expected,
        actual: item.tone,
        isRhyme: isRhymeFoot,
        rhymeGroup: isRhymeFoot ? getRhymeGroup(item.char, rhymeBook) : null,
        status,
        sentenceIndex: curSentIdx,
        patternCol: curPatCol
      })
    }

    sentIdx += 1
    return row
  })
}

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
    })
  })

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
