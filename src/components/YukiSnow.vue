<template>
  <!-- 随风碎雪粒子层：fixed z-0 + pointer-events:none；三层景深、风场扰动 -->
  <canvas ref="canvasEl" class="yuki-snow" aria-hidden="true"></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import {
  REDUCED_MOTION_QUERY,
  createRafLoop,
  cssRgb,
  fitCanvas,
  prefersReducedMotion,
  themeKey,
  watchMedia,
} from '../scripts/motion.js';
import { snowEnabled, subscribeSnow } from '../scripts/snow-state.js';

const FLAKE_COUNT = 42;
const WIND_RADIUS = 108;
const WIND_STRENGTH = 0.85;
const BASE_FRAME_MS = 1000 / 60;

const canvasEl = ref(null);

let ctx = null;
let loop = null;
let flakes = [];
let palette = null;
let unsubscribeSnow = null;
let unsubscribeMotion = null;
let running = false;
let lastFrameAt = 0;

const pointer = { x: -999, y: -999, vx: 0, vy: 0, has: false, lastX: 0, lastY: 0 };
const debug = { active: false, count: 0, mode: 'dark', sampleX: 0, sampleY: 0 };

function refreshPalette() {
  const mode = themeKey();
  const dark = mode !== 'light';
  palette = dark
    ? {
        theme: mode,
        mode: 'dark',
        fill: cssRgb('--text-rgb', 0.88),
        accentFill: cssRgb('--accent-rgb', 0.55),
        stroke: null,
      }
    : {
        theme: mode,
        mode: 'light',
        fill: 'rgb(255 255 255)',
        accentFill: cssRgb('--accent-rgb', 0.35),
        stroke: cssRgb('--accent-rgb', 0.28),
      };
  debug.mode = palette.mode;
}

function createFlake(width, height, randomY = true) {
  const depth = Math.random(); // 0=远景 1=近景
  const radius = 0.65 + depth * 1.75;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -radius * 3,
    r: radius,
    vy: 0.16 + depth * 0.34,
    phase: Math.random() * Math.PI * 2,
    driftAmp: 0.18 + (1 - depth * 0.4) * 0.42,
    alpha: 0.22 + depth * 0.52,
    tintAccent: Math.random() < 0.22,
    vx: 0,
  };
}

function step(now) {
  const canvas = canvasEl.value;
  if (!ctx || !canvas) return;

  const width = window.innerWidth;
  const height = window.innerHeight;

  if (!palette || palette.theme !== themeKey()) refreshPalette();

  ctx.clearRect(0, 0, width, height);

  const seconds = now / 1000;
  const dt = lastFrameAt ? Math.min(now - lastFrameAt, 64) : BASE_FRAME_MS;
  lastFrameAt = now;
  const frames = dt / BASE_FRAME_MS;

  pointer.vx *= Math.pow(0.9, frames);
  pointer.vy *= Math.pow(0.9, frames);

  for (let i = 0; i < flakes.length; i += 1) {
    const flake = flakes[i];
    flake.y += flake.vy * frames;
    flake.x += Math.sin(seconds * 0.55 + flake.phase) * flake.driftAmp * frames;

    if (pointer.has) {
      const dx = flake.x - pointer.x;
      const dy = flake.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance < WIND_RADIUS && distance > 0.001) {
        const falloff = 1 - distance / WIND_RADIUS;
        const speed = Math.hypot(pointer.vx, pointer.vy);
        flake.vx += (dx / distance) * falloff * WIND_STRENGTH * (0.45 + speed * 0.1) * frames;
        flake.y += (dy / distance) * falloff * 0.3 * frames;
      }
    }

    flake.x += flake.vx * frames;
    flake.vx *= Math.pow(0.94, frames);

    if (flake.y - flake.r > height) {
      flake.y = -flake.r * 3;
      flake.x = Math.random() * width;
      flake.vx = 0;
    }
    if (flake.x < -4) flake.x = width + 4;
    else if (flake.x > width + 4) flake.x = -4;

    ctx.globalAlpha = flake.alpha;
    ctx.fillStyle = flake.tintAccent ? palette.accentFill : palette.fill;
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    ctx.fill();

    if (palette.stroke) {
      ctx.globalAlpha = Math.min(1, flake.alpha + 0.22);
      ctx.strokeStyle = palette.stroke;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  debug.count = flakes.length;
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

  refreshPalette();
  ctx = fitCanvas(canvas);

  if (!flakes.length) {
    flakes = Array.from({ length: FLAKE_COUNT }, () =>
      createFlake(window.innerWidth, window.innerHeight)
    );
  }

  if (!loop) loop = createRafLoop(step);
  running = true;
  lastFrameAt = 0;
  debug.active = true;
  debug.count = flakes.length;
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

  unsubscribeMotion = watchMedia(REDUCED_MOTION_QUERY, () => {
    if (prefersReducedMotion()) stop();
    else start();
  });

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerGone);
  window.addEventListener('resize', onResize);
});

onBeforeUnmount(() => {
  if (unsubscribeSnow) unsubscribeSnow();
  if (unsubscribeMotion) unsubscribeMotion();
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
