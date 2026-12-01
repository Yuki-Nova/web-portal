/**
 * rhymeChecker.js — 押韵校验引擎（支持多韵书）
 *
 * 输入：韵脚字数组 + 韵书选择
 * 输出：是否同韵部、韵部名称、不押韵的字
 *
 * 韵书：
 *   "xinyun"   — 中华新韵（14 韵部，诗用默认）
 *   "pingshui" — 平水韵（105 韵部，备选）
 *   "cilin"    — 词林正韵（19 韵部，词用默认）
 */

import xinyunData from '../data/rhymes/xinyun.json'
import pingshuiData from '../data/rhymes/pingshui.json'
import cilinData from '../data/rhymes/cilin.json'
import custom from '../data/custom.json'

// 所有韵书索引
const RHYME_BOOKS = {
  xinyun: xinyunData,
  pingshui: pingshuiData,
  cilin: cilinData
}

// 韵书显示名
const RHYME_BOOK_LABELS = {
  xinyun: '中华新韵',
  pingshui: '平水韵',
  cilin: '词林正韵'
}

/**
 * 韵书惰性索引缓存：rhymeBook → Map<字, 韵部名[]> | null（未知韵书）
 *
 * 每本韵书首次使用时构建一次，之后逐字查询为 O(1)。
 * 索引语义与原先的线性扫描完全一致：
 *   - 按 book.groups 的顺序记录命中的韵部；
 *   - 同一韵部内重复出现的字只记一次（等价于原 group.chars.includes(char)）。
 */
const rhymeIndexCache = new Map()

/** 获取（并按需构建）某本韵书的 字 → 韵部列表 索引 */
function indexFor(rhymeBook) {
  if (rhymeIndexCache.has(rhymeBook)) return rhymeIndexCache.get(rhymeBook)

  const book = RHYME_BOOKS[rhymeBook]
  let index = null
  if (book) {
    index = new Map()
    for (const group of book.groups) {
      for (const char of group.chars) {
        const list = index.get(char)
        if (!list) index.set(char, [group.name])
        else if (!list.includes(group.name)) list.push(group.name)
      }
    }
  }

  // 注意：索引只在首次使用时构建一次。运行时若替换/修改 RHYME_BOOKS 的 groups，
  // 需清空该缓存（目前仓库内没有这种用法，韵书数据是构建期静态 JSON）。
  rhymeIndexCache.set(rhymeBook, index)
  return index
}

/**
 * 查找某字在指定韵书中所属韵部（首个匹配）
 * @param {string} char
 * @param {string} rhymeBook - "xinyun" | "pingshui" | "cilin"
 * @returns {string|null}
 */
export function getRhymeGroup(char, rhymeBook = 'xinyun') {
  // 1. custom 覆写优先
  if (custom.rhymes[rhymeBook] && custom.rhymes[rhymeBook][char]) {
    return custom.rhymes[rhymeBook][char]
  }
  // 2. 主数据（惰性索引）
  const index = indexFor(rhymeBook)
  if (!index) return null
  const groups = index.get(char)
  return groups ? groups[0] : null
}

/**
 * 查找某字在指定韵书中的**全部**所属韵部（支持多音字跨部）
 *
 * 韵书（尤其词林正韵）常因多音字把同一字收入多个韵部，如：
 *   「识」 读 shí（入声职韵）→ 第十七部；读 zhì（去声志韵）→ 第三部
 *   「积」 读 jī（入声昔韵）→ 第十七部；读 jì（去声寘韵）→ 第三部
 * 押韵校验时须展开全部韵部，由段内多数派决定基准，避免误报出韵。
 *
 * @param {string} char
 * @param {string} rhymeBook
 * @returns {string[]} 全部匹配韵部（可能为空数组）
 */
export function getRhymeGroups(char, rhymeBook = 'xinyun') {
  // custom 覆写：单值视为唯一韵部
  if (custom.rhymes[rhymeBook] && custom.rhymes[rhymeBook][char]) {
    return [custom.rhymes[rhymeBook][char]]
  }
  const index = indexFor(rhymeBook)
  if (!index) return []
  const groups = index.get(char)
  // 返回副本，避免调用方修改缓存
  return groups ? groups.slice() : []
}

/**
 * 校验一组韵脚字是否押韵
 *
 * 转韵支持（词牌常见，如菩萨蛮/虞美人/西江月仄平交替且逐组换韵部）：
 *   韵脚按「连续同 rhymeType」分段（run-length grouping）——相邻且类型相同
 *   的韵脚归为一段，每段内必须同韵部，段与段之间不比较。
 *   例：虞美人 了/少(仄·第八部) 风/中(平·第一部) 在/改(仄·第五部) 愁/流(平·第十二部)
 *       → 4 段各自内部同部即为合法，段间换部不误报。
 *   而「风(一东)/花(第十部)」连续同平韵却不同部 → 段内出韵，报错。
 *
 * @param {{char: string, line: number, rhymeType?: string|null}[]} rhymeChars - 韵脚字及所在行号（extractRhymeChars 输出）
 * @param {string} rhymeBook - 韵书标识
 * @returns {{
 *   valid: boolean,
 *   group: string|null,
 *   rhymeBook: string,
 *   rhymeBookLabel: string,
 *   allSame: boolean,
 *   errors: {
 *     char: string,
 *     group: string|null,
 *     index: number,
 *     segmentIndex: number,
 *     segment: number,
 *     line: number
 *   }[],
 *   neighborWarning: string|null
 * }}
 *
 * errors 字段说明：
 *   index        — 该韵脚字在**全部**韵脚（rhymeChars）中的全局序号，跨段唯一；
 *                  下游可作为稳定的列表 key / 全局定位使用。
 *   segmentIndex — 该韵脚字在其所属段内的序号（段内 0 起）。
 *   segment      — 所属段序号（0 起），由连续同 rhymeType 分组产生。
 *   line         — 韵脚字所在的行号（0 起，原样来自 rhymeChars）。
 */
export function checkRhyme(rhymeChars, rhymeBook = 'xinyun') {
  if (!rhymeChars || rhymeChars.length < 2) {
    return {
      valid: true, group: null, rhymeBook, rhymeBookLabel: RHYME_BOOK_LABELS[rhymeBook] || '',
      allSame: true, errors: [], neighborWarning: null
    }
  }

  // 连续同 rhymeType 分段（run-length grouping）
  const segments = []
  let cur = null
  rhymeChars.forEach((c, globalIndex) => {
    const key = c.rhymeType || 'default'
    if (!cur || cur.key !== key) {
      cur = { key, items: [] }
      segments.push(cur)
    }
    cur.items.push({
      char: c.char,
      line: c.line,
      index: globalIndex,
      groups: getRhymeGroups(c.char, rhymeBook)
    })
  })

  const errors = []
  let firstKnownGroup = null
  let allSame = true
  let unknownTotal = 0

  segments.forEach((seg, segmentIndex) => {
    const known = seg.items.filter(c => c.groups.length > 0)
    const unknown = seg.items.filter(c => c.groups.length === 0)
    unknownTotal += unknown.length

    // 该段韵脚全部未收录：整段报错
    if (known.length === 0) {
      seg.items.forEach((cg, i) => {
        errors.push({
          char: cg.char, group: null, index: cg.index, segmentIndex: i, segment: segmentIndex, line: cg.line
        })
      })
      return
    }

    // 段内基准 = 多数派韵部（多音字跨部时取出现次数最多的部）
    const votes = new Map()
    for (const item of known) {
      for (const g of item.groups) {
        votes.set(g, (votes.get(g) || 0) + 1)
      }
    }
    let baseGroup = null
    let maxVotes = -1
    for (const [g, n] of votes) {
      if (n > maxVotes) { maxVotes = n; baseGroup = g }
    }
    if (!firstKnownGroup) firstKnownGroup = baseGroup

    seg.items.forEach((cg, i) => {
      // 出韵：该字所有韵部都不含段基准
      if (cg.groups.length > 0 && !cg.groups.includes(baseGroup)) {
        errors.push({
          char: cg.char, group: cg.groups[0], index: cg.index, segmentIndex: i, segment: segmentIndex, line: cg.line
        })
      }
      // 未收录
      if (cg.groups.length === 0) {
        errors.push({
          char: cg.char, group: null, index: cg.index, segmentIndex: i, segment: segmentIndex, line: cg.line
        })
      }
    })
    // allSame：非多音字韵脚是否全同部（多音字含基准即视为同部）
    const nonAmbiguous = seg.items.filter(c => c.groups.length === 1)
    if (nonAmbiguous.length > 0 && !nonAmbiguous.every(k => k.groups[0] === baseGroup)) {
      allSame = false
    }
  })

  return {
    valid: errors.length === 0,
    group: firstKnownGroup,
    rhymeBook,
    rhymeBookLabel: RHYME_BOOK_LABELS[rhymeBook] || '',
    allSame,
    errors,
    neighborWarning: unknownTotal === rhymeChars.length ? '所有韵脚字均未被该韵书收录' : null
  }
}

/**
 * 从逐句分析结果中提取韵脚字
 *
 * 行尾标点处理：取该行**最后一个非 skip/punct 字符**作为韵脚
 * （用户常输入「床前明月光，」——标点在末尾，韵脚字是「光」而非标点）
 * 并携带该句的 rhymeType（供 checkRhyme 转韵分组）。
 *
 * @param {object[][]} lineResults - analyzeText 输出
 * @param {object[]} sentenceMetas - 格律模板 sentences
 * @returns {{char: string, line: number, rhymeType: string|null}[]} 韵脚字及所在行号（0-based）
 */
export function extractRhymeChars(lineResults, sentenceMetas) {
  const chars = []
  lineResults.forEach((line, i) => {
    const meta = sentenceMetas[i]
    if (meta && meta.isRhyme && line.length > 0) {
      // 从行尾向前找第一个非空白/非标点字符（跳过行尾句读）
      let lastChar = null
      for (let j = line.length - 1; j >= 0; j--) {
        const c = line[j]
        if (c.tone !== 'skip' && c.tone !== 'punct') {
          lastChar = c
          break
        }
      }
      if (lastChar) {
        chars.push({ char: lastChar.char, line: i, rhymeType: meta.rhymeType || null })
      }
    }
  })
  return chars
}

/**
 * 根据体裁自动选择默认韵书
 * 诗 → 中华新韵，词 → 词林正韵
 */
export function defaultRhymeBook(patternType) {
  if (!patternType) return 'xinyun'
  const t = String(patternType)
  if (t.includes('词牌') || t.includes('词')) return 'cilin'
  return 'xinyun'
}

export { RHYME_BOOKS, RHYME_BOOK_LABELS }
