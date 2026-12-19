<template>
  <!--
    Task 5.1 随风碎雪粒子层。
    呼应站名 Yuki：全屏 fixed 背景 canvas，z-0 且 pointer-events 全关，
    正文（main / footer 的 relative z-10）压在其上，文字永远在雪之上。
    不接管鼠标事件，不遮挡任何可点击元素。
  -->
  <canvas ref="canvasEl" class="yuki-snow" aria-hidden="true"></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import {
  REDUCED_MOTION_QUERY,
  createRafLoop,
  fitCanvas,
  prefersReducedMotion,
  themeKey,
  watchMedia,
} from '../scripts/motion.js';
import { snowEnabled, subscribeSnow } from '../scripts/snow-state.js';

/** 三层景深柔焦微雪：远景 16 + 中景 13 + 近景柔焦微光 5 = 34 */
const LAYER_SPECS = [
  { count: 16, rMin: 3.0, rMax: 5.0, vyMin: 0.14, vyMax: 0.24, drift: 0.18, alphaMin: 0.35, alphaMax: 0.58, windFactor: 0.45 },
  { count: 13, rMin: 5.5, rMax: 8.5, vyMin: 0.26, vyMax: 0.42, drift: 0.32, alphaMin: 0.45, alphaMax: 0.72, windFactor: 0.85 },
  { count: 5, rMin: 11.0, rMax: 16.0, vyMin: 0.42, vyMax: 0.62, drift: 0.46, alphaMin: 0.32, alphaMax: 0.52, windFactor: 1.25 },
];
const TOTAL_FLAKES = LAYER_SPECS.reduce((sum, s) => sum + s.count, 0);
/** 指针扰动半径（px） */
const WIND_RADIUS = 110;
/** 扰动强度系数 */
const WIND_STRENGTH = 0.72;
/** 60fps 的基准帧间隔（ms）：位移与衰减按等效帧数换算，保证高刷屏观感一致 */
const BASE_FRAME_MS = 1000 / 60;

const canvasEl = ref(null);

let ctx = null;
let loop = null;
let flakes = [];
let spriteTheme = null;
let sprites = [];
let unsubscribeSnow = null;
let running = false;
/** 上一帧时间戳（把速度换算成与刷新率无关的量） */
let lastFrameAt = 0;

/** 指针状态：位置 + 速度（用于「快速掠过」的推挤） */
const pointer = { x: -999, y: -999, vx: 0, vy: 0, has: false, lastX: 0, lastY: 0 };

/** 浏览器实测断言用的调试引用（对象引用保持不变，只更新字段） */
const debug = { active: false, count: 0, mode: 'light', sampleX: 0, sampleY: 0 };

/** 预渲染离屏 radial-gradient 精灵：昼间霜青微霰，夜间暖银松雪，零硬描边 */
function buildSprite(size, stops) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return off;
  const half = size / 2;
  const grad = octx.createRadialGradient(half, half, 0, half, half, half);
  stops.forEach(([pos, color]) => grad.addColorStop(pos, color));
  octx.fillStyle = grad;
  octx.fillRect(0, 0, size, size);
  return off;
}

function refreshSprites() {
  const mode = themeKey() === 'dark' ? 'dark' : 'light';
  spriteTheme = mode;
  debug.mode = mode;

  if (mode === 'dark') {
    // 夜间：温润的暖银松雪，带柔和光晕
    sprites = [
      buildSprite(24, [
        [0, 'rgba(236, 232, 220, 0.72)'],
        [0.35, 'rgba(236, 232, 220, 0.24)'],
        [1, 'rgba(236, 232, 220, 0)'],
      ]),
      buildSprite(32, [
        [0, 'rgba(236, 232, 220, 0.85)'],
        [0.32, 'rgba(236, 232, 220, 0.28)'],
        [1, 'rgba(236, 232, 220, 0)'],
      ]),
      buildSprite(48, [
        [0, 'rgba(236, 232, 220, 0.68)'],
        [0.28, 'rgba(236, 232, 220, 0.22)'],
        [0.65, 'rgba(143, 176, 208, 0.08)'],
        [1, 'rgba(236, 232, 220, 0)'],
      ]),
    ];
  } else {
    // 昼间：柔和的霜青微霰，如同窗光里轻轻浮动的细尘
    sprites = [
      buildSprite(24, [
        [0, 'rgba(39, 73, 109, 0.18)'],
        [0.45, 'rgba(39, 73, 109, 0.06)'],
        [1, 'rgba(39, 73, 109, 0)'],
      ]),
      buildSprite(32, [
        [0, 'rgba(39, 73, 109, 0.22)'],
        [0.4, 'rgba(39, 73, 109, 0.08)'],
        [1, 'rgba(39, 73, 109, 0)'],
      ]),
      buildSprite(48, [
        [0, 'rgba(39, 73, 109, 0.16)'],
        [0.35, 'rgba(39, 73, 109, 0.055)'],
        [1, 'rgba(39, 73, 109, 0)'],
      ]),
    ];
  }
}

function createFlake(layer, width, height, randomY = true) {
  const spec = LAYER_SPECS[layer];
  const radius = spec.rMin + Math.random() * (spec.rMax - spec.rMin);
  return {
    layer,
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -radius * 2,
    r: radius,
    vy: spec.vyMin + Math.random() * (spec.vyMax - spec.vyMin),
    phase: Math.random() * Math.PI * 2,
    shimmerPhase: Math.random() * Math.PI * 2,
    shimmerSpeed: 0.7 + Math.random() * 0.9,
    driftAmp: spec.drift * (0.6 + Math.random() * 0.8),
    baseAlpha: spec.alphaMin + Math.random() * (spec.alphaMax - spec.alphaMin),
    windFactor: spec.windFactor,
    vx: 0,
  };
}

function initFlakes(width, height) {
  const list = [];
  LAYER_SPECS.forEach((spec, layer) => {
    for (let i = 0; i < spec.count; i += 1) {
      list.push(createFlake(layer, width, height, true));
    }
  });
  return list;
}

function step(now) {
  const canvas = canvasEl.value;
  if (!ctx || !canvas) return;

  const width = window.innerWidth;
  const height = window.innerHeight;

  const currentTheme = themeKey() === 'dark' ? 'dark' : 'light';
  if (spriteTheme !== currentTheme || !sprites.length) refreshSprites();

  ctx.clearRect(0, 0, width, height);

  const seconds = now / 1000;
  const dt = lastFrameAt ? Math.min(now - lastFrameAt, 64) : BASE_FRAME_MS;
  lastFrameAt = now;
  const frames = dt / BASE_FRAME_MS;

  pointer.vx *= Math.pow(0.9, frames);
  pointer.vy *= Math.pow(0.9, frames);

  for (let i = 0; i < flakes.length; i += 1) {
    const flake = flakes[i];

    // 自然下落 + 柔和正弦漂移（近景更大、更快，营造景深视差）
    flake.y += flake.vy * frames;
    flake.x += Math.sin(seconds * 0.45 + flake.phase) * flake.driftAmp * frames;

    // 指针微风扰动
    if (pointer.has) {
      const dx = flake.x - pointer.x;
      const dy = flake.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance < WIND_RADIUS && distance > 0.001) {
        const falloff = 1 - distance / WIND_RADIUS;
        const speed = Math.hypot(pointer.vx, pointer.vy);
        flake.vx +=
          (dx / distance) * falloff * WIND_STRENGTH * flake.windFactor * (0.4 + speed * 0.09) * frames;
        flake.y += (dy / distance) * falloff * 0.25 * flake.windFactor * frames;
      }
    }

    flake.x += flake.vx * frames;
    flake.vx *= Math.pow(0.94, frames);

    // 出界回场
    if (flake.y - flake.r > height) {
      flake.y = -flake.r * 2;
      flake.x = Math.random() * width;
      flake.vx = 0;
    }
    if (flake.x < -flake.r * 2) flake.x = width + flake.r * 2;
    else if (flake.x > width + flake.r * 2) flake.x = -flake.r * 2;

    // 轻柔呼吸明暗
    const shimmer = 0.78 + 0.22 * Math.sin(seconds * flake.shimmerSpeed + flake.shimmerPhase);
    const sprite = sprites[flake.layer];
    const size = flake.r * 2;

    ctx.globalAlpha = Math.max(0, Math.min(1, flake.baseAlpha * shimmer));
    ctx.drawImage(sprite, flake.x - flake.r, flake.y - flake.r, size, size);
  }

  ctx.globalAlpha = 1;

  debug.count = TOTAL_FLAKES;
  if (flakes[0]) {
    debug.sampleX = Math.round(flakes[0].x);
    debug.sampleY = Math.round(flakes[0].y);
  }
}

function onPointerMove(event) {
  if (event.pointerType === 'touch') return;

  if (pointer.has) {
    pointer.vx = event.clientX - pointer.lastX;
    pointer.vy = event.clientY - pointer.lastY;
  }
  pointer.lastX = event.clientX;
  pointer.lastY = event.clientY;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.has = true;
}

function onPointerGone() {
  pointer.has = false;
}

function onResize() {
  const canvas = canvasEl.value;
  if (!canvas) return;
  ctx = fitCanvas(canvas);
  const width = window.innerWidth;
  const height = window.innerHeight;
  flakes.forEach((flake) => {
    flake.x = Math.min(flake.x, width);
    flake.y = Math.min(flake.y, height);
  });
}

function start() {
  if (running) return;
  if (!snowEnabled() || prefersReducedMotion()) {
    debug.active = false;
    return;
  }

  const canvas = canvasEl.value;
  if (!canvas) return;

  refreshSprites();
  ctx = fitCanvas(canvas);

  if (!flakes.length) {
    flakes = initFlakes(window.innerWidth, window.innerHeight);
  }

  if (!loop) loop = createRafLoop(step);
  running = true;
  debug.active = true;
  debug.count = TOTAL_FLAKES;
  loop.start();
}

function stop() {
  running = false;
  debug.active = false;
  if (loop) loop.stop();

  const canvas = canvasEl.value;
  if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

onMounted(() => {
  window.__shiroSnow = debug;

  start();

  unsubscribeSnow = subscribeSnow((enabled) => {
    if (enabled) start();
    else stop();
  });

  watchMedia(REDUCED_MOTION_QUERY, () => {
    if (prefersReducedMotion()) stop();
    else start();
  });

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerGone);
  window.addEventListener('resize', onResize);
});

onBeforeUnmount(() => {
  if (unsubscribeSnow) unsubscribeSnow();
  window.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('pointerleave', onPointerGone);
  window.removeEventListener('resize', onResize);
  if (loop) loop.dispose();
  loop = null;
  running = false;
});
</script>

<style scoped>
.yuki-snow {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .yuki-snow {
    display: none;
  }
}
</style>
