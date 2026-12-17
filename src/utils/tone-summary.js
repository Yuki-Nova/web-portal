import { analyzeLine } from '../poetry-engine/index.js';

/**
 * 构建期将诗行转为紧凑平仄星点序列，供首页「时空星笺台」零字典加载直接渲染。
 * @param {string[]} lines
 * @param {string} [rhymeBook='pingshui']
 * @returns {Array<Array<{ char: string, tone: 'ping'|'ze'|'multi'|'unk' }>>}
 */
export function buildToneDots(lines = [], rhymeBook = 'pingshui') {
  return (lines || [])
    .slice(0, 6)
    .map((line) =>
      analyzeLine(line, rhymeBook)
        .filter((c) => c.tone !== 'skip' && c.tone !== 'punct')
        .map((c) => ({
          char: c.char,
          tone:
            c.tone === '平'
              ? 'ping'
              : c.tone === '仄'
                ? 'ze'
                : c.tone === '多音'
                  ? 'multi'
                  : 'unk',
        }))
    )
    .filter((row) => row.length > 0);
}
