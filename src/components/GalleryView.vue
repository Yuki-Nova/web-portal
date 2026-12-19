<template>
  <div class="gallery-container">
    <!-- 顶部无框目录筛选栏 -->
    <div class="flex flex-col md:flex-row md:items-baseline justify-between gap-4 mb-7 pb-3 border-b border-[var(--line)]">
      <div class="flex flex-wrap items-baseline gap-x-5 gap-y-2 text-[13px] font-serif">
        <button
          v-for="cat in availableCategories"
          :key="cat"
          type="button"
          @click="selectCategory(cat)"
          class="pb-1.5 border-b-[1.5px] transition-colors cursor-pointer whitespace-nowrap"
          :class="
            activeCategory === cat
              ? 'text-[var(--text)] border-[var(--indigo)] font-semibold'
              : 'text-[var(--muted)] border-transparent hover:text-[var(--indigo)]'
          "
        >
          <span>{{ cat }}</span>
          <sup class="tabular text-[10px] ml-0.5 opacity-75">{{ getCategoryCount(cat) }}</sup>
        </button>
      </div>

      <div class="flex items-center gap-4 self-end md:self-auto text-xs">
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

    <!-- 提示条（z-70） -->
    <div
      v-if="toastMessage"
      role="status"
      aria-live="polite"
      class="fixed bottom-6 right-6 z-[70] px-4 py-2.5 border text-xs font-serif"
      :class="
        toastType === 'error'
          ? 'bg-[var(--surface)] border-[var(--seal)] text-[var(--seal-text)]'
          : 'bg-[var(--inverse-bg)] border-[var(--inverse-bg)] text-[var(--inverse-text)]'
      "
    >
      {{ toastMessage }}
    </div>

    <!-- 骨架屏（多列高低错落紧密占位） -->
    <div v-if="loading" class="gallery-masonry my-4" aria-label="正在装载影廊">
      <div v-for="col in columnCount" :key="col" class="gallery-col">
        <div
          v-for="row in 3"
          :key="row"
          class="w-full bg-[var(--surface-2)] animate-pulse"
          :style="{ aspectRatio: ((col + row) % 3 === 0 ? '3 / 4' : (col + row) % 3 === 1 ? '4 / 3' : '1 / 1') }"
        ></div>
      </div>
    </div>

    <!-- 载入失败 -->
    <div v-else-if="loadError" class="py-16 text-center border-t border-b border-[var(--line)] my-6 space-y-2">
      <p class="text-sm font-serif text-[var(--seal-text)] m-0">影廊快照加载失败：{{ loadError }}</p>
      <p class="text-xs text-[var(--muted)] m-0">可点击右上角「实时同步」直接尝试连接服务。</p>
    </div>

    <!-- 空态 -->
    <div v-else-if="filteredImages.length === 0" class="py-16 text-center text-sm font-serif text-[var(--muted)] border-t border-b border-[var(--line)] my-6">
      当前分类下暂无影像作品
    </div>

    <!-- 原比例紧密拼贴画墙（2px 纸缝防浅底图粘连，零裁切） -->
    <div v-else class="gallery-masonry">
      <div v-for="(colItems, colIdx) in masonryColumns" :key="colIdx" class="gallery-col">
        <figure
          v-for="item in colItems"
          :key="item.img.key"
          tabindex="0"
          role="button"
          :aria-label="`查看 ${item.img.name}`"
          class="relative m-0 group cursor-pointer overflow-hidden bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--indigo)]"
          @click="openLightbox(item.pageIdx)"
          @keydown.enter.prevent="openLightbox(item.pageIdx)"
          @keydown.space.prevent="openLightbox(item.pageIdx)"
        >
          <img
            v-if="!item.img.loadFailed"
            :src="item.img.thumb || item.img.url"
            :alt="item.img.name"
            loading="lazy"
            class="block w-full h-auto opacity-0 transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.015]"
            @load="$event.target.classList.remove('opacity-0')"
            @error="onThumbError(item.img)"
          />
          <!-- 缩略图与原图都加载失败：说明发生了什么，而不是留一个透明空框 -->
          <div
            v-else
            class="aspect-[4/3] w-full grid place-items-center px-3 text-center text-xs font-serif text-[var(--muted)]"
            role="img"
            :aria-label="item.img.name"
          >
            图片无法加载
          </div>

          <!-- 悬停/聚焦浮现底部暗渐变图注 -->
          <figcaption
            class="pointer-events-none absolute inset-x-0 bottom-0 px-2.5 pt-8 pb-2 bg-gradient-to-t from-black/75 via-black/30 to-transparent text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200"
          >
            <div class="text-xs font-serif truncate leading-snug">
              {{ item.img.name }}
            </div>
            <div class="text-[10px] tabular text-white/75 truncate mt-0.5">
              No.{{ String(item.displayNo).padStart(3, '0') }} · {{ item.img.category || '未分类' }}
            </div>
          </figcaption>
        </figure>
      </div>
    </div>

    <!-- 分页 -->
    <nav v-if="totalPages > 1" class="flex items-center justify-center gap-4 mt-12 text-xs" aria-label="影廊分页">
      <button
        type="button"
        @click="goPage(currentPage - 1)"
        :aria-disabled="currentPage === 1"
        class="min-h-[36px] max-[720px]:min-h-[44px] px-3 border border-[var(--line)] transition-colors"
        :class="currentPage === 1 ? 'text-[var(--muted)] opacity-40 cursor-not-allowed' : 'text-[var(--text)] hover:border-[var(--indigo)] hover:text-[var(--indigo)] cursor-pointer'"
      >
        ‹ 上页
      </button>
      <span class="tabular text-[var(--muted)]">{{ currentPage }} / {{ totalPages }}</span>
      <button
        type="button"
        @click="goPage(currentPage + 1)"
        :aria-disabled="currentPage === totalPages"
        class="min-h-[36px] max-[720px]:min-h-[44px] px-3 border border-[var(--line)] transition-colors"
        :class="currentPage === totalPages ? 'text-[var(--muted)] opacity-40 cursor-not-allowed' : 'text-[var(--text)] hover:border-[var(--indigo)] hover:text-[var(--indigo)] cursor-pointer'"
      >
        下页 ›
      </button>
    </nav>

    <!-- 纯黑灯箱（就地 fixed，禁 Teleport） -->
    <div
      v-if="lightboxOpen && currentImage"
      ref="lightboxRef"
      class="fixed inset-0 z-[50] bg-black flex flex-col justify-between p-4 sm:p-6 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="影像大图预览"
      tabindex="-1"
      @click.self="closeLightbox"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div class="flex items-center justify-between gap-3 text-white/85 text-xs">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="tabular text-white/65 flex-shrink-0">{{ activeIndex + 1 }} / {{ filteredImages.length }}</span>
          <span class="text-white/30" aria-hidden="true">·</span>
          <span class="font-serif truncate">{{ currentImage.name }}</span>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <button
            type="button"
            @click="adminMode = !adminMode"
            :aria-pressed="adminMode"
            class="px-2 sm:px-2.5 min-h-[36px] border text-xs font-serif transition-colors"
            :class="adminMode ? 'border-white text-white bg-white/15' : 'border-white/25 hover:border-white/60 text-white/80 hover:text-white'"
            title="切换管理控件"
          >
            管理
          </button>
          <button
            type="button"
            @click="copyMarkdown(currentImage)"
            class="px-2 sm:px-2.5 min-h-[36px] border border-white/25 hover:border-white/60 text-white text-xs font-serif transition-colors"
            title="复制 Markdown"
          >
            <template v-if="copied">已复制</template>
            <template v-else><span class="hidden sm:inline">复制 </span>MD</template>
          </button>
          <a
            :href="currentImage.url"
            target="_blank"
            rel="noopener noreferrer"
            class="px-2 sm:px-2.5 min-h-[36px] inline-flex items-center border border-white/25 hover:border-white/60 text-white text-xs font-serif no-underline transition-colors"
          >
            原图 ↗
          </a>
          <button
            type="button"
            @click="closeLightbox"
            class="px-2 sm:px-2.5 min-h-[36px] border border-white/25 hover:border-white/60 text-white text-xs font-serif transition-colors"
            aria-label="关闭灯箱"
          >
            关闭<span class="hidden sm:inline"> · Esc</span>
          </button>
        </div>
      </div>

      <div class="relative flex-1 flex items-center justify-center my-2 min-h-0 overflow-hidden">
        <button
          type="button"
          @click="prevImage"
          class="absolute left-2 sm:left-4 z-10 w-11 h-11 bg-black/60 hover:bg-black text-white border border-white/25 flex items-center justify-center text-xl transition-colors"
          aria-label="上一张"
        >
          ‹
        </button>

        <!-- 先呈缩略图，待大图预载就绪后无感替换为 1280px webp；缩略图加载失败时回退原图 -->
        <img
          :src="displayedLightboxSrc"
          :alt="currentImage.name"
          class="max-h-[75vh] max-w-[92vw] sm:max-w-[85vw] object-contain"
          @error="onThumbError(currentImage)"
        />

        <button
          type="button"
          @click="nextImage"
          class="absolute right-2 sm:right-4 z-10 w-11 h-11 bg-black/60 hover:bg-black text-white border border-white/25 flex items-center justify-center text-xl transition-colors"
          aria-label="下一张"
        >
          ›
        </button>
      </div>

      <div class="flex flex-col sm:flex-row items-center justify-between gap-3 text-white/75 text-xs font-serif border-t border-white/15 pt-3">
        <div v-if="adminMode" class="flex items-center gap-2 w-full sm:w-auto">
          <label for="gallery-cat-input" class="text-white/55 text-xs flex-shrink-0">分类：</label>
          <input
            id="gallery-cat-input"
            type="text"
            v-model="editCategoryText"
            placeholder="输入分类名"
            class="px-2.5 py-1 bg-white/10 border border-white/25 text-white text-xs placeholder-white/40 focus:outline-none focus:border-white w-36"
          />
          <button
            type="button"
            @click="saveCategory"
            :disabled="savingCategory"
            class="px-3 py-1 border border-white/35 hover:border-white text-white text-xs transition-colors"
          >
            {{ savingCategory ? '保存中…' : '保存分类' }}
          </button>
        </div>
        <div v-else class="flex items-center gap-2 text-white/65 text-xs font-serif w-full sm:w-auto">
          <span>{{ currentImage.category || '未分类' }}</span>
        </div>

        <div class="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
          <button
            v-if="adminMode"
            type="button"
            @click="confirmDelete"
            :disabled="deleting"
            class="px-2.5 py-1 border border-[#E56450]/70 text-[#FF8A7A] hover:bg-[#E56450]/20 text-xs transition-colors"
          >
            {{ deleting ? '删除中…' : '删除此图' }}
          </button>

          <span class="tabular text-[11px] text-white/45 hidden sm:inline">
            ← → 翻阅 · Esc 退出
          </span>
        </div>
      </div>
    </div>

    <!-- 管理员密码弹窗（就地 fixed，不用 window.prompt） -->
    <div
      v-if="authModalOpen"
      class="fixed inset-0 z-[60] bg-black/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="管理员鉴权"
      @click.self="cancelAuth"
    >
      <div class="p-6 max-w-sm w-full bg-[var(--surface)] border border-[var(--line-strong)]">
        <h3 class="text-base font-serif font-semibold text-[var(--text)] mb-2 m-0">
          管理员鉴权
        </h3>
        <p class="text-xs text-[var(--muted)] font-serif mb-4 m-0 leading-relaxed">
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
          class="w-full px-3 py-2 text-sm border border-[var(--line)] bg-[var(--surface-2)] text-[var(--text)] mb-4 focus:outline-none focus:border-[var(--indigo)]"
        />

        <div class="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            @click="cancelAuth"
            class="wenku-btn wenku-btn-ghost"
          >
            取消
          </button>
          <button
            type="button"
            @click="submitAuth"
            class="wenku-btn wenku-btn-primary"
          >
            验证并执行
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';

const OSS_LARGE_SUFFIX = '?x-oss-process=image/auto-orient,1/resize,w_1280/quality,q_80/format,webp';

const allImages = ref([]);
const loading = ref(true);
const loadError = ref(null);
const activeCategory = ref('全部');
const currentPage = ref(1);
const pageSize = 36;
const columnCount = ref(4);

function updateColumnCount() {
  const w = window.innerWidth;
  if (w < 640) columnCount.value = 2;
  else if (w < 1024) columnCount.value = 3;
  else if (w < 1280) columnCount.value = 4;
  else columnCount.value = 5;
}

const lightboxOpen = ref(false);
const adminMode = ref(false);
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

const getAuthToken = () => localStorage.getItem('gallery-token') || '';
const setAuthToken = (tok) => {
  if (tok) localStorage.setItem('gallery-token', tok);
  else localStorage.removeItem('gallery-token');
};

function largeUrlFor(img) {
  if (!img?.url) return '';
  if (img.url.includes('?')) return img.url;
  // 缩略图已是原图：说明这张图不能走 OSS 处理（原图超过 20 MiB 上限，或处理已失败），
  // 大图同样直接用原图，不再请求必然 400 的处理地址
  if (img.thumb === img.url) return img.url;
  return `${img.url}${OSS_LARGE_SUFFIX}`;
}

// 缩略图（OSS 处理结果）加载失败：回退原图；原图也失败则显示可见的失败态，而不是一直透明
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

// 分类排序：按数量降序，「未分类」排最后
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

const getCategoryCount = (cat) => {
  if (cat === '全部') return allImages.value.length;
  return allImages.value.filter((img) => (img.category || '未分类') === cat).length;
};

const selectCategory = (cat) => {
  activeCategory.value = cat;
  currentPage.value = 1;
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

const masonryColumns = computed(() => {
  const count = columnCount.value;
  const cols = Array.from({ length: count }, () => []);
  const startNo = (currentPage.value - 1) * pageSize;
  paginatedImages.value.forEach((img, idx) => {
    cols[idx % count].push({
      img,
      pageIdx: idx,
      displayNo: startNo + idx + 1,
    });
  });
  return cols;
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
  return currentImage.value.thumb || large;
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
  loader.src = targetLarge;

  for (const offset of [-1, 1]) {
    const nIdx = (idx + offset + list.length) % list.length;
    const neighbor = list[nIdx];
    if (neighbor && neighbor.key !== img.key) {
      const pre = new Image();
      pre.src = largeUrlFor(neighbor);
    }
  }
}

watch(currentImage, (newImg) => {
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
  lightboxOpen.value = true;
  preloadLargeAndNeighbors(globalIdx);
  nextTick(() => {
    lightboxRef.value?.focus();
  });
};

const closeLightbox = () => {
  lightboxOpen.value = false;
  adminMode.value = false;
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

// 注意：PUT /api/categories 是全量替换，必须提交整张分类表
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
    const fullMap = await buildFullCategoriesMap(targetKey, newCat);
    const res = await fetch('/api/categories', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Token': getAuthToken(),
      },
      body: JSON.stringify({ categories: fullMap }),
    });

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

const confirmDelete = () => {
  if (!currentImage.value) return;
  if (!confirm(`确定要从阿里云 OSS 永久删除「${currentImage.value.name}」吗？此操作不可撤销。`)) {
    return;
  }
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
  updateColumnCount();
  window.addEventListener('resize', updateColumnCount, { passive: true });
  window.addEventListener('keydown', handleKeyDown);
  await loadGallerySnapshot();
  fetchLiveImages({ silent: true });
});

onUnmounted(() => {
  window.removeEventListener('resize', updateColumnCount);
  window.removeEventListener('keydown', handleKeyDown);
  window.clearTimeout(toastTimer);
});
</script>

<style scoped>
.gallery-masonry {
  --gallery-gap: 2px;
  display: flex;
  gap: var(--gallery-gap);
  align-items: flex-start;
}

.gallery-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--gallery-gap);
}
</style>
