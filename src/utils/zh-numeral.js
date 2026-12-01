const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/**
 * 将正整数转为中文数字（一、二、……、九十九），用于韵书索引序号与年卷标注。
 * @param {number} n
 * @returns {string}
 */
export function toChineseNumeral(n) {
  const num = Math.floor(Number(n));
  if (!Number.isFinite(num) || num <= 0) return String(n);
  if (num < 10) return DIGITS[num];
  if (num === 10) return '十';
  if (num < 20) return `十${DIGITS[num % 10]}`;
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    return `${DIGITS[tens]}十${ones ? DIGITS[ones] : ''}`;
  }
  return String(num);
}
