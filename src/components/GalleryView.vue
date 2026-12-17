<template>
  <div class="space-y-6">
    <!-- 顶部筛选与同步控制 -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <button
          v-for="cat in availableCategories"
          :key="cat"
          type="button"
          @click="selectCategory(cat)"
          class="px-3 py-1.5 rounded-[var(--r-pill)] border transition-colors cursor-pointer whitespace-nowrap"
          :class="
            activeCategory === cat
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
              : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-strong)]'
          "
        >
          <span>{{ cat }}</span>
          <sup class="tabular text-[10px] ml-1 opacity-75">{{ getCategoryCount(cat) }}</sup>
        </button>
      </div>

      <div class="flex items-center gap-2.5 self-end md:self-auto text-xs flex-shrink-0">
        <button
          type="button"
          @click="adminMode = !adminMode"
          class="px-2.5 py-1.5 rounded-[var(--r-md)] border transition-colors cursor-pointer"
          :class="adminMode ? 'border-[var(--seal-border)] bg-[var(--seal-soft)] text-[var(--seal-text)]' : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)]'"
          title="切换管理员编辑控件"
        >
          {{ adminMode ? '管理态' : '管理' }}
        </button>

        <button
          type="button"
          @click="fetchLiveImages({ silent: false })"
          :disabled="syncing"
          class="wenku-btn wenku-btn-secondary min-h-[32px] px-2.5 py-1 text-xs"
          title="从阿里云 OSS 实时获取最新图片清单"
        >
          <span :class="{ 'inline-block animate-spin': syncing }" aria-hidden="true">↻</span>
          <span>{{ syncing ? '同步中…' : '实时同步' }}</span>
        </button>

        <span class="tabular text-[var(--muted)]">
          {{ loading ? '载入中…' : `${filteredImages.length} 幅` }}
        </span>
      </div>
    </div>

    <!-- 提示条 -->
    <div
      v-if="toastMessage"
      role="status"
      aria-live="polite"
      class="fixed bottom-6 right-6 z-[70] px-4 py-2.5 rounded-[var(--r-md)] border text-xs shadow-[var(--shadow-card)]"
      :class="
        toastType === 'error'
          ? 'bg-[var(--surface)] border-[var(--seal)] text-[var(--seal-text)]'
          : 'bg-[var(--inverse-bg)] border-[var(--inverse-bg)] text-[var(--inverse-text)]'
      "
    >
      {{ toastMessage }}
    </div>

    <!-- 骨架屏 -->
    <div v-if="loading" class="masonry-grid" aria-label="正在装载影廊">
      <div
        v-for="n in 12"
        :key="n"
        class="masonry-item mb-3.5 rounded-[var(--r-md)] bg-[var(--surface-2)] border border-[var(--line)] animate-pulse"
        :style="{ height: `${180 + (n % 3) * 65}px` }"
      ></div>
    </div>

    <!-- 载入失败 -->
    <div v-else-if="loadError" class="astro-card py-16 text-center space-y-2">
      <p class="text-sm text-[var(--seal-text)] m-0">影廊快照加载失败：{{ loadError }}</p>
      <p class="text-xs text-[var(--muted)] m-0">可点击右上角「实时同步」直接连接服务。</p>
    </div>

    <!-- 空态 -->
    <div v-else-if="filteredImages.length === 0" class="astro-card py-16 text-center text-sm text-[var(--muted)]">
      当前分类下暂无影像作品
    </div>

    <!-- 原比例瀑布流画廊（彻底避免 4:3 裁切砍头） -->
    <div v-else class="masonry-grid">
      <figure
        v-for="(img, idx) in paginatedImages"
        :key="img.key"
        tabindex="0"
        role="button"
        :aria-label="`查看大图：${img.name}`"
        class="masonry-item group m-0 mb-3.5 relative overflow-hidden rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        :class="{ 'min-h-[180px]': !img.loaded && !img.loadFailed }"
        @click="openLightbox(idx)"
        @keydown.enter.prevent="openLightbox(idx)"
        @keydown.space.prevent="openLightbox(idx)"
      >
        <img
          v-if="!img.loadFailed"
          :src="thumbUrlFor(img)"
          :alt="img.name"
          :loading="idx < 12 ? 'eager' : 'lazy'"
          decoding="async"
          class="w-full h-auto block opacity-0 transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.02]"
          @load="onThumbLoad($event, img)"
          @error="onThumbError(img)"
        />
        <div
          v-else
          class="aspect-[4/3] w-full grid place-items-center px-3 text-center text-xs text-[var(--muted)] bg-[var(--surface-2)]"
        >
          图片暂无法加载
        </div>

        <!-- 悬停浮现轻量化策展标签（不常驻堆砌生肉文件名） -->
        <figcaption class="pointer-events-none absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/75 via-black/35 to-transparent flex items-end justify-between gap-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200">
          <span class="text-[11px] text-white/95 truncate">
            {{ img.category || '未分类' }}
          </span>
          <span class="text-[10px] tabular text-white/70 flex-shrink-0">
            No.{{ String((currentPage - 1) * pageSize + idx + 1).padStart(3, '0') }}
          </span>
        </figcaption>
      </figure>
    </div>

    <!-- 分页 -->
    <nav v-if="totalPages > 1" class="flex items-center justify-center gap-4 mt-10 text-xs" aria-label="影廊分页">
      <button
        type="button"
        :disabled="currentPage === 1"
        @click="goPage(currentPage - 1)"
        class="min-h-[36px] max-[720px]:min-h-[44px] px-3.5 rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface)] transition-colors"
        :class="currentPage === 1 ? 'text-[var(--muted)] opacity-40 cursor-not-allowed' : 'text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer'"
      >
        ‹ 上页
      </button>
      <span class="tabular text-[var(--muted)]">{{ currentPage }} / {{ totalPages }}</span>
      <button
        type="button"
        :disabled="currentPage === totalPages"
        @click="goPage(currentPage + 1)"
        class="min-h-[36px] max-[720px]:min-h-[44px] px-3.5 rounded-[var(--r-md)] border border-[var(--line)] bg-[var(--surface)] transition-colors"
        :class="currentPage === totalPages ? 'text-[var(--muted)] opacity-40 cursor-not-allowed' : 'text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer'"
      >
        下页 ›
      </button>
    </nav>

    <!-- 沉浸暗房灯箱（就地 fixed，禁 Teleport） -->
    <div
      v-if="lightboxOpen && currentImage"
      ref="lightboxRef"
      class="fixed inset-0 z-[50] bg-[#040710]/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="影像大图预览"
      tabindex="-1"
      @click.self="closeLightbox"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <!-- 顶部栏 -->
      <div class="flex items-center justify-between gap-3 text-white/85 text-xs">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="tabular text-white/65 flex-shrink-0">{{ activeIndex + 1 }} / {{ filteredImages.length }}</span>
          <span class="text-white/30" aria-hidden="true">·</span>
          <span class="px-2 py-0.5 rounded-[var(--r-pill)] bg-white/10 text-[#5eead4] flex-shrink-0">
            {{ currentImage.category || '未分类' }}
          </span>
          <span class="tabular text-white/60 truncate hidden sm:inline">{{ currentImage.name }}</span>
        </div>

        <div class="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            @click="copyMarkdown(currentImage)"
            class="px-2.5 py-1.5 rounded-[var(--r-md)] border border-white/20 hover:border-white/55 text-white text-xs transition-colors cursor-pointer"
          >
            {{ copied ? '已复制' : 'Markdown' }}
          </button>
          <a
            :href="currentImage.url"
            target="_blank"
            rel="noopener noreferrer"
            class="px-2.5 py-1.5 rounded-[var(--r-md)] border border-white/20 hover:border-white/55 text-white text-xs no-underline transition-colors"
          >
            原图 ↗
          </a>
          <button
            type="button"
            @click="closeLightbox"
            class="px-2.5 py-1.5 rounded-[var(--r-md)] border border-white/20 hover:border-white/55 text-white text-xs transition-colors cursor-pointer"
            aria-label="关闭灯箱"
          >
            关闭 · Esc
          </button>
        </div>
      </div>

      <!-- 主画幅 -->
      <div class="relative flex-1 flex items-center justify-center my-3 min-h-0 overflow-hidden" @click.self="closeLightbox">
        <button
          type="button"
          @click="prevImage"
          class="absolute left-2 sm:left-4 z-10 w-11 h-11 rounded-[var(--r-pill)] bg-black/55 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center text-xl transition-colors cursor-pointer"
          aria-label="上一张"
        >
          ‹
        </button>

        <img
          :src="displayedLightboxSrc"
          :alt="currentImage.name"
          class="max-h-[76vh] max-w-[92vw] sm:max-w-[85vw] object-contain rounded-[var(--r-sm)] shadow-2xl"
          @error="onThumbError(currentImage)"
        />

        <button
          type="button"
          @click="nextImage"
          class="absolute right-2 sm:right-4 z-10 w-11 h-11 rounded-[var(--r-pill)] bg-black/55 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center text-xl transition-colors cursor-pointer"
          aria-label="下一张"
        >
          ›
        </button>
      </div>

      <!-- 底部栏：普通访客看坐标，管理态才展开分类/删除 -->
      <div class="flex flex-col sm:flex-row items-center justify-between gap-3 text-white/75 text-xs border-t border-white/10 pt-3">
        <div class="tabular text-[11px] text-white/55 truncate max-w-full">
          {{ currentImage.name }}
          <span v-if="currentImage.time"> · {{ String(currentImage.time).slice(0, 10) }}</span>
        </div>

        <div v-if="adminMode" class="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          <label for="gallery-cat-input" class="text-white/55 text-xs flex-shrink-0">分类：</label>
          <input
            id="gallery-cat-input"
            list="gallery-cat-suggestions"
            type="text"
            v-model="editCategoryText"
            placeholder="输入或选择分类"
            class="px-2.5 py-1 rounded-[var(--r-sm)] bg-white/10 border border-white/25 text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#5eead4] w-36"
          />
          <datalist id="gallery-cat-suggestions">
            <option v-for="c in existingCategoryNames" :key="c" :value="c" />
          </datalist>
          <button
            type="button"
            @click="saveCategory"
            :disabled="savingCategory"
            class="px-3 py-1 rounded-[var(--r-sm)] border border-[#5eead4]/50 text-[#5eead4] hover:bg-[#5eead4]/15 text-xs transition-colors cursor-pointer"
          >
            {{ savingCategory ? '保存中…' : '保存分类' }}
          </button>

          <template v-if="!deleteArmed">
            <button
              type="button"
              @click="deleteArmed = true"
              class="px-2.5 py-1 rounded-[var(--r-sm)] border border-[#f06449]/60 text-[#ff7b63] hover:bg-[#f06449]/15 text-xs transition-colors cursor-pointer"
            >
              删除
            </button>
          </template>
          <template v-else>
            <button
              type="button"
              @click="executeDelete"
              :disabled="deleting"
              class="px-2.5 py-1 rounded-[var(--r-sm)] bg-[#f06449] text-white text-xs font-medium cursor-pointer"
            >
              {{ deleting ? '删除中…' : '确认永久删除' }}
            </button>
            <button
              type="button"
              @click="deleteArmed = false"
              class="px-2 py-1 text-white/70 hover:text-white text-xs cursor-pointer"
            >
              取消
            </button>
          </template>
        </div>

        <span v-else class="tabular text-[11px] text-white/45 hidden sm:inline">
          ← → 翻阅 · Esc 退出
        </span>
      </div>
    </div>

    <!-- 管理员口令弹窗（就地 fixed） -->
    <div
      v-if="authModalOpen"
      class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="管理员鉴权"
      @click.self="cancelAuth"
    >
      <div class="p-6 max-w-sm w-full rounded-[var(--r-lg)] bg-[var(--surface)] border border-[var(--line-strong)] shadow-[var(--shadow-float)]">
        <h3 class="text-base font-serif font-semibold text-[var(--text)] mb-2 m-0">
          管理员鉴权
        </h3>
        <p class="text-xs text-[var(--muted)] mb-4 m-0 leading-relaxed">
          修改分类或删除 OSS 图片需要验证管理口令。
        </p>

        <label for="gallery-admin-pwd" class="block text-xs text-[var(--muted)] mb-1.5">口令</label>
        <input
          id="gallery-admin-pwd"
          ref="authInputRef"
          type="password"
          v-model="adminPasswordInput"
          placeholder="请输入管理员口令"
          @keydown.enter="submitAuth"
          @keydown.esc="cancelAuth"
          class="w-full px-3 py-2 rounded-[var(--r-md)] text-sm border border-[var(--line)] bg-[var(--surface-2)] text-[var(--text)] mb-4 focus:outline-none focus:border-[var(--accent)]"
        />

        <div class="flex items-center justify-end gap-2 text-xs">
          <button type="button" @click="cancelAuth" class="wenku-btn wenku-btn-ghost">
            取消
          </button>
          <button type="button" @click="submitAuth" class="wenku-btn wenku-btn-primary">
            验证并执行
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';

const OSS_THUMB_SUFFIX = '?x-oss-process=image/auto-orient,1/resize,w_640/quality,q_75/format,webp';
const OSS_LARGE_SUFFIX = '?x-oss-process=image/auto-orient,1/resize,w_1280/quality,q_80/format,webp';

const allImages = ref([]);
const loading = ref(true);
const loadError = ref(null);
const activeCategory = ref('全部');
const currentPage = ref(1);
const pageSize = 24;

const adminMode = ref(false);
const deleteArmed = ref(false);

const lightboxOpen = ref(false);
const activeIndex = ref(0);
const loadedLargeSrc = ref('');
const copied = ref(false);
const lightboxRef = ref(null);
let lastFocusedEl = null;
let touchStartX = 0;

const editCategoryText = ref('');
const savingCategory = ref(false);
const deleting = ref(false);
const syncing = ref(false);

const authModalOpen = ref(false);
const authInputRef = ref(null);
const adminPasswordInput = ref('');
const pendingAction = ref(null);

const toastMessage = ref('');
const toastType = ref('success');
let toastTimer = 0;

function showToast(msg, type = 'success') {
  toastMessage.value = msg;
  toastType.value = type;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastMessage.value = '';
  }, 2800);
}

// 统一 gallery-token，一次性兼容读取旧 gallery_token
function getAuthToken() {
  try {
    const tok = localStorage.getItem('gallery-token');
    if (tok) return tok;
    const legacy = localStorage.getItem('gallery_token');
    if (legacy) {
      localStorage.setItem('gallery-token', legacy);
      localStorage.removeItem('gallery_token');
      return legacy;
    }
  } catch (e) {}
  return '';
}

function setAuthToken(tok) {
  try {
    if (tok) localStorage.setItem('gallery-token', tok);
    else {
      localStorage.removeItem('gallery-token');
      localStorage.removeItem('gallery_token');
    }
  } catch (e) {}
}

function isOversized(img) {
  return !img || img.thumb === img.url;
}

function thumbUrlFor(img) {
  if (!img) return '';
  if (isOversized(img)) return img.url;
  if (img.url && !img.url.includes('?')) return `${img.url}${OSS_THUMB_SUFFIX}`;
  return img.thumb || img.url;
}

function largeUrlFor(img) {
  if (!img?.url) return '';
  if (img.url.includes('?') || isOversized(img)) return img.url;
  return `${img.url}${OSS_LARGE_SUFFIX}`;
}

function onThumbLoad(e, img) {
  if (img) img.loaded = true;
  e?.target?.classList?.remove('opacity-0');
}

function onThumbError(img) {
  if (!img) return;
  if (img.thumb && img.thumb !== img.url) {
    img.thumb = img.url;
  } else {
    img.loadFailed = true;
  }
}

async function loadGallerySnapshot() {
  loading.value = true;
  loadError.value = null;
  try {
    const res = await fetch('/gallery.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('数据格式异常');
    allImages.value = data;
  } catch (err) {
    loadError.value = err.message;
  } finally {
    loading.value = false;
  }
}

const fetchLiveImages = async ({ silent = false } = {}) => {
  syncing.value = true;
  try {
    const res = await fetch('/api/images');
    if (res.ok) {
      const data = await res.json();
      if (data.ok && Array.isArray(data.images)) {
        allImages.value = data.images;
        if (!silent) showToast(`已同步 ${data.images.length} 幅影像`);
      } else if (!silent) {
        showToast('服务端返回数据格式异常（当前展示静态快照）', 'error');
      }
    } else if (!silent) {
      showToast('实时接口暂不可达，当前展示静态快照', 'error');
    }
  } catch (e) {
    if (!silent) showToast('实时同步失败，当前展示静态快照', 'error');
  } finally {
    syncing.value = false;
  }
};

const availableCategories = computed(() => {
  const counts = new Map();
  for (const img of allImages.value) {
    const cat = img.category || '未分类';
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  const list = Array.from(counts.keys()).sort((a, b) => {
    if (a === '未分类') return 1;
    if (b === '未分类') return -1;
    return (counts.get(b) || 0) - (counts.get(a) || 0);
  });
  return ['全部', ...list];
});

const existingCategoryNames = computed(() =>
  availableCategories.value.filter((c) => c !== '全部' && c !== '未分类')
);

const getCategoryCount = (cat) => {
  if (cat === '全部') return allImages.value.length;
  return allImages.value.filter((img) => (img.category || '未分类') === cat).length;
};

const selectCategory = (cat) => {
  activeCategory.value = cat;
  currentPage.value = 1;
  try {
    const url = new URL(window.location.href);
    if (cat === '全部') url.searchParams.delete('cat');
    else url.searchParams.set('cat', cat);
    window.history.replaceState({}, '', url);
  } catch (e) {}
};

const filteredImages = computed(() => {
  if (activeCategory.value === '全部') return allImages.value;
  return allImages.value.filter((img) => (img.category || '未分类') === activeCategory.value);
});

const totalPages = computed(() => Math.ceil(filteredImages.value.length / pageSize) || 1);

const paginatedImages = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return filteredImages.value.slice(start, start + pageSize);
});

const goPage = (p) => {
  if (p < 1 || p > totalPages.value) return;
  currentPage.value = p;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const currentImage = computed(() => filteredImages.value[activeIndex.value] || null);

const displayedLightboxSrc = computed(() => {
  if (!currentImage.value) return '';
  const large = largeUrlFor(currentImage.value);
  if (loadedLargeSrc.value === large) return large;
  return thumbUrlFor(currentImage.value) || large;
});

function preloadLargeAndNeighbors(idx) {
  const list = filteredImages.value;
  const img = list[idx];
  if (!img) return;
  const targetLarge = largeUrlFor(img);
  const loader = new Image();
  loader.onload = () => {
    if (currentImage.value?.key === img.key) {
      loadedLargeSrc.value = targetLarge;
    }
  };
  loader.onerror = () => {
    if (currentImage.value?.key === img.key && img.url && targetLarge !== img.url) {
      img.thumb = img.url;
    }
  };
  loader.src = targetLarge;

  for (const offset of [-1, 1]) {
    const nIdx = (idx + offset + list.length) % list.length;
    const neighbor = list[nIdx];
    // 绝不静默预载 >20MiB 原图，避免移动网络瞬间消耗数十 MB
    if (neighbor && neighbor.key !== img.key && !isOversized(neighbor)) {
      const pre = new Image();
      pre.src = largeUrlFor(neighbor);
    }
  }
}

watch(currentImage, (newImg) => {
  deleteArmed.value = false;
  if (newImg) {
    editCategoryText.value = newImg.category || '';
    if (lightboxOpen.value) {
      loadedLargeSrc.value = '';
      preloadLargeAndNeighbors(activeIndex.value);
    }
  }
});

const openLightbox = (pageIdx) => {
  lastFocusedEl = document.activeElement;
  const globalIdx = (currentPage.value - 1) * pageSize + pageIdx;
  activeIndex.value = globalIdx;
  editCategoryText.value = filteredImages.value[globalIdx]?.category || '';
  loadedLargeSrc.value = '';
  deleteArmed.value = false;
  lightboxOpen.value = true;
  document.body.style.overflow = 'hidden';
  preloadLargeAndNeighbors(globalIdx);
  nextTick(() => {
    lightboxRef.value?.focus();
  });
};

const closeLightbox = () => {
  lightboxOpen.value = false;
  deleteArmed.value = false;
  document.body.style.overflow = '';
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
};

const nextImage = () => {
  if (!filteredImages.value.length) return;
  activeIndex.value = (activeIndex.value + 1) % filteredImages.value.length;
};

const prevImage = () => {
  if (!filteredImages.value.length) return;
  activeIndex.value = (activeIndex.value - 1 + filteredImages.value.length) % filteredImages.value.length;
};

const copyMarkdown = async (img) => {
  if (!img) return;
  try {
    await navigator.clipboard?.writeText(`![${img.name}](${img.url})`);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 1800);
  } catch (e) {
    showToast('复制失败，请手动复制链接', 'error');
  }
};

function openAuthModal(action) {
  pendingAction.value = action;
  authModalOpen.value = true;
  nextTick(() => {
    authInputRef.value?.focus();
  });
}

function cancelAuth() {
  authModalOpen.value = false;
  pendingAction.value = null;
}

const submitAuth = async () => {
  if (!adminPasswordInput.value) return;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPasswordInput.value }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.token) {
        setAuthToken(data.token);
        authModalOpen.value = false;
        adminPasswordInput.value = '';
        showToast('鉴权通过');
        const action = pendingAction.value;
        pendingAction.value = null;
        if (action === 'saveCategory') doSaveCategory();
        else if (action === 'delete') doDelete();
        return;
      }
    }
    showToast('口令错误，鉴权未通过', 'error');
  } catch (e) {
    showToast('鉴权请求异常', 'error');
  }
};

const saveCategory = () => {
  if (!getAuthToken()) {
    openAuthModal('saveCategory');
    return;
  }
  doSaveCategory();
};

async function buildFullCategoriesMap(targetKey, targetCategory) {
  const map = {};
  try {
    const res = await fetch('/api/categories');
    if (res.ok) {
      const data = await res.json();
      if (data?.categories && typeof data.categories === 'object') {
        Object.assign(map, data.categories);
      }
    }
  } catch (e) {
    for (const img of allImages.value) {
      if (img.category && img.category !== '未分类') {
        map[img.key] = img.category;
      }
    }
  }

  if (targetCategory === '未分类') {
    delete map[targetKey];
  } else {
    map[targetKey] = targetCategory;
  }
  return map;
}

const doSaveCategory = async () => {
  if (!currentImage.value) return;
  savingCategory.value = true;
  const targetKey = currentImage.value.key;
  const newCat = editCategoryText.value.trim() || '未分类';

  try {
    // 优先尝试增量 PATCH，如遇老后端 404/405 再回落 PUT 全量替换
    let res = await fetch('/api/categories', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Token': getAuthToken(),
      },
      body: JSON.stringify({ key: targetKey, category: newCat === '未分类' ? '' : newCat }),
    });

    if (res.status === 404 || res.status === 405) {
      const fullMap = await buildFullCategoriesMap(targetKey, newCat);
      res = await fetch('/api/categories', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Token': getAuthToken(),
        },
        body: JSON.stringify({ categories: fullMap }),
      });
    }

    if (res.status === 401) {
      setAuthToken('');
      openAuthModal('saveCategory');
      return;
    }

    if (res.ok) {
      currentImage.value.category = newCat;
      showToast('分类已保存');
    } else {
      showToast('保存分类失败，请重试', 'error');
    }
  } catch (e) {
    showToast('网络请求失败', 'error');
  } finally {
    savingCategory.value = false;
  }
};

const executeDelete = () => {
  if (!currentImage.value) return;
  if (!getAuthToken()) {
    openAuthModal('delete');
    return;
  }
  doDelete();
};

const doDelete = async () => {
  if (!currentImage.value) return;
  deleting.value = true;
  const keyToDelete = currentImage.value.key;

  try {
    const res = await fetch('/api/images', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Token': getAuthToken(),
      },
      body: JSON.stringify({ objectKey: keyToDelete }),
    });

    if (res.status === 401) {
      setAuthToken('');
      openAuthModal('delete');
      return;
    }

    if (res.ok) {
      allImages.value = allImages.value.filter((img) => img.key !== keyToDelete);
      showToast('已从 OSS 删除');
      closeLightbox();
    } else {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || '删除失败', 'error');
    }
  } catch (e) {
    showToast('删除请求异常', 'error');
  } finally {
    deleting.value = false;
  }
};

const onTouchStart = (e) => {
  if (e.touches?.length === 1) touchStartX = e.touches[0].clientX;
};

const onTouchEnd = (e) => {
  if (!touchStartX || !e.changedTouches?.length) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  touchStartX = 0;
  if (Math.abs(dx) >= 40) {
    if (dx > 0) prevImage();
    else nextImage();
  }
};

const handleKeyDown = (e) => {
  if (authModalOpen.value) {
    if (e.key === 'Escape') cancelAuth();
    return;
  }
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (!lightboxOpen.value) return;
  if (e.key === 'ArrowLeft') prevImage();
  if (e.key === 'ArrowRight') nextImage();
  if (e.key === 'Escape') closeLightbox();
};

onMounted(async () => {
  window.addEventListener('keydown', handleKeyDown);
  if (getAuthToken()) adminMode.value = true;
  try {
    const params = new URLSearchParams(window.location.search);
    const urlCat = params.get('cat');
    if (urlCat) activeCategory.value = urlCat;
  } catch (e) {}
  await loadGallerySnapshot();
});

onUnmounted(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', handleKeyDown);
  window.clearTimeout(toastTimer);
});
</script>

<style scoped>
.masonry-grid {
  column-count: 2;
  column-gap: 14px;
}

@media (min-width: 640px) {
  .masonry-grid {
    column-count: 3;
  }
}

@media (min-width: 1024px) {
  .masonry-grid {
    column-count: 4;
  }
}

.masonry-item {
  break-inside: avoid;
  page-break-inside: avoid;
}
</style>
