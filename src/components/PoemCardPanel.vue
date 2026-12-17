<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-2 text-xs">
      <span class="text-[var(--muted)]">诗笺主题</span>
      <div class="inline-flex rounded-[var(--r-md)] border border-[var(--line)] p-0.5 bg-[var(--surface-2)]">
        <button
          type="button"
          class="px-2.5 py-1 rounded-[var(--r-sm)] text-xs transition-colors cursor-pointer"
          :class="cardTheme === 'dark' ? 'bg-[var(--surface)] text-[var(--accent)] font-medium' : 'text-[var(--muted)]'"
          @click="setTheme('dark')"
        >
          夜幕
        </button>
        <button
          type="button"
          class="px-2.5 py-1 rounded-[var(--r-sm)] text-xs transition-colors cursor-pointer"
          :class="cardTheme === 'light' ? 'bg-[var(--surface)] text-[var(--accent)] font-medium' : 'text-[var(--muted)]'"
          @click="setTheme('light')"
        >
          冷雪
        </button>
      </div>
    </div>

    <img
      :src="imageUrl"
      alt="笺纸卡片预览"
      class="w-full rounded-[var(--r-md)] border border-[var(--line)]"
    />
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="wenku-btn wenku-btn-primary text-xs"
        @click="download"
      >
        下载 PNG
      </button>
      <button
        type="button"
        class="wenku-btn wenku-btn-secondary text-xs"
        @click="copy"
      >
        复制图片
      </button>
      <slot name="actions" />
    </div>
    <p
      v-if="hint"
      class="text-xs"
      :class="hintError ? 'text-[var(--seal-text)]' : 'text-[var(--muted)]'"
    >
      {{ hint }}
    </p>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue';
import { renderPoemCard, canvasToPngBlob } from '../utils/poem-card.js';

const props = defineProps({
  title: { type: String, default: '' },
  groups: { type: Array, default: () => [] },
  date: { type: String, default: '' },
  tags: { type: Array, default: () => [] },
});

const cardTheme = ref('dark');
const imageUrl = ref('');
const hint = ref('');
const hintError = ref(false);
let pngBlob = null;

function drawCard() {
  return renderPoemCard(
    {
      title: props.title,
      groups: props.groups,
      date: props.date,
      tags: props.tags,
    },
    { theme: cardTheme.value }
  );
}

function generate() {
  const canvas = drawCard();
  imageUrl.value = canvas.toDataURL('image/png');
  hint.value = '';
  hintError.value = false;
  pngBlob = null;
  canvasToPngBlob(canvas)
    .then((blob) => {
      pngBlob = blob;
    })
    .catch(() => {
      pngBlob = null;
    });
}

function setTheme(theme) {
  cardTheme.value = theme;
  generate();
}

function download() {
  if (!imageUrl.value) return;
  const a = document.createElement('a');
  a.href = imageUrl.value;
  a.download = `${props.title || 'poem'}-笺纸卡片.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function copy() {
  try {
    if (!pngBlob) pngBlob = await canvasToPngBlob(drawCard());
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      throw new Error('当前浏览器不支持图片剪贴板');
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    hint.value = '已复制到剪贴板，可直接粘贴分享。';
    hintError.value = false;
  } catch (err) {
    hint.value = `复制失败（${err.message}），请改用「下载 PNG」。`;
    hintError.value = true;
  }
}

onMounted(() => {
  const cur = document.documentElement.getAttribute('data-theme');
  cardTheme.value = cur === 'light' ? 'light' : 'dark';
  generate();
});
watch(() => props.groups, generate);
watch(() => props.title, generate);
</script>
