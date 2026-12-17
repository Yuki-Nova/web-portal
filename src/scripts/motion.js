/**
 * 全站交互基础设施：降级判定 + 换页生命周期 + rAF 托管（含用户启停记忆）。
 */

export const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function query(queryString) {
  try {
    return window.matchMedia(queryString);
  } catch (e) {
    return null;
  }
}

export function prefersReducedMotion() {
  const mql = query(REDUCED_MOTION_QUERY);
  return mql ? mql.matches : false;
}

export function finePointer() {
  const mql = query(FINE_POINTER_QUERY);
  return mql ? mql.matches : false;
}

export function decorationEnabled() {
  return finePointer() && !prefersReducedMotion();
}

/**
 * 订阅媒体查询变化（返回取消订阅函数，防止 View Transitions 换页泄漏）。
 * @param {string} queryString
 * @param {(matches: boolean) => void} callback
 * @returns {() => void}
 */
export function watchMedia(queryString, callback) {
  const mql = query(queryString);
  if (!mql) return () => {};
  const handler = (event) => callback(event.matches);
  callback(mql.matches);
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }
  if (typeof mql.addListener === 'function') {
    mql.addListener(handler);
    return () => mql.removeListener(handler);
  }
  return () => {};
}

export function onPageLoad(init) {
  let lastKey = null;

  const run = () => {
    const key = `${location.pathname}${location.search}`;
    if (key === lastKey) return;
    lastKey = key;
    try {
      init();
    } catch (error) {
      console.warn('[motion] 页面初始化失败：', error);
    }
  };

  document.addEventListener('astro:page-load', run);
  if (document.readyState === 'complete') run();
}

export function onBeforeSwap(callback) {
  document.addEventListener('astro:before-swap', callback);
}

const rafLoops = new Set();
let visibilityBound = false;

function bindVisibility() {
  if (visibilityBound) return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    const hidden = document.hidden;
    rafLoops.forEach((loop) => {
      if (hidden) {
        loop._pauseForHidden();
      } else {
        loop._resumeIfWanted();
      }
    });
  });
}

/**
 * 创建一个受页面可见性托管的 rAF 循环：
 * 区分「用户手动 stop()」与「页面切后台暂停」，切回前台绝不复活用户已关闭的动效。
 */
export function createRafLoop(step) {
  bindVisibility();

  let frameId = 0;
  let userWanted = false;
  let running = false;
  let disposed = false;

  const schedule = () => {
    if (disposed || !userWanted || document.hidden || running) return;
    running = true;
    frameId = requestAnimationFrame(frame);
  };

  const frame = (now) => {
    if (!userWanted || disposed || document.hidden) {
      running = false;
      frameId = 0;
      return;
    }
    try {
      step(now);
    } catch (error) {
      console.warn('[motion] 动画帧异常：', error);
    }
    frameId = requestAnimationFrame(frame);
  };

  const loop = {
    start() {
      userWanted = true;
      schedule();
    },
    stop() {
      userWanted = false;
      running = false;
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
    },
    _pauseForHidden() {
      running = false;
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
    },
    _resumeIfWanted() {
      if (userWanted) schedule();
    },
    dispose() {
      loop.stop();
      disposed = true;
      rafLoops.delete(loop);
    },
  };

  rafLoops.add(loop);
  return loop;
}

export function injectStyle(id, css) {
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = css;
  document.head.appendChild(style);
}

export function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function cssRgb(varName, alpha = 1) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  const channels = raw || '237 242 247';
  return `rgb(${channels} / ${alpha})`;
}

export function themeKey() {
  return document.documentElement.getAttribute('data-theme') || 'dark';
}

export function watchDecoration(callback) {
  const notify = () => callback(decorationEnabled());
  const unsub1 = watchMedia(FINE_POINTER_QUERY, notify);
  const unsub2 = watchMedia(REDUCED_MOTION_QUERY, notify);
  return () => {
    unsub1();
    unsub2();
  };
}
