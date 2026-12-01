/**
 * Task 2.1 / 2.2 诗笺微倾（Matte Paper Tilt · 清峻文库收敛版）
 *
 * 表现：指针在声明了 `data-tilt` 的诗笺上移动时，产生极轻（≤1.5deg）的纸面微倾；
 *       去掉塑料光泽反光，保持哑光竹纸质感。仅用于主诗笺/诗词卡。
 */
import { decorationEnabled, onPageLoad, watchDecoration } from './motion.js';

/** 最大倾斜角（度）。文库风格收敛至 1.5deg */
const MAX_TILT = 1.5;
/** 已绑定的元素 → 处理函数，便于关闭动效时精确解绑 */
const attached = new WeakMap();

/** 复位：清掉变量与跟随态，让 CSS 过渡把纸笺送回原处。 */
function reset(element) {
  element.classList.remove('is-tilting');
  element.style.removeProperty('--tilt-x');
  element.style.removeProperty('--tilt-y');
}

function attach(element) {
  if (attached.has(element)) return;

  const onMove = (event) => {
    if (event.pointerType === 'touch') return;

    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    element.style.setProperty('--tilt-y', `${((px - 0.5) * 2 * MAX_TILT).toFixed(2)}deg`);
    element.style.setProperty('--tilt-x', `${((0.5 - py) * 2 * MAX_TILT).toFixed(2)}deg`);
    element.classList.add('is-tilting');
  };

  const onLeave = () => reset(element);

  element.addEventListener('pointermove', onMove, { passive: true });
  element.addEventListener('pointerleave', onLeave);
  element.addEventListener('pointercancel', onLeave);
  element.addEventListener('blur', onLeave);

  attached.set(element, { onMove, onLeave });
}

function detach(element) {
  const handlers = attached.get(element);
  if (!handlers) return;

  element.removeEventListener('pointermove', handlers.onMove);
  element.removeEventListener('pointerleave', handlers.onLeave);
  element.removeEventListener('pointercancel', handlers.onLeave);
  element.removeEventListener('blur', handlers.onLeave);

  attached.delete(element);
  reset(element);
}

function bind() {
  const targets = document.querySelectorAll('[data-tilt]');
  targets.forEach(attach);
  window.__shiroTiltCount = targets.length; // 供浏览器实测断言
}

function unbind() {
  document.querySelectorAll('[data-tilt]').forEach(detach);
  window.__shiroTiltCount = 0;
}

onPageLoad(() => {
  if (decorationEnabled()) bind();
  else unbind();
});

// 用户中途切换系统偏好时实时生效。
// 必须拆开订阅两条媒体查询——合并写法收不到 change 事件，见 motion.js 的 watchDecoration。
watchDecoration((enabled) => {
  if (enabled) bind();
  else unbind();
});
