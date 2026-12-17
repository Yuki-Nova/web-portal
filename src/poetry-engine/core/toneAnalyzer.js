/**
 * toneAnalyzer.js — 平仄分析引擎
 *
 * 直接基于 classic / modern 双表互相回退查字，不再在运行时打包冗余的 tones.json（-138KB）。
 */

import tonesClassic from '../data/tones-classic.json'
import tonesModern from '../data/tones-modern.json'
import custom from '../data/custom.json'

function lookupTone(char, rhymeBook) {
  if (custom.tones[char]) return custom.tones[char]
  const isModern = rhymeBook === 'xinyun'
  const primary = isModern ? tonesModern : tonesClassic
  if (primary[char] !== undefined) return primary[char]
  if (isModern && tonesClassic[char] !== undefined) return tonesClassic[char]
  return undefined
}

export function analyzeLine(line, rhymeBook) {
  if (!line || typeof line !== 'string') return []

  return [...line].map(char => {
    if (/^\s$/.test(char)) {
      return { char, tone: 'skip', isMulti: false }
    }

    if (/^[，。！？、；：“”‘’《》〈〉「」『』（）〔〕【】…—·～\-,.!?;:'"()]$/.test(char)) {
      return { char, tone: 'punct', isMulti: false }
    }

    const record = lookupTone(char, rhymeBook)

    if (!record) {
      return { char, tone: '?', isMulti: false }
    }

    if (record === '多音' || record === '多') {
      return { char, tone: '多音', isMulti: true }
    }

    return { char, tone: record, isMulti: false }
  })
}

export function analyzeText(text, rhymeBook) {
  if (!text) return []
  return text.split('\n').map(line => analyzeLine(line, rhymeBook))
}
