import { describe, it, expect } from 'vitest';
import * as engine from '../index.js';

/**
 * 公共入口（桶文件）契约测试：新前端只依赖这里导出的名字。
 * 既有深路径导入（core/*.js）另有各自用例，这里只保证聚合面不改名、不丢。
 */

describe('src/poetry-engine/index.js 公共入口', () => {
  it('导出四个核心模块的全部公开函数', () => {
    const expected = [
      // toneAnalyzer
      'analyzeLine', 'analyzeText',
      // rhymeChecker
      'getRhymeGroup', 'getRhymeGroups', 'checkRhyme', 'extractRhymeChars', 'defaultRhymeBook',
      'RHYME_BOOKS', 'RHYME_BOOK_LABELS',
      // patternMatcher
      'matchPattern', 'collectErrors',
      // charClassifier
      'isMultiTone', 'getCandidates', 'suggestReading', 'findAllMultiTone'
    ];
    for (const name of expected) {
      expect(typeof engine[name], name).not.toBe('undefined');
    }
    expect(expected).toHaveLength(15);
  });

  it('导出的函数可直接串起完整分析流程', () => {
    const text = '床前明月光，\n疑是地上霜。';
    const template = [
      { index: 0, length: 5, pattern: ['平', '平', '仄', '仄', '平'], isRhyme: true, rhymeType: '平韵' },
      { index: 1, length: 5, pattern: ['平', '仄', '仄', '仄', '平'], isRhyme: true, rhymeType: '平韵' }
    ];

    const lines = engine.analyzeText(text, 'xinyun');
    expect(lines).toHaveLength(2);

    const rb = engine.defaultRhymeBook('绝句');
    expect(rb).toBe('xinyun');

    const matched = engine.matchPattern(lines, template, rb);
    const rhymeChars = engine.extractRhymeChars(lines, template);
    const rhyme = engine.checkRhyme(rhymeChars, rb);
    const errors = engine.collectErrors(matched, rhyme);
    const multi = engine.findAllMultiTone(lines);

    expect(rhymeChars.map((x) => x.char)).toEqual(['光', '霜']);
    expect(rhyme.valid).toBe(true);
    expect(Array.isArray(errors)).toBe(true);
    expect(multi).toEqual([]);
  });

  it('RHYME_BOOKS / RHYME_BOOK_LABELS 与深路径导出是同一对象', async () => {
    const deep = await import('../core/rhymeChecker.js');
    expect(engine.RHYME_BOOKS).toBe(deep.RHYME_BOOKS);
    expect(engine.RHYME_BOOK_LABELS).toBe(deep.RHYME_BOOK_LABELS);
  });
});
