import { describe, it, expect } from 'vitest';
import { matchPattern, collectErrors } from '../patternMatcher.js';
import { getRhymeGroup } from '../rhymeChecker.js';
import tones from '../../data/tones.json';

/**
 * 表征测试：钉住 patternMatcher 的既有行为。
 *
 * matchChar 未导出，统一经 matchPattern 的单字模板间接覆盖各分支。
 */

const one = (tone, expected, rhymeType = null, isRhyme = false) =>
  matchPattern(
    [[{ char: '字', tone, isMulti: tone === '多音' || tone === '多' }]],
    [{ pattern: [expected], isRhyme, rhymeType }]
  );

describe('matchChar 各分支（经 matchPattern 观察）', () => {
  it('skip / punct 不参与比对，无论格律要求什么', () => {
    expect(one('skip', '平')[0][0].status).toBe('skip');
    expect(one('punct', '仄')[0][0].status).toBe('skip');
    expect(one('punct', '韵脚', '平韵', true)[0][0].status).toBe('skip');
  });

  it('字典未收录 "?" → unknown', () => {
    expect(one('?', '平')[0][0].status).toBe('unknown');
  });

  it('多音字（"多音" 与兼容标注 "多"）→ multi-tone', () => {
    expect(one('多音', '平')[0][0].status).toBe('multi-tone');
    expect(one('多', '仄')[0][0].status).toBe('multi-tone');
    expect(one('多音', '韵脚', '平韵', true)[0][0].status).toBe('multi-tone');
  });

  it('"可平可仄" 任何实际声调都算 ok', () => {
    expect(one('平', '可平可仄')[0][0].status).toBe('ok');
    expect(one('仄', '可平可仄')[0][0].status).toBe('ok');
  });

  it('精确匹配：平/仄一致 → ok，不一致 → tone-error', () => {
    expect(one('平', '平')[0][0].status).toBe('ok');
    expect(one('仄', '仄')[0][0].status).toBe('ok');
    expect(one('平', '仄')[0][0].status).toBe('tone-error');
    expect(one('仄', '平')[0][0].status).toBe('tone-error');
  });

  it('韵脚：rhymeType 平韵→须平、仄韵→须仄、可平可仄→ok', () => {
    expect(one('平', '韵脚', '平韵', true)[0][0].status).toBe('ok-rhyme');
    expect(one('仄', '韵脚', '平韵', true)[0][0].status).toBe('rhyme-warn');
    expect(one('仄', '韵脚', '仄韵', true)[0][0].status).toBe('ok-rhyme');
    expect(one('平', '韵脚', '仄韵', true)[0][0].status).toBe('rhyme-warn');
    expect(one('平', '韵脚', '可平可仄', true)[0][0].status).toBe('ok');
    // rhymeType 缺失时按平韵处理
    expect(one('平', '韵脚', null, true)[0][0].status).toBe('ok-rhyme');
    expect(one('仄', '韵脚', null, true)[0][0].status).toBe('rhyme-warn');
  });

  it('模板 pattern 比行短时，缺位按 "?" 处理 → tone-error（既有行为）', () => {
    const result = matchPattern(
      [[{ char: '字', tone: '平', isMulti: false }]],
      [{ pattern: [], isRhyme: false, rhymeType: null }]
    );
    expect(result[0][0].expected).toBe('?');
    expect(result[0][0].status).toBe('tone-error');
  });
});

describe('matchPattern：韵脚判定与回填', () => {
  const template = [
    { index: 0, length: 5, pattern: ['平', '平', '仄', '仄', '平'], isRhyme: true, rhymeType: '平韵' }
  ];

  it('行尾标点/空白不计，最后一个实字为韵脚', () => {
    const line = [
      { char: '床', tone: '平', isMulti: false },
      { char: '前', tone: '平', isMulti: false },
      { char: '月', tone: '仄', isMulti: false },
      { char: '，', tone: 'punct', isMulti: false },
      { char: ' ', tone: 'skip', isMulti: false }
    ];
    const [row] = matchPattern([line], template, 'xinyun');
    expect(row[3].isRhyme).toBe(false);
    expect(row[4].isRhyme).toBe(false);
    expect(row.map((x) => x.isRhyme)).toEqual([false, false, true, false, false]);
    expect(row[2].rhymeGroup).toBe(getRhymeGroup('月', 'xinyun'));
    expect(row[0].rhymeGroup).toBe(null);
  });

  it('isRhyme=false 的行不标韵脚', () => {
    const [row] = matchPattern([[{ char: '月', tone: '仄', isMulti: false }]], [
      { pattern: ['仄'], isRhyme: false, rhymeType: null }
    ]);
    expect(row[0].isRhyme).toBe(false);
    expect(row[0].rhymeGroup).toBe(null);
  });

  it('模板行数少于输入行时，多出的行全部标 unknown', () => {
    const lines = [
      [{ char: '东', tone: '平', isMulti: false }],
      [{ char: '西', tone: '平', isMulti: false }]
    ];
    const result = matchPattern(lines, [template[0]], 'xinyun');
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual([
      { char: '西', expected: '?', actual: '平', isRhyme: false, rhymeGroup: null, status: 'unknown' }
    ]);
  });

  it('空输入 → []', () => {
    expect(matchPattern(null, template)).toEqual([]);
    expect(matchPattern([], null)).toEqual([]);
  });

  it('行内标点/空白不占模板位序，后续实字格律不发生错位', () => {
    const line = [
      { char: '床', tone: '平', isMulti: false },
      { char: '前', tone: '平', isMulti: false },
      { char: '，', tone: 'punct', isMulti: false },
      { char: '明', tone: '仄', isMulti: false },
      { char: '月', tone: '仄', isMulti: false },
      { char: '光', tone: '平', isMulti: false }
    ];
    const [row] = matchPattern([line], template, 'xinyun');
    expect(row[2].status).toBe('skip');
    expect(row[3]).toMatchObject({ char: '明', expected: '仄', status: 'ok' });
    expect(row[4]).toMatchObject({ char: '月', expected: '仄', status: 'ok' });
    expect(row[5]).toMatchObject({ char: '光', expected: '平', isRhyme: true, status: 'ok' });
  });

  it('同行多句（句末标点隔开）：顺延匹配下一句模板，不产生越界 "?" 误报', () => {
    const multiTpl = [
      { pattern: ['平', '平', '仄', '仄'], isRhyme: false, rhymeType: null },
      { pattern: ['仄', '仄', '平', '韵脚'], isRhyme: true, rhymeType: '平韵' }
    ];
    const line = [
      { char: '风', tone: '平', isMulti: false },
      { char: '高', tone: '平', isMulti: false },
      { char: '月', tone: '仄', isMulti: false },
      { char: '冷', tone: '仄', isMulti: false },
      { char: '，', tone: 'punct', isMulti: false },
      { char: '夜', tone: '仄', isMulti: false },
      { char: '色', tone: '仄', isMulti: false },
      { char: '清', tone: '平', isMulti: false },
      { char: '明', tone: '平', isMulti: false }
    ];
    const [row] = matchPattern([line], multiTpl, 'xinyun');
    expect(row[0]).toMatchObject({ char: '风', sentenceIndex: 0, patternCol: 0, status: 'ok' });
    expect(row[5]).toMatchObject({ char: '夜', sentenceIndex: 1, patternCol: 0, status: 'ok' });
    expect(row[8]).toMatchObject({ char: '明', sentenceIndex: 1, patternCol: 3, isRhyme: true, status: 'ok-rhyme' });
    expect(row.some((c) => c.expected === '?')).toBe(false);
  });
});

describe('collectErrors：三类错误与消息形状', () => {
  const matchResults = [
    [
      { char: '东', expected: '仄', actual: '平', isRhyme: false, rhymeGroup: null, status: 'tone-error' },
      { char: '花', expected: '平', actual: '多音', isRhyme: false, rhymeGroup: null, status: 'multi-tone' },
      { char: 'x', expected: '平', actual: '?', isRhyme: false, rhymeGroup: null, status: 'unknown' }
    ]
  ];

  it('tone-error / unknown 入表，多音字不入表', () => {
    const errors = collectErrors(matchResults, null);
    expect(errors.map((e) => e.type)).toEqual(['tone', 'unknown']);
    expect(errors[0]).toEqual({
      line: 0,
      col: 0,
      char: '东',
      type: 'tone',
      message: '"东" 应为 仄 声，实际为 平 声（出律）'
    });
    expect(errors[1].message).toBe('"x" 未在平仄字典中收录');
  });

  it('押韵错误：有 group 报出韵，无 group 报未收录；line 取韵脚真实行号', () => {
    const rhymeResult = {
      valid: false,
      group: '十一庚',
      errors: [
        { char: '花', group: '一麻', index: 1, line: 3 },
        { char: 'x', group: null, index: 2, line: 5 }
      ]
    };
    const errors = collectErrors([], rhymeResult);
    expect(errors.map((e) => e.type)).toEqual(['rhyme', 'rhyme']);
    expect(errors[0]).toEqual({
      line: 3,
      col: -1,
      char: '花',
      type: 'rhyme',
      message: '"花" 属 "一麻" 韵，与基准韵部 "十一庚" 不同（出韵）'
    });
    expect(errors[1].message).toBe('"x" 未在韵书中收录');
  });

  it('rhyme 错误缺少 line 时回退到 index（既有行为）', () => {
    const errors = collectErrors([], {
      valid: false,
      group: '十一庚',
      errors: [{ char: '花', group: '一麻', index: 4 }]
    });
    expect(errors[0].line).toBe(4);
  });

  it('空输入 / 无 rhymeResult → []', () => {
    expect(collectErrors([], null)).toEqual([]);
    expect(collectErrors([], { valid: false, errors: [] })).toEqual([]);
  });
});
