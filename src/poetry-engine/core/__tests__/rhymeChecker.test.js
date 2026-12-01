import { describe, it, expect } from 'vitest';
import {
  getRhymeGroup,
  getRhymeGroups,
  checkRhyme,
  extractRhymeChars,
  defaultRhymeBook,
  RHYME_BOOKS,
  RHYME_BOOK_LABELS
} from '../rhymeChecker.js';
import custom from '../../data/custom.json';

/**
 * 表征测试：钉住 rhymeChecker 的既有行为，并为 P3b / P3c 的修复提供回归网。
 */

/** 原始线性扫描的参考实现（P3c 重构后用于逐字比对语义） */
function referenceGroups(char, rhymeBook) {
  if (custom.rhymes[rhymeBook] && custom.rhymes[rhymeBook][char]) {
    return [custom.rhymes[rhymeBook][char]];
  }
  const book = RHYME_BOOKS[rhymeBook];
  if (!book) return [];
  const groups = [];
  for (const group of book.groups) {
    if (group.chars.includes(char)) groups.push(group.name);
  }
  return groups;
}

const collectBookChars = (book) => {
  const set = new Set();
  for (const group of book.groups) for (const ch of group.chars) set.add(ch);
  return [...set];
};

describe('getRhymeGroup / getRhymeGroups', () => {
  it('单韵部字返回唯一韵部', () => {
    expect(getRhymeGroups('风', 'xinyun')).toEqual(['十一庚']);
    expect(getRhymeGroup('风', 'xinyun')).toBe('十一庚');
  });

  it('多韵部字返回全部韵部，getRhymeGroup 取数据中的首个', () => {
    const groups = getRhymeGroups('识', 'cilin');
    expect(groups.length).toBeGreaterThan(1);
    expect(groups).toContain('第三部');
    expect(groups).toContain('第十七部');
    expect(getRhymeGroup('识', 'cilin')).toBe(groups[0]);
  });

  it('custom 覆写优先：国（cilin）只返回覆写的第十七部', () => {
    expect(custom.rhymes.cilin['国']).toBe('第十七部');
    expect(getRhymeGroups('国', 'cilin')).toEqual(['第十七部']);
    expect(getRhymeGroup('国', 'cilin')).toBe('第十七部');
  });

  it('未收录字 → null / []', () => {
    expect(getRhymeGroup('x', 'cilin')).toBe(null);
    expect(getRhymeGroups('x', 'cilin')).toEqual([]);
  });

  it('未知韵书 → null / []', () => {
    expect(getRhymeGroup('风', 'not-a-book')).toBe(null);
    expect(getRhymeGroups('风', 'not-a-book')).toEqual([]);
  });

  it('索引实现与原始线性扫描逐字一致（三本韵书全部字 + 表外字）', () => {
    const absentChars = ['x', 'A', '〇', '※', '丂', '~', '·', '“', '」'];
    for (const bookKey of Object.keys(RHYME_BOOKS)) {
      const chars = [...collectBookChars(RHYME_BOOKS[bookKey]), ...absentChars];
      for (const ch of chars) {
        const expected = referenceGroups(ch, bookKey);
        expect(getRhymeGroups(ch, bookKey), `${bookKey} / ${ch}`).toEqual(expected);
        expect(getRhymeGroup(ch, bookKey), `${bookKey} / ${ch}`).toBe(expected[0] ?? null);
      }
    }
  });
});

describe('checkRhyme：分段转韵与校验', () => {
  it('韵脚少于 2 个直接合法', () => {
    const empty = checkRhyme([], 'xinyun');
    expect(empty).toEqual({
      valid: true,
      group: null,
      rhymeBook: 'xinyun',
      rhymeBookLabel: '中华新韵',
      allSame: true,
      errors: [],
      neighborWarning: null
    });
    expect(checkRhyme([{ char: '风', line: 0, rhymeType: null }], 'xinyun').valid).toBe(true);
  });

  it('虞美人四段（词林正韵）各自同部即合法', () => {
    const rhymes = [
      { char: '了', line: 0, rhymeType: '仄韵' },
      { char: '少', line: 1, rhymeType: '仄韵' },
      { char: '风', line: 2, rhymeType: '平韵' },
      { char: '中', line: 3, rhymeType: '平韵' },
      { char: '在', line: 4, rhymeType: '仄韵' },
      { char: '改', line: 5, rhymeType: '仄韵' },
      { char: '愁', line: 6, rhymeType: '平韵' },
      { char: '流', line: 7, rhymeType: '平韵' }
    ];
    const result = checkRhyme(rhymes, 'cilin');
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.allSame).toBe(true);
    expect(result.group).toBe('第八部');
    expect(result.rhymeBookLabel).toBe('词林正韵');
  });

  it('连续同 rhymeType 但不同韵部 → 段内出韵', () => {
    const result = checkRhyme(
      [
        { char: '风', line: 0, rhymeType: '平韵' },
        { char: '花', line: 1, rhymeType: '平韵' }
      ],
      'xinyun'
    );
    expect(result.valid).toBe(false);
    expect(result.allSame).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({
      char: '花',
      group: '一麻',
      index: 1,
      segmentIndex: 1,
      segment: 0,
      line: 1
    });
  });

  it('多数票定基准：多音字的两个韵部参与投票', () => {
    // 意/水（第三部）各 1 票；识（第三部、第十七部）各加 1 票 → 第三部 3 票为基准
    const result = checkRhyme(
      [
        { char: '意', line: 0, rhymeType: null },
        { char: '水', line: 1, rhymeType: null },
        { char: '识', line: 2, rhymeType: null }
      ],
      'cilin'
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.allSame).toBe(true);
    expect(result.group).toBe('第三部');
  });

  it('多韵部字含基准即算同部；不含基准则报其首个韵部', () => {
    // 意（第三部）/ 识（第三部、第十七部）→ 同部
    expect(
      checkRhyme(
        [
          { char: '意', line: 0, rhymeType: null },
          { char: '识', line: 1, rhymeType: null }
        ],
        'cilin'
      ).valid
    ).toBe(true);

    // 风（第一部）为基准，国（custom: 第十七部）不含 → 出韵
    const bad = checkRhyme(
      [
        { char: '风', line: 0, rhymeType: null },
        { char: '国', line: 1, rhymeType: null }
      ],
      'cilin'
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors[0]).toMatchObject({ char: '国', group: '第十七部', line: 1 });
  });

  it('allSame：单韵部字全部同基准才为 true', () => {
    const mixed = checkRhyme(
      [
        { char: '风', line: 0, rhymeType: null },
        { char: '中', line: 1, rhymeType: null },
        { char: '花', line: 2, rhymeType: null }
      ],
      'xinyun'
    );
    expect(mixed.allSame).toBe(false);
    expect(mixed.errors.map((e) => e.char)).toEqual(['花']);
  });

  it('全部未收录：每个字报错，neighborWarning 提示，index 为全局序号', () => {
    const result = checkRhyme(
      [
        { char: 'x', line: 0, rhymeType: null },
        { char: 'A', line: 1, rhymeType: null }
      ],
      'xinyun'
    );
    expect(result.valid).toBe(false);
    expect(result.group).toBe(null);
    expect(result.allSame).toBe(true);
    expect(result.neighborWarning).toBe('所有韵脚字均未被该韵书收录');
    expect(result.errors).toEqual([
      { char: 'x', group: null, index: 0, segmentIndex: 0, segment: 0, line: 0 },
      { char: 'A', group: null, index: 1, segmentIndex: 1, segment: 0, line: 1 }
    ]);
  });

  it('转韵多段：errors[].index 为全局序号，segmentIndex / segment 标段内位置与段号', () => {
    const result = checkRhyme(
      [
        // 段 0：平韵，风→花 出韵（全局 index 1）
        { char: '风', line: 0, rhymeType: '平韵' },
        { char: '花', line: 1, rhymeType: '平韵' },
        // 段 1：仄韵，月/雪 同部合法
        { char: '月', line: 2, rhymeType: '仄韵' },
        { char: '雪', line: 3, rhymeType: '仄韵' },
        // 段 2：平韵，天→丁 出韵（全局 index 5，段内 1）
        { char: '天', line: 4, rhymeType: '平韵' },
        { char: '丁', line: 5, rhymeType: '平韵' },
        // 段 3：仄韵，山→人 出韵（全局 index 7，段内 1）
        { char: '山', line: 6, rhymeType: '仄韵' },
        { char: '人', line: 7, rhymeType: '仄韵' }
      ],
      'xinyun'
    );
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.char)).toEqual(['花', '丁', '人']);
    expect(result.errors.map((e) => e.index)).toEqual([1, 5, 7]);
    expect(result.errors.map((e) => e.segmentIndex)).toEqual([1, 1, 1]);
    expect(result.errors.map((e) => e.segment)).toEqual([0, 2, 3]);
  });

  it('部分未收录：未收录字报错，neighborWarning 为 null', () => {
    const result = checkRhyme(
      [
        { char: '风', line: 0, rhymeType: null },
        { char: 'x', line: 1, rhymeType: null }
      ],
      'xinyun'
    );
    expect(result.neighborWarning).toBe(null);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({ char: 'x', group: null, index: 1, segmentIndex: 1, segment: 0 });
  });
});

describe('extractRhymeChars', () => {
  const cell = (char, tone) => ({ char, tone, isMulti: false });

  it('取每行最后一个非 skip/punct 字，并携带 rhymeType', () => {
    const lineResults = [
      [cell('风', '平'), cell('，', 'punct')],
      [cell('月', '仄'), cell(' ', 'skip'), cell('。', 'punct')]
    ];
    const metas = [
      { isRhyme: true, rhymeType: '平韵' },
      { isRhyme: true, rhymeType: '仄韵' }
    ];
    expect(extractRhymeChars(lineResults, metas)).toEqual([
      { char: '风', line: 0, rhymeType: '平韵' },
      { char: '月', line: 1, rhymeType: '仄韵' }
    ]);
  });

  it('非韵脚行、空行、缺模板行都跳过', () => {
    const lineResults = [[cell('风', '平')], [], [cell('月', '仄')]];
    const metas = [
      { isRhyme: false, rhymeType: null },
      { isRhyme: true, rhymeType: '平韵' },
      { isRhyme: true, rhymeType: null }
    ];
    // 第 0 行非韵脚、第 1 行空行，均不产出韵脚；第 2 行缺 rhymeType 时为 null
    expect(extractRhymeChars(lineResults, metas)).toEqual([{ char: '月', line: 2, rhymeType: null }]);
    // 模板数组短于输入时，多出的行没有 meta，直接跳过
    expect(extractRhymeChars(lineResults, metas.slice(0, 1))).toEqual([]);
  });
});

describe('defaultRhymeBook', () => {
  it('体裁含“词” → cilin，其余 → xinyun', () => {
    expect(defaultRhymeBook('词牌')).toBe('cilin');
    expect(defaultRhymeBook('宋词')).toBe('cilin');
    expect(defaultRhymeBook('词')).toBe('cilin');
    expect(defaultRhymeBook('绝句')).toBe('xinyun');
    expect(defaultRhymeBook('五律')).toBe('xinyun');
    expect(defaultRhymeBook(null)).toBe('xinyun');
    expect(defaultRhymeBook(undefined)).toBe('xinyun');
  });
});

describe('RHYME_BOOKS / RHYME_BOOK_LABELS', () => {
  it('三本韵书与显示名齐全', () => {
    expect(Object.keys(RHYME_BOOKS)).toEqual(['xinyun', 'pingshui', 'cilin']);
    expect(RHYME_BOOK_LABELS).toEqual({
      xinyun: '中华新韵',
      pingshui: '平水韵',
      cilin: '词林正韵'
    });
  });
});
