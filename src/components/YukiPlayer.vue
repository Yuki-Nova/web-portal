<template>
  <!--
    站内音乐播放器（网易云歌单）。
    ─ 折叠态：左下角一枚朱砂小钮，风格对齐右下角的阅读印章与抽诗签。
      放左下角是因为右下角已被占用：首页抽诗签 z-60、文章页阅读印章 z-40。
    ─ 展开态：纸卡面板，曲目来自构建期生成的 /playlist.json，首次展开时才 fetch。
    ─ 出声：官方 outchain 播放器 iframe。**该 iframe 不在本组件模板里** ——
      它由脚本挂到 <html> 下（见 ensureFrame 注释），这是换页不断播的唯一可行做法。

    项目禁止 <Teleport>（AGENTS.md 硬规则五），本组件用就地 fixed 定位；
    本组件挂在 BaseLayout 的 body 末尾，祖先没有 transform / filter / backdrop-filter。
  -->
  <button
    type="button"
    class="yuki-player__trigger"
    :class="{ 'is-active': open, 'is-playing': !!current }"
    :aria-expanded="open"
    aria-label="打开站内音乐播放器"
    @click="toggle"
  >
    <span class="yuki-player__glyph" aria-hidden="true">乐</span>
  </button>

  <section
    v-if="open"
    ref="panelRef"
    class="paper-card yuki-player__panel"
    role="dialog"
    aria-modal="false"
    aria-label="站内音乐播放器"
  >
    <header class="yuki-player__head">
      <span class="yuki-player__dot" aria-hidden="true"></span>
      <span class="yuki-player__title">{{ playlist ? playlist.name : '音乐' }}</span>
      <button
        v-if="current"
        type="button"
        class="yuki-player__act"
        title="停止播放"
        aria-label="停止播放"
        @click="stop"
      >
        停
      </button>
      <button
        type="button"
        class="yuki-player__act"
        title="收起播放器"
        aria-label="收起播放器"
        @click="close"
      >
        ×
      </button>
    </header>

    <p v-if="loading" class="yuki-player__state">正在载入歌单…</p>
    <p v-else-if="error" class="yuki-player__state">{{ error }}</p>
    <ol v-else class="yuki-player__tracks">
      <li v-for="(track, index) in tracks" :key="track.id">
        <!-- VIP（fee=1）：站内 iframe 属第三方上下文，拿不到登录 Cookie，
             只能在新标签页（顶层）用官方页面播放，故这里是 <a> 而不是 <button> -->
        <a
          v-if="track.fee === 1"
          class="yuki-player__track"
          :class="{ 'is-current': current && current.id === track.id }"
          :href="songUrl(track)"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`在网易云打开 ${track.name}`"
          @click="onVipClick(track)"
        >
          <span class="yuki-player__idx">{{ index + 1 }}</span>
          <span class="yuki-player__meta">
            <span class="yuki-player__name">{{ track.name }}</span>
            <span class="yuki-player__artist">{{ track.artist }}</span>
          </span>
          <span class="yuki-player__vip" title="需网易云会员；在顶层新标签页播放">VIP</span>
          <span class="yuki-player__ext" aria-hidden="true">↗</span>
          <span class="yuki-player__dur">{{ formatDuration(track.duration) }}</span>
        </a>
        <button
          v-else
          type="button"
          class="yuki-player__track"
          :class="{ 'is-current': current && current.id === track.id }"
          :aria-current="current && current.id === track.id ? 'true' : undefined"
          @click="play(track)"
        >
          <span class="yuki-player__idx">{{ index + 1 }}</span>
          <span class="yuki-player__meta">
            <span class="yuki-player__name">{{ track.name }}</span>
            <span class="yuki-player__artist">{{ track.artist }}</span>
          </span>
          <span class="yuki-player__dur">{{ formatDuration(track.duration) }}</span>
        </button>
      </li>
    </ol>

    <!-- iframe 的几何占位：真实的官方播放器由脚本 fixed 覆盖在此区域之上 -->
    <div ref="slotRef" class="yuki-player__slot">
      <span v-if="!current" class="yuki-player__hint">点上方曲目播放</span>
      <span v-else-if="current.fee === 1" class="yuki-player__hint">VIP 曲目已在新标签页打开</span>
    </div>

    <p v-if="notice" class="yuki-player__notice">{{ notice }}</p>

    <p class="yuki-player__tip">
      标 VIP 的行点击会在新标签页打开网易云歌曲页：浏览器不把登录 Cookie 送进本站嵌的第三方
      iframe，页面内拿不到会员身份（表现为点了没反应）。
      <a v-if="playlistUrl" :href="playlistUrl" target="_blank" rel="noopener noreferrer">在网易云查看歌单 ↗</a>
    </p>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

/** iframe 的固定 id：换页重建实例时靠它接管既有播放器，避免出现第二个播放条 */
const FRAME_ID = 'yuki-player-frame';
const PLAYLIST_URL = '/playlist.json';

/**
 * 模块级缓存。ClientRouter 换页不会重新加载模块，所以换页后不必再请求一次歌单；
 * 即便本组件实例被重建（transition:persist 失效），缓存依然有效。
 */
let cachedPlaylist = null;

const open = ref(false);
const loading = ref(false);
const error = ref('');
const notice = ref('');
const playlist = ref(cachedPlaylist);
/** 当前播放曲目 */
const current = ref(null);

const playlistUrl = computed(() =>
  playlist.value && playlist.value.id ? `https://music.163.com/playlist?id=${playlist.value.id}` : ''
);

function songUrl(track) {
  return `https://music.163.com/song?id=${track.id}`;
}

const slotRef = ref(null);
/** 官方播放器 iframe，挂在 <html> 下 */
let frameEl = null;

const tracks = computed(() => (playlist.value && playlist.value.tracks) || []);

function formatDuration(ms) {
  if (!ms || ms < 0) return '--:--';
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

async function loadPlaylist() {
  if (playlist.value) return;
  loading.value = true;
  error.value = '';
  try {
    const res = await fetch(PLAYLIST_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cachedPlaylist = data;
    playlist.value = data;
  } catch (err) {
    error.value = '歌单载入失败，稍后再试';
  } finally {
    loading.value = false;
  }
}

/**
 * 取得（或创建）官方播放器 iframe。
 *
 * 为什么挂在 document.documentElement 下而不是组件模板里：
 *   ClientRouter 换页走 swapBodyElement，用的是 `document.body.replaceWith(newBody)`
 *   （astro/dist/transitions/swap-functions.js:42），整个 <body> 会被换掉；
 *   被 DOM 搬运的 iframe 会重载（实测 appendChild 前后 contentWindow 不是同一个对象），
 *   音乐必然中断。挂在 <html> 下即可完全绕开这次替换。
 *   位置由 syncFrameRect 写 inline style —— 换页时 <head> 也会被整体替换，
 *   只靠样式表会在换页瞬间丢失定位（同 AGENTS.md 坑点八）。
 */
function ensureFrame() {
  if (frameEl && frameEl.isConnected) return frameEl;

  const existing = document.getElementById(FRAME_ID);
  if (existing) {
    frameEl = existing;
    return frameEl;
  }

  const el = document.createElement('iframe');
  el.id = FRAME_ID;
  el.setAttribute('frameborder', '0');
  el.setAttribute('scrolling', 'no');
  el.setAttribute('allow', 'autoplay');
  el.setAttribute('title', '网易云音乐播放器');
  el.style.position = 'fixed';
  el.style.zIndex = '40';
  el.style.border = '0';
  el.style.borderRadius = '0';
  el.style.background = '#fff';
  el.style.display = 'none';
  document.documentElement.appendChild(el);
  frameEl = el;
  return el;
}

/** 把 iframe 对齐到模板里的占位区；面板收起或未选曲时隐藏（隐藏不销毁，播放不中断） */
function syncFrameRect() {
  const frame = frameEl;
  const slot = slotRef.value;
  if (!frame || !frame.isConnected) return;

  if (!open.value || !current.value || !slot) {
    frame.style.display = 'none';
    return;
  }

  const rect = slot.getBoundingClientRect();
  if (rect.width < 1) {
    frame.style.display = 'none';
    return;
  }
  frame.style.display = 'block';
  frame.style.left = `${Math.round(rect.left)}px`;
  frame.style.top = `${Math.round(rect.top)}px`;
  frame.style.width = `${Math.round(rect.width)}px`;
  frame.style.height = `${Math.round(rect.height)}px`;
}

function stop() {
  current.value = null;
  notice.value = '';
  if (frameEl) {
    frameEl.removeAttribute('src');
    frameEl.removeAttribute('data-song-id');
    frameEl.style.display = 'none';
  }
}

/**
 * VIP（fee=1）曲目：
 * 站内 iframe 属第三方上下文，浏览器不会把 SameSite=Lax 的 MUSIC_U 登录 Cookie
 * 发给 iframe 里的请求，页面内无论是否登录都拿不到会员身份 —— 表现就是点了没反应。
 * 因此 VIP 行是 <a target="_blank">，由顶层页面播放；这里只负责选中态与提示。
 */
function onVipClick(track) {
  if (frameEl) {
    frameEl.removeAttribute('src');
    frameEl.removeAttribute('data-song-id');
    frameEl.style.display = 'none';
  }
  current.value = track;
  notice.value = 'VIP 曲目已在新标签页打开：站内嵌播放器拿不到网易云登录态，需在那里点按播放（浏览器登录会员后即生效）。';
}

function play(track) {
  notice.value = '';
  current.value = track;
  const frame = ensureFrame();
  const songId = String(track.id);
  // 同一首歌不重设 src，避免无谓重载打断播放
  if (frame.dataset.songId !== songId) {
    frame.dataset.songId = songId;
    frame.src = `https://music.163.com/outchain/player?type=2&id=${songId}&auto=1&height=66`;
  }
  nextTick(syncFrameRect);
}

function toggle() {
  open.value = !open.value;
}

function close() {
  open.value = false;
}

function onViewportChange() {
  if (open.value) syncFrameRect();
}

function onKeydown(event) {
  if (event.key === 'Escape' && open.value) open.value = false;
}

watch(open, async (isOpen) => {
  if (isOpen) {
    loadPlaylist();
    await nextTick();
  }
  syncFrameRect();
});

watch(current, async () => {
  await nextTick();
  syncFrameRect();
});

onMounted(() => {
  window.addEventListener('resize', onViewportChange);
  document.addEventListener('keydown', onKeydown);

  // transition:persist 失效时本实例会被重建，此时接管既有 iframe 并恢复曲目状态
  const existing = document.getElementById(FRAME_ID);
  if (existing) {
    frameEl = existing;
    const songId = existing.dataset.songId;
    if (songId) {
      if (!playlist.value) playlist.value = cachedPlaylist;
      const matched = tracks.value.find((t) => String(t.id) === songId);
      if (matched) {
        open.value = true;
        current.value = matched;
      }
    }
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onViewportChange);
  document.removeEventListener('keydown', onKeydown);
  // 刻意不销毁 iframe：换页卸载组件时销毁它会直接掐断正在播放的音乐
});
</script>

<style scoped>
/* ── 折叠态触发钮：与阅读印章同款宣纸印章 ── */
.yuki-player__trigger {
  position: fixed;
  left: 1.25rem;
  bottom: 1.5rem;
  z-index: 40;
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-seal-border);
  border-radius: 6px;
  background-color: var(--color-surface);
  box-shadow: var(--shadow-paper);
  cursor: pointer;
  transition: border-color 0.2s ease;
}

@media (min-width: 640px) {
  .yuki-player__trigger {
    left: 1.75rem;
    bottom: 2rem;
  }
}

.yuki-player__trigger:hover {
  border-color: var(--color-seal);
}

.yuki-player__trigger:focus-visible {
  outline: 1px solid var(--color-seal);
  outline-offset: 2px;
}

/* 正在播放：钮右上角一枚朱砂小点 */
.yuki-player__trigger.is-playing::after {
  content: '';
  position: absolute;
  top: 5px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--color-seal);
}

.yuki-player__glyph {
  font-family: var(--font-serif);
  font-size: 20px;
  line-height: 1;
  font-weight: 600;
  color: var(--color-seal);
  user-select: none;
}

/* ── 展开态面板 ── */
.yuki-player__panel {
  position: fixed;
  left: 1.25rem;
  bottom: 5.25rem;
  z-index: 40;
  width: min(320px, calc(100vw - 2.5rem));
  /* 矮视口（如手机横屏）下不能让面板顶出屏幕 */
  max-height: calc(100vh - 7rem);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* 只做透明度过渡：位移/缩放会改变占位区 rect，导致 iframe 对不齐 */
  animation: yuki-player-fade 0.18s ease;
}

@media (min-width: 640px) {
  .yuki-player__panel {
    left: 1.75rem;
    bottom: 6rem;
  }
}

@keyframes yuki-player-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

.yuki-player__head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 0.6rem 0.55rem 0.7rem;
  border-bottom: 1px solid var(--color-border);
  font-size: 13px;
  color: var(--color-ink);
}

.yuki-player__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--color-seal);
  flex: none;
}

.yuki-player__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-serif);
}

.yuki-player__act {
  flex: none;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--color-ink-muted);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.yuki-player__act:hover {
  background-color: var(--color-seal-soft);
  color: var(--color-seal);
}

.yuki-player__state {
  margin: 0;
  padding: 1rem 0.7rem;
  font-size: 12.5px;
  color: var(--color-ink-muted);
  text-align: center;
}

.yuki-player__tracks {
  list-style: none;
  margin: 0;
  padding: 0.2rem 0;
  /* flex:1 + min-height:0 让列表在面板被 max-height 限制时优先收缩，
     而不是把底部的播放条与提示挤出可视区 */
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(46vh, 300px);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.yuki-player__track {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.34rem 0.7rem;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: var(--color-ink-muted);
}

.yuki-player__track:hover {
  background-color: var(--color-seal-soft);
}

.yuki-player__track {
  text-decoration: none;
  color: inherit;
}

.yuki-player__ext {
  flex: none;
  font-size: 10px;
  color: var(--color-seal);
}

.yuki-player__track.is-current {
  color: var(--color-seal);
  background-color: var(--color-seal-soft);
}

.yuki-player__track.is-current .yuki-player__name {
  color: var(--color-seal);
}

.yuki-player__idx {
  flex: none;
  width: 1.6em;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-ink-faint);
}

.yuki-player__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.yuki-player__name {
  font-size: 12.5px;
  color: var(--color-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.yuki-player__artist {
  font-size: 11px;
  color: var(--color-ink-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.yuki-player__dur {
  flex: none;
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--color-ink-faint);
}

/* VIP 曲目（网易云 fee=1）：未登录访客播不了。只做标记、不做过滤 ——
   同一浏览器里登录过网易云的访客（含会员）能正常播放，灰掉反而误导。 */
.yuki-player__vip {
  flex: none;
  padding: 0 3px;
  border: 1px solid var(--color-seal-border);
  border-radius: 3px;
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 1.5;
  color: var(--color-seal);
}

/* iframe 占位区：真实播放器 fixed 覆盖其上 */
.yuki-player__slot {
  position: relative;
  height: 66px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-top: 1px solid var(--color-border);
  background-color: var(--color-surface);
}

.yuki-player__hint {
  font-size: 12px;
  color: var(--color-ink-faint);
}

.yuki-player__tip {
  flex: none;
  margin: 0;
  padding: 0.4rem 0.7rem 0.5rem;
  font-size: 11px;
  line-height: 1.4;
  color: var(--color-ink-faint);
  border-top: 1px solid var(--color-border-subtle);
}

.yuki-player__tip code {
  font-family: var(--font-mono);
  font-size: 10px;
}

.yuki-player__tip a {
  color: var(--color-seal);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.yuki-player__notice {
  flex: none;
  margin: 0;
  padding: 0.4rem 0.7rem;
  font-size: 11px;
  line-height: 1.45;
  color: var(--color-seal);
  background-color: var(--color-seal-soft);
  border-top: 1px solid var(--color-border-subtle);
}

@media (prefers-reduced-motion: reduce) {
  .yuki-player__trigger {
    transition: none;
  }
  .yuki-player__panel {
    animation: none;
  }
}
</style>
