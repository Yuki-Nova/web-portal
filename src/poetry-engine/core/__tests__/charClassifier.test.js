import { describe, it, expect } from 'vitest';
import {
  isMultiTone,
  getCandidates,
  suggestReading,
  findAllMultiTone
} from '../charClassifier.js';
import { analyzeText } from '../toneAnalyzer.js';
import tones from '../../data/tones.json';

/**
 * 表征测试：钉住 charClassifier 的既有行为。
 */

// 手写候选表（MULTI_TONE_MAP）里的全部字。源码当前为 18 个；
// 任务描述写的是 19 个，以源码与实际行为为准（见报告）。
const HANDWRITTEN = [
  '长', '更', '重', '调', '传', '弹', '行', '空', '难', '冠',
  '看', '相', '当', '兴', '应', '曲', '思', '忘'
];

describe('isMultiTone', () => {
  it('平仄表里的 "多" 字 → true', () => {
    expect(tones['中']).toBe('多');
    expect(isMultiTone('中')).toBe(true);
  });

  it('手写候选表里的字 → true', () => {
    for (const ch of HANDWRITTEN) expect(isMultiTone(ch), ch).toBe(true);
  });

  it('普通单声调字 / 未收录字 → false', () => {
    expect(isMultiTone('东')).toBe(false);
    expect(isMultiTone('万')).toBe(false);
    expect(isMultiTone('x')).toBe(false);
  });
});

describe('getCandidates', () => {
  it('手写候选表每个字都有 2 个候选，字段与取值合法', () => {
    for (const ch of HANDWRITTEN) {
      const candidates = getCandidates(ch);
      expect(candidates, ch).toHaveLength(2);
      for (const c of candidates) {
        expect(typeof c.reading).toBe('string');
        expect(c.reading.length).toBeGreaterThan(0);
        expect(['平', '仄']).toContain(c.tone);
        expect(typeof c.meaning).toBe('string');
      }
    }
    expect(HANDWRITTEN).toHaveLength(18);
  });

  it('长：cháng 平 / zhǎng 仄', () => {
    expect(getCandidates('长')).toEqual([
      { reading: 'cháng', tone: '平', meaning: '长短' },
      { reading: 'zhǎng', tone: '仄', meaning: '生长' }
    ]);
  });

  it('行：两个候选同为平声（xíng / háng）', () => {
    expect(getCandidates('行').map((c) => c.tone)).toEqual(['平', '平']);
  });

  it('表外字 → []', () => {
    expect(getCandidates('中')).toEqual([]);
    expect(getCandidates('x')).toEqual([]);
  });
});

describe('suggestReading：邻字平仄交替启发式', () => {
  it('前字为仄 → 优先平声候选', () => {
    expect(suggestReading('长', '仄', null).reading).toBe('cháng');
    expect(suggestReading('长', '仄', '平').reading).toBe('cháng');
  });

  it('前字为平 → 优先仄声候选', () => {
    expect(suggestReading('长', '平', null).reading).toBe('zhǎng');
  });

  it('前字缺失时看后字', () => {
    expect(suggestReading('长', null, '仄').reading).toBe('cháng');
    expect(suggestReading('长', null, '平').reading).toBe('zhǎng');
  });

  it('无邻字 / 邻字为其它值 → 返回第一个候选', () => {
    expect(suggestReading('长', null, null).reading).toBe('cháng');
    expect(suggestReading('长', 'skip', 'punct').reading).toBe('cháng');
  });

  it('候选平仄一致时不区分邻字，直接返回第一个', () => {
    expect(suggestReading('行', '仄', null).reading).toBe('xíng');
    expect(suggestReading('行', '平', '平').reading).toBe('xíng');
  });

  it('非手写表内的多音字 / 未知字 → null', () => {
    expect(suggestReading('中', '仄', null)).toBe(null);
    expect(suggestReading('x', null, null)).toBe(null);
  });
});

describe('findAllMultiTone', () => {
  it('给出行号/列号/候选/建议读音', () => {
    const lines = analyzeText('长风', 'xinyun');
    expect(lines[0][0].tone).toBe('多音');
    expect(lines[0][1].tone).toBe('平');

    const found = findAllMultiTone(lines);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ line: 0, col: 0, char: '长' });
    expect(found[0].candidates).toEqual(getCandidates('长'));
    // 后字为平 → 建议仄声读法
    expect(found[0].suggested.reading).toBe('zhǎng');
  });

  it('多行多列都按真实位置上报', () => {
    const lines = analyzeText('一\n风长', 'xinyun');
    expect(lines[0][0].tone).toBe('多音'); // 一（现代表标"多"）
    expect(lines[1][1].tone).toBe('多音'); // 长
    const found = findAllMultiTone(lines);
    expect(found.map((x) => `${x.line}:${x.col}:${x.char}`)).toEqual(['0:0:一', '1:1:长']);
  });

  it('没有多音字 → []', () => {
    expect(findAllMultiTone(analyzeText('东风', 'xinyun'))).toEqual([]);
    expect(findAllMultiTone([])).toEqual([]);
  });
});
