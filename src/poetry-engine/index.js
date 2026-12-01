/**
 * poetry-engine 公共入口（桶文件）
 *
 * 给「重写前端」的调用方一个稳定入口：从这里导入，不要依赖 core/ 下的深路径。
 * 既有深路径导入（如 `core/toneAnalyzer.js`）仍然可用，此处只做汇总，未改动任何实现。
 *
 * @example
 * // 本项目未配置 `@/` 别名，按相对路径导入：
 * import {
 *   analyzeText,
 *   checkRhyme,
 *   extractRhymeChars,
 *   matchPattern,
 *   collectErrors,
 *   defaultRhymeBook,
 *   RHYME_BOOKS,
 *   RHYME_BOOK_LABELS
 * } from '../poetry-engine/index.js';
 */

// ---------------------------------------------------------------------------
// 类型说明（仅 JSDoc，供 IDE 与阅读使用）
// ---------------------------------------------------------------------------

/**
 * 单字平仄表的值：平 / 仄 / 多（多音）。引擎对外把 '多' 归一成 '多音'。
 * @typedef {'平'|'仄'|'多'} ToneRecord
 */

/**
 * 平仄表：字 → ToneRecord。
 * 三张表：tones-modern.json（现代/中华新韵）、tones-classic.json（中古/平水·词林）、
 * tones.json（历史合并表，仅作最后回退）。
 * @typedef {Record<string, ToneRecord>} ToneTable
 */

/**
 * 格律模板中的一句。
 * @typedef {Object} PatternSentence
 * @property {number} index - 句序号（0 起）
 * @property {number} length - 该句要求字数
 * @property {string[]} pattern - 逐字格律，取值 `'平' | '仄' | '可平可仄' | '韵脚'`
 * @property {boolean} isRhyme - 该句是否押韵
 * @property {string|null} rhymeType - 韵脚类型：`'平韵' | '仄韵' | '可平可仄' | null`
 */

/**
 * 一首格律模板（如五绝仄起式）。
 * @typedef {Object} Pattern
 * @property {string} id - 模板 id（如 `'wujue-zeqi'`）
 * @property {string} name - 显示名（如 `'五言绝句·仄起式'`）
 * @property {string} type - 体裁（`'绝句' | '律诗' | '词牌'` 等；`defaultRhymeBook` 依据其中是否含「词」选韵书）
 * @property {number} charCount - 总字数
 * @property {PatternSentence[]} sentences - 逐句模板
 */

/**
 * 韵书中的一个韵部。
 * @typedef {Object} RhymeGroup
 * @property {string} name - 韵部名（如 `'一东'`、`'第三部'`）
 * @property {string[]} chars - 该韵部收录的字（可能含重复）
 */

/**
 * 一本韵书。
 * @typedef {Object} RhymeBook
 * @property {string} name - 韵书显示名
 * @property {RhymeGroup[]} groups - 韵部列表（顺序即查字时的命中优先级）
 */

/**
 * analyzeLine 的逐字结果。
 * @typedef {Object} ToneChar
 * @property {string} char - 原字符
 * @property {'平'|'仄'|'多音'|'?'|'skip'|'punct'} tone - 平、仄、多音、未收录、空白、标点
 * @property {boolean} isMulti - 是否多音字
 */

/**
 * matchPattern 的逐字匹配结果。
 * @typedef {Object} MatchCell
 * @property {string} char - 原字符
 * @property {string} expected - 模板要求（`'平'|'仄'|'可平可仄'|'韵脚'|'?'`）
 * @property {string} actual - 实际声调（同 ToneChar.tone）
 * @property {boolean} isRhyme - 是否为该句韵脚（行内最后一个非 skip/punct 字）
 * @property {string|null} rhymeGroup - 韵脚字的韵部（非韵脚为 null）
 * @property {'ok'|'tone-error'|'multi-tone'|'unknown'|'skip'|'ok-rhyme'|'rhyme-warn'} status - 匹配状态
 */

/**
 * checkRhyme 的单个错误。
 * @typedef {Object} RhymeError
 * @property {string} char - 出问题的韵脚字
 * @property {string|null} group - 该字所属韵部（未收录为 null）
 * @property {number} index - 该字在全部韵脚中的全局序号（跨段唯一）
 * @property {number} segmentIndex - 该字在其段内的序号（0 起）
 * @property {number} segment - 所属段序号（0 起，连续同 rhymeType 为一段）
 * @property {number} line - 所在行号（0 起）
 */

/**
 * checkRhyme 的返回值。
 * @typedef {Object} RhymeResult
 * @property {boolean} valid - 是否无错误
 * @property {string|null} group - 首个已知段的基准韵部
 * @property {string} rhymeBook - 实际使用的韵书 key
 * @property {string} rhymeBookLabel - 韵书显示名
 * @property {boolean} allSame - 各段内单韵部字是否都与段基准一致
 * @property {RhymeError[]} errors - 出韵/未收录错误
 * @property {string|null} neighborWarning - 全部韵脚都未收录时的提示
 */

/**
 * collectErrors 汇总出的一条错误（用于 UI 跳转/标红）。
 * @typedef {Object} PoetryError
 * @property {number} line - 行号（0 起）
 * @property {number} col - 列号（0 起；押韵错误为 -1，列号由韵脚字在行内位置决定）
 * @property {string} char - 出问题的字
 * @property {'tone'|'unknown'|'rhyme'} type - 出律 / 未收录 / 出韵
 * @property {string} message - 面向用户的中文说明
 */

/**
 * 韵脚字（extractRhymeChars 输出）。
 * @typedef {Object} RhymeChar
 * @property {string} char - 韵脚字
 * @property {number} line - 行号（0 起）
 * @property {string|null} rhymeType - 该句韵脚类型，供 checkRhyme 分段
 */

// ---------------------------------------------------------------------------
// 平仄分析
// ---------------------------------------------------------------------------
export { analyzeLine, analyzeText } from './core/toneAnalyzer.js';

// ---------------------------------------------------------------------------
// 押韵校验
// ---------------------------------------------------------------------------
export {
  getRhymeGroup,
  getRhymeGroups,
  checkRhyme,
  extractRhymeChars,
  defaultRhymeBook,
  RHYME_BOOKS,
  RHYME_BOOK_LABELS
} from './core/rhymeChecker.js';

// ---------------------------------------------------------------------------
// 格律匹配
// ---------------------------------------------------------------------------
export { matchPattern, collectErrors } from './core/patternMatcher.js';

// ---------------------------------------------------------------------------
// 多音字辅助
// ---------------------------------------------------------------------------
export {
  isMultiTone,
  getCandidates,
  suggestReading,
  findAllMultiTone
} from './core/charClassifier.js';
