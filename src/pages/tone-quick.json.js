/**
 * 首页「一秒试格律」微沙盒按需加载的轻量平仄表端点（/tone-quick.json）。
 * 用户未点击输入框前零网络请求、零 JS 体积。
 */
import tonesClassic from '../poetry-engine/data/tones-classic.json';
import tonesModern from '../poetry-engine/data/tones-modern.json';
import custom from '../poetry-engine/data/custom.json';

export async function GET() {
  return new Response(
    JSON.stringify({
      classic: tonesClassic,
      modern: tonesModern,
      custom: custom.tones || {},
    }),
    {
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    }
  );
}
