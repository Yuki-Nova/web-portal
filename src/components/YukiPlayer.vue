<template>
  <!--
    站内音乐播放器（网易云歌单）。
    ─ 保持 iframe 挂在 <html> 下，ClientRouter 换页不断播。
    ─ VIP（fee=1）曲目保持 <a target="_blank"> 跳转网易云播放。
  -->
  <button
    type="button"
    class="yuki-player__trigger"
    :class="{ 'is-active': open, 'is-playing': !!current }"
    :aria-expanded="open"
    aria-label="打开站内音乐播放器"
    @click="toggle"
  >
    <svg class="w-[17px] h-[17px] yuki-player__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  </button>

  <section
    v-if="open"
    ref="panelRef"
    class="yuki-player__panel astro-glass"
    role="dialog"
    aria-modal="false"
    aria-label="站内音乐播放器"
  >
    <header class="yuki-player__head">
      <span class="yuki-player__dot" aria-hidden="true"></span>
      <span class="yuki-player__title">{{ playlist ? playlist.name : '星海歌单' }}</span>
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

    <div ref="slotRef" class="yuki-player__slot">
      <span v-if="!current" class="yuki-player__hint">点选曲目开启伴奏</span>
      <span v-else-if="current.fee === 1" class="yuki-player__hint">VIP 曲目已在新标签页打开</span>
    </div>

    <p v-if="notice" class="yuki-player__notice">{{ notice }}</p>

    <p class="yuki-player__tip">
      标 VIP 曲目需会员态，点击将在新标签页播放。
      <a v-if="playlistUrl" :href="playlistUrl" target="_blank" rel="noopener noreferrer">网易云歌单 ↗</a>
    </p>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const FRAME_ID = 'yuki-player-frame';
const PLAYLIST_URL = '/playlist.json';
let cachedPlaylist = null;

const open = ref(false);
const loading = ref(false);
const error = ref('');
const notice = ref('');
const playlist = ref(cachedPlaylist);
const current = ref(null);
const slotRef = ref(null);
let frameEl = null;

const playlistUrl = computed(() =>
  playlist.value && playlist.value.id ? `https://music.163.com/playlist?id=${playlist.value.id}` : ''
);
const tracks = computed(() => (playlist.value && playlist.value.tracks) || []);

function songUrl(track) {
  return `https://music.163.com/song?id=${track.id}`;
}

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
  el.style.borderRadius = '4px';
  el.style.background = 'transparent';
  el.style.display = 'none';
  document.documentElement.appendChild(el);
  frameEl = el;
  return el;
}

function syncFrameRect() {
  const frame = frameEl;
  const slot = slotRef.value;
  if (!frame || !frame.isConnected) return;

  if (!open.value || !current.value || current.value.fee === 1 || !slot) {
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

function onVipClick(track) {
  if (frameEl) {
    frameEl.removeAttribute('src');
    frameEl.removeAttribute('data-song-id');
    frameEl.style.display = 'none';
  }
  current.value = track;
  notice.value = 'VIP 曲目已在新标签页打开。';
}

function play(track) {
  notice.value = '';
  current.value = track;
  const frame = ensureFrame();
  const songId = String(track.id);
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

function onExternalOpen() {
  open.value = true;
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
  window.addEventListener('shiro:open-player', onExternalOpen);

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
  window.removeEventListener('shiro:open-player', onExternalOpen);
});
</script>

<style scoped>
.yuki-player__trigger {
  position: fixed;
  left: 1.25rem;
  bottom: 1.5rem;
  z-index: 30;
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-pill);
  background-color: var(--surface-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: var(--shadow-card);
  color: var(--accent);
  cursor: pointer;
  transition: border-color var(--t-fast) var(--ease), transform var(--t-fast) var(--ease);
}

@media (min-width: 640px) {
  .yuki-player__trigger {
    left: 1.75rem;
    bottom: 2rem;
  }
}

.yuki-player__trigger:hover {
  border-color: var(--accent);
  transform: translateY(-2px);
}

.yuki-player__trigger.is-playing {
  color: var(--seal-text);
  border-color: var(--seal-border);
}

.yuki-player__trigger.is-playing::after {
  content: '';
  position: absolute;
  top: 7px;
  right: 7px;
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--seal);
}

.yuki-player__panel {
  position: fixed;
  left: 1.25rem;
  bottom: 5rem;
  z-index: 30;
  width: min(336px, calc(100vw - 2.5rem));
  max-height: calc(100vh - 7.5rem);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-float);
  animation: yuki-player-fade 0.18s ease;
}

@media (min-width: 640px) {
  .yuki-player__panel {
    left: 1.75rem;
    bottom: 5.75rem;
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
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  color: var(--text);
}

.yuki-player__dot {
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background-color: var(--seal);
  flex: none;
}

.yuki-player__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.yuki-player__act {
  flex: none;
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--muted);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.yuki-player__act:hover {
  background-color: var(--accent-soft);
  color: var(--accent);
}

.yuki-player__state {
  margin: 0;
  padding: 1rem 0.7rem;
  font-size: 12.5px;
  color: var(--muted);
  text-align: center;
}

.yuki-player__tracks {
  list-style: none;
  margin: 0;
  padding: 0.25rem 0;
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(44vh, 280px);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.yuki-player__track {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.42rem 0.75rem;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  text-decoration: none;
  color: inherit;
}

.yuki-player__track:hover {
  background-color: var(--accent-soft);
}

.yuki-player__ext {
  flex: none;
  font-size: 10px;
  color: var(--accent);
}

.yuki-player__track.is-current {
  color: var(--accent);
  background-color: var(--accent-soft);
}

.yuki-player__track.is-current .yuki-player__name {
  color: var(--accent);
  font-weight: 600;
}

.yuki-player__idx {
  flex: none;
  width: 1.8em;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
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
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.yuki-player__artist {
  font-size: 11px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.yuki-player__dur {
  flex: none;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}

.yuki-player__vip {
  flex: none;
  padding: 0 4px;
  border: 1px solid var(--seal-border);
  border-radius: var(--r-sm);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 1.5;
  color: var(--seal-text);
}

.yuki-player__slot {
  position: relative;
  height: 66px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-top: 1px solid var(--line);
  background-color: var(--surface-2);
}

.yuki-player__hint {
  font-size: 12px;
  color: var(--muted);
}

.yuki-player__tip {
  flex: none;
  margin: 0;
  padding: 0.45rem 0.75rem 0.55rem;
  font-size: 11px;
  line-height: 1.45;
  color: var(--muted);
  border-top: 1px solid var(--rail-soft);
}

.yuki-player__tip a {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.yuki-player__notice {
  flex: none;
  margin: 0;
  padding: 0.45rem 0.75rem;
  font-size: 11px;
  line-height: 1.45;
  color: var(--seal-text);
  background-color: var(--seal-soft);
  border-top: 1px solid var(--rail-soft);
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
