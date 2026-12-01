import { describe, it, expect } from 'vitest';
import { analyzeLine, analyzeText } from '../toneAnalyzer.js';
import tones from '../../data/tones.json';
import tonesClassic from '../../data/tones-classic.json';
import tonesModern from '../../data/tones-modern.json';
import custom from '../../data/custom.json';

/**
 * 表征测试（characterization）：钉住 toneAnalyzer 的既有行为。
 *
 * 用到的字一律从真实数据里确认，不凭记忆硬编码。
 */

const tonesOf = (line) => line.map((x) => x.tone);
const findChar = (predicate) => Object.keys(tones).find((c) => predicate(c));
/** 平仄表原始值 → analyzeLine 的 tone（数据里的 '多' 会被归一成 '多音'） */
const toResultTone = (record) => (record === '多' ? '多音' : record);

/** 现代表与中古表不一致、且未被 custom 覆写的字 */
const findTableDivergentChar = () =>
  Object.keys(tonesModern).find(
    (c) =>
      tonesClassic[c] !== undefined &&
      tonesClassic[c] !== tonesModern[c] &&
      !custom.tones[c]
  );

describe('analyzeLine：tone 分类', () => {
  it('平声字 → "平"', () => {
    expect(analyzeLine('东')[0]).toEqual({ char: '东', tone: '平', isMulti: false });
  });

  it('仄声字 → "仄"', () => {
    expect(analyzeLine('万')[0]).toEqual({ char: '万', tone: '仄', isMulti: false });
  });

  it('数据里的 "多" 输出为 "多音" 且 isMulti=true', () => {
    const multiChar = findChar((c) => tones[c] === '多' && !custom.tones[c]);
    expect(multiChar).toBeDefined();
    expect(analyzeLine(multiChar)[0]).toEqual({ char: multiChar, tone: '多音', isMulti: true });
  });

  it('custom.json 覆写的字（长）→ "多音"', () => {
    expect(custom.tones['长']).toBe('多');
    expect(analyzeLine('长')[0]).toEqual({ char: '长', tone: '多音', isMulti: true });
  });

  it('空白字符 → "skip"', () => {
    expect(tonesOf(analyzeLine(' '))).toEqual(['skip']);
    expect(tonesOf(analyzeLine('\t'))).toEqual(['skip']);
  });

  it('标点 → "punct"（半角与常见全角）', () => {
    expect(tonesOf(analyzeLine('，。！？、；：'))).toEqual(Array(7).fill('punct'));
    expect(tonesOf(analyzeLine(',.!?;:'))).toEqual(Array(6).fill('punct'));
  });

  it('中文弯引号与常见中文标点 → "punct"（P3a 回归）', () => {
    // 原正则里两个"中文引号"位实际是 ASCII " / '，真正的中文弯引号会被判成 '?'
    const marks = '“”‘’「」『』〈〉《》〔〕【】（）…—·～';
    expect([...marks].map((ch) => analyzeLine(ch)[0].tone)).toEqual(Array([...marks].length).fill('punct'));
  });

  it('未收录字符 → "?"', () => {
    expect(analyzeLine('x')[0]).toEqual({ char: 'x', tone: '?', isMulti: false });
    expect(analyzeLine('㐀')[0].tone).toBe('?');
  });

  it('空串 / 非字符串 → []', () => {
    expect(analyzeLine('')).toEqual([]);
    expect(analyzeLine(null)).toEqual([]);
    expect(analyzeLine(undefined)).toEqual([]);
  });
});

describe('tableFor 的韵书选择（经 analyzeLine 观察）', () => {
  it('xinyun 用现代表，其余韵书用中古表', () => {
    const ch = findTableDivergentChar();
    expect(ch).toBeDefined();
    expect(analyzeLine(ch, 'xinyun')[0].tone).toBe(toResultTone(tonesModern[ch]));
    expect(analyzeLine(ch, 'pingshui')[0].tone).toBe(toResultTone(tonesClassic[ch]));
  });

  it('未知韵书回退中古表（含无韵书参数）', () => {
    const ch = findTableDivergentChar();
    expect(analyzeLine(ch)[0].tone).toBe(toResultTone(tonesClassic[ch]));
    expect(analyzeLine(ch, 'not-a-book')[0].tone).toBe(toResultTone(tonesClassic[ch]));
  });

  it('现代表独有、中古/合并表都没有的字：xinyun 有值，其余为 "?"', () => {
    const modernOnly = Object.keys(tonesModern).find(
      (c) => tonesClassic[c] === undefined && tones[c] === undefined
    );
    expect(modernOnly).toBeDefined();
    expect(analyzeLine(modernOnly, 'xinyun')[0].tone).toBe(toResultTone(tonesModern[modernOnly]));
    expect(analyzeLine(modernOnly, 'pingshui')[0].tone).toBe('?');
  });
});

describe('lookupTone 优先级：custom > 韵书表 > 合并表', () => {
  it('custom 覆写压过任何韵书表', () => {
    expect(custom.tones['长']).toBe('多');
    expect(analyzeLine('长', 'xinyun')[0].tone).toBe('多音');
    expect(analyzeLine('长', 'pingshui')[0].tone).toBe('多音');
    expect(analyzeLine('长', 'cilin')[0].tone).toBe('多音');
  });

  it('现代表未收录时回落到合并表（tones.json）', () => {
    // 中古表 = 合并表的子集之外，找一个 modern 未收录、合并表有值的字
    const ch = Object.keys(tones).find(
      (c) => tonesModern[c] === undefined && tones[c] !== undefined && !custom.tones[c]
    );
    expect(ch).toBeDefined();
    expect(analyzeLine(ch, 'xinyun')[0].tone).toBe(toResultTone(tones[ch]));
  });

  it('三张表都未收录 → "?"', () => {
    expect(analyzeLine('㐀', 'xinyun')[0].tone).toBe('?');
  });
});

describe('analyzeText：逐行原样分析', () => {
  it('不过滤空行、不 trim，行数与输入行数一一对应', () => {
    const text = '东\n\n  西 ';
    const lines = analyzeText(text);
    expect(lines).toHaveLength(text.split('\n').length);
    expect(lines[0].map((x) => x.char).join('')).toBe('东');
    expect(lines[1]).toEqual([]);
    expect(lines[2].map((x) => x.char)).toEqual([' ', ' ', '西', ' ']);
    expect(lines[2].map((x) => x.tone)).toEqual(['skip', 'skip', '平', 'skip']);
  });

  it('末尾换行会多出一个空行', () => {
    expect(analyzeText('东\n')).toHaveLength(2);
    expect(analyzeText('东\n')[1]).toEqual([]);
  });

  it('空文本 / 非字符串 → []', () => {
    expect(analyzeText('')).toEqual([]);
    expect(analyzeText(null)).toEqual([]);
  });

  it('韵书参数透传到每行', () => {
    const ch = findTableDivergentChar();
    const [modernLine] = analyzeText(ch, 'xinyun');
    const [classicLine] = analyzeText(ch, 'pingshui');
    expect(modernLine[0].tone).toBe(toResultTone(tonesModern[ch]));
    expect(classicLine[0].tone).toBe(toResultTone(tonesClassic[ch]));
  });
});
