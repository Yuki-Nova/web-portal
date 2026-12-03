# 交接文档 · yukinova.top 三站前端重写（雪墨朱丝 × 韵书铅印）

> **读者**：负责重写前端的工程师或 AI（Gemini）。你没有参与之前的讨论，本文档自包含。
> **生成**：2026-12-01，由站点主人委托的架构评审会话产出。
> **配套文件**（同目录）：`TODO.md`（分阶段工作清单与完成定义）、`tokens.css`（可直接使用的令牌）、`ref/`（界面参考图）。
> **位置提醒**：本目录在工作区根目录 `D:\DSH\coding\Website\frontend-redesign\`，**不属于任何一个 git 仓库**。开工前把它拷进你所在的仓库（建议 `web-portal/docs/frontend-redesign/`），或在提示词里整份附上。
>
> **状态（2026-12-02 收尾签收）**：本文档已执行完毕，三站重写于 2026-12-01 随仓库提交（web-portal `bbdbd98`、bookswich `c3a840a`、my-oss-gallery `dbb0252`）。最终设计定案为**「清峻文库派」**（清峻文库 × 雪竹铅印）——原「雪墨朱丝 × 韵书铅印」两方向合并为单模式体系，取舍过程见 `TODO.md` 决策记录；实现令牌以 `web-portal/src/styles/tokens.css` 为准。**本文档的 §6（必须保留的功能）与 §7（数据与接口契约）仍然有效**，可当作契约参考继续使用；其余章节作为设计决策的历史依据保留。

## 0. 先读这十条

1. **换皮不换骨**：重写全部界面层；不改后端逻辑、不改接口形状、不改 URL。
2. **三个站点，一个设计系统，两种版式模式**：雪墨朱丝（`data-mode="ink"`，全局默认）与韵书铅印（`data-mode="book"`，阅读态）。
3. 令牌在 `tokens.css`，所有对比度已按 WCAG 2.1 AA 验算。调色前重新验算，不要凭肉眼。
4. **界面无彩**：只有「朱」与「冰」两种彩色，其余颜色来自作品（诗词的朱批、插画本身）。
5. **朱只做线、印、大字**；小于大字阈值的文字用 `--seal-text`；朱不做按钮填充。
6. 主题偏好沿用 `localStorage['shiro-theme']`，值是 `'dark'` / `'light'`。**不要换键名或取值**，否则老访客的偏好失效。
7. 生成型数据文件禁止手改（§8.3）。
8. 既有功能全部保留。§6 是逐条验收的清单，不是参考。
9. 可访问性与性能是验收项，不是加分项（§9、§10）。
10. 拿不准的事在 §11，先问站点主人，不要自行发明。

## 1. 一页摘要

**站点主人**：yuki（GitHub: Yuki-Nova）。域名 `yukinova.top`。品牌即「雪」（yuki）——雪、夜、墨、朱印是全站的身份来源。

**三个工程**：

| 站点 | 仓库目录 | 作用 | 技术 | 访问路径 |
|---|---|---|---|---|
| 门户 | `web-portal/` | 诗词、填词案头、影廊（即现有导航里的「相册」，路径 `/images`）、归档 | Astro 5 静态生成 + Vue 3 岛 | `https://yukinova.top/` |
| 相册服务 | `my-oss-gallery/` | 影廊的数据接口 + 一份独立的静态相册页 | Node + Express + EJS | `/api/*`；自有页面部署在 GitHub Pages |
| bookswich | `bookswich/` | 教材 PDF → 结构化 Markdown | Vue 3 + Vite（前端）/ FastAPI（后端） | `https://bookswich.yukinova.top` |

**使用者**：站点主人自己、朋友、被搜索或分享带来的读者、诗词与插画同好。全站中文。

**每个站点的唯一任务**：

- 门户：让来访者在十秒内读到一首诗、看到一张画，并感到「这个人有品位」。
- bookswich：把一本教材 PDF 稳妥地变成能进 Obsidian 的 Markdown，并让使用者看清每一步的状态与错误。
- 相册：让画被看到。

**为什么重写**：现有三套样式是同一个想法（纸 + 墨 + 朱红）的三次漂移——朱红有三个值、字体有三套栈，颜色只是刷在表面的色调，没有任何结构是从内容里长出来的。新设计要把内容本身的结构（格律、韵书、词牌、竖排、朱丝栏）变成版式。

## 2. 内容事实（设计必须贴合的东西）

- **诗词**：81 篇（诗 48、词 29、诗词 3）。体裁以七绝（24）、七律（21）、词（31）为主，另有五律、古体。文章源在 `web-portal/src/content/blog/*.md`，frontmatter 只有 `title`、`date`、`categories`、`tags`。
- **填词引擎**：可逐字判平仄、判韵脚、校验押韵（支持转韵）、提示多音字。内置 8 种诗律模板（五绝/七绝/五律/七律 × 仄起/平起），153 个词牌（含 36 个多体词牌），三套韵书（中华新韵 14 部、平水韵 105 部、词林正韵 19 部）。
- **插画**：353 张（png/jpg/jpeg/webp），全部在阿里云 OSS。分类：未分类 91、初音🥰 68、经行地 62、反月雅士 53、终末地 39、漫游 29、pixiv 11。分类名由站点主人在界面上维护，会出现 emoji。
- **音乐**：网易云歌单 138 首（`fee` 为 1 的是 VIP 曲目，站内无法播放）。
- **教材**：使用者的大学教材（如《医药应用概率统计》），几百页的扫描或排版 PDF。

## 3. 两个方向与分配

| 方向 | 一句话 | 标志元素 | 用在哪 |
|---|---|---|---|
| **雪墨朱丝** `ink` | 夜为底，雪为字，朱只作「栏」与「印」 | 朱丝栏格线、竖排诗卡、雪印 | 全局外壳、首页、诗词墙、影廊、填词案头、bookswich 全部界面、相册自有页 |
| **韵书铅印** `book` | 把阅读页做成一部韵书 | 界行、中文序号索引、红色眉批 | 文章详情页、归档/分类/标签索引页；「眉批」这种反馈形式借给填词案头 |

两种模式共用同一套组件、字号阶梯、间距与层级；差异只在令牌（颜色、字体、圆角）和少量形态（竖排/横排、界行、序号）。

**主题**：一个开关驱动一切。`dark` 时 ink 是雪夜、book 是墨纸（夜读）；`light` 时 ink 是雪霁、book 是竹纸。首次访问跟随系统，之后记住选择。

**参考图**（用系统字体临时代替，插画是占位色块）：

- `ref/01-xue-mo-zhu-si-night.png` 雪墨朱丝 · 雪夜：诗词墙、填词案头、影廊、bookswich 工作台
- `ref/02-xue-mo-zhu-si-day.png` 雪墨朱丝 · 雪霁
- `ref/03-yun-shu-qian-yin.png` 韵书铅印

## 4. 设计系统

### 4.1 令牌

完整文件见 `tokens.css`。约定：

```
<html data-theme="dark|light">      主题；沿用旧约定，属性缺失视为 light
<body  data-mode="ink|book">       版式模式
```

| 类别 | 令牌 | 说明 |
|---|---|---|
| 面 | `--bg` `--surface` `--surface-2` | 三层中性面，无阴影，靠 1px 线分层 |
| 字 | `--text` `--muted` | 雪/霜（ink·夜）、墨/霜（ink·日）、字/淡墨（book） |
| 线 | `--line` `--line-strong` | 中性细线 |
| 栏 | `--rail` `--rail-soft` | 朱丝栏（ink）/ 界行（book） |
| 朱 | `--seal` `--seal-text` `--seal-soft` | `--seal` 用于线、印、大字；`--seal-text` 用于小字 |
| 冰/靛 | `--ice` `--indigo` | 链接、焦点、多音字；book 模式的 `--indigo` 另用于序号与结构 |
| 反色 | `--inverse-bg` `--inverse-text` | 主按钮填充 |
| 状态 | `--ok` `--warn` `--danger` `--info` | 只用于状态，不做装饰 |
| 引擎 | `--tone-*` | 平/仄/可/韵/出律/多音/未收录，见 §5.4 |

### 4.2 字体

| 角色 | 字体 | 授权 | 用于 |
|---|---|---|---|
| 诗正文 | 霞鹜文楷 LXGW WenKai | OFL | 诗词正文、眉批、竖排诗卡 |
| 标题（ink） | 思源宋体 Noto Serif SC 700/900 | OFL | 页面标题、诗题、词牌名 |
| 标题与界面（book） | 朱雀仿宋 Zhuque Fangsong | OFL | 阅读页标题、正文、索引页界面 |
| 界面（ink） | 思源黑体 Noto Sans SC 400/500 | OFL | 导航、按钮、表格、工作台 |
| 数据 | 更纱等宽 Sarasa Mono SC（或 JetBrains Mono + 系统中文等宽） | OFL | 行号、页码、读数、日期 |

规则：

- **自托管**子集包（中文按 `unicode-range` 分片），`font-display: swap`，只预加载首屏用到的分片。不要直连 `fonts.googleapis.com`——站点面向大陆访客，不稳定。
- 每个角色都保留系统兜底栈（`tokens.css` 已写）。
- 字号阶梯见 `tokens.css`（12 / 14 / 16 / 18 / 20 / 24 / 32 / 40 / 56）。中文正文不小于 16px，注释不小于 12px。
- 诗词正文 20px、行高 1.9、字距 0.06em；诗题字距 0.3em（末字去掉右侧字距，保持居中）。

### 4.3 颜色纪律与对比度

以下为已验算的对比度（WCAG 2.1）。改动任何色值都必须重新验算。

| 前景 | 背景 | 比值 | 用途 |
|---|---|---|---|
| 雪 `#EEF1F4` | 夜 `#0F1216` | 16.6 | 正文 |
| 霜 `#9AA6B2` | 夜 | 7.6 | 次要文字 |
| 朱 `#D8432F` | 夜 | 4.26 | **只做线、印、大字（≥ 24px 或 ≥ 18.66px 粗体）** |
| 朱字 `#E56450` | 夜 / 夜面二 | 5.61 / 4.72 | 小字 |
| 冰 `#7FB0D0` | 夜 | 8.07 | 链接、焦点、多音 |
| 墨 `#14181D` | 雪霁 `#F4F6F8` | 16.5 | 正文 |
| 霜 `#5F6B78` | 雪霁 | 5.02 | 次要文字 |
| 朱 `#C8402F` | 雪霁 | 4.58 | 线、印、大字 |
| 朱字 `#B5322A` | 雪霁 | 5.61 | 小字 |
| 冰 `#1D6488` | 雪霁 | 6.00 | 链接、焦点 |
| 墨 `#1C1E22` | 竹纸 `#F1F3EE` | 14.9 | 正文 |
| 淡墨 `#5B6470` | 竹纸 | 5.37 | 次要文字（**不要用 `#6B7280`，只有 4.33**） |
| 靛 `#27496D` | 竹纸 | 8.32 | 结构、链接、序号 |
| 朱 `#B5322A` | 竹纸 | 5.57 | 眉批、序号、印 |
| 字 `#E6E4DC` | 墨纸 `#14161A` | 14.2 | 夜读正文 |
| 朱 `#E56450` | 墨纸面 `#1B1E24` | 4.99 | 夜读眉批 |

### 4.4 栅格与版心

- 单列盒式版心：阅读 `44rem`、首页 `65rem`、宽页 `75rem`；左右留白 `--gutter`（24px，≤720px 时 16px）。
- 宽页内部 12 栏，栏距 24px。不要做通栏满溢布局。
- 最小支持宽度 360px，任何页面不得出现横向滚动。

### 4.5 组件清单

所有组件都写在两种模式下都能用的形式：只引用令牌，不写死颜色。

| 组件 | 规格 |
|---|---|
| 导航栏 | 高 56px（移动 48px），`--surface` 底 + 1px `--line`；不用毛玻璃。品牌 = 18px 朱底方印「雪」+ 词标（标题字体）。当前项 1px 下划线（ink 朱 / book 靛）。导航不加 emoji |
| 页脚 | 一行：版权 · RSS · 公安备案 · ICP。备案原样照搬现有 `Footer.astro` |
| 按钮 | 主 = `--inverse-bg` 填充；次 = 1px `--seal` 描边 + `--seal-text` 字；幽灵 = 无边框 `--muted` 字。高 36px（触屏 44px），圆角 `--r-md` |
| 输入 / 选择 | `--surface-2` 底、1px `--line`；聚焦换 `--ice` 1px + 焦点环；标签在上方 14px `--muted` |
| 筛选标签 | 胶囊，1px `--line`，`--muted` 字；选中 = `--text` 字 + `--seal` 边（ink）/ `--indigo` 字（book）。分类名里的 emoji 原样显示 |
| 面板 | `--surface` 底、1px `--line`；需要强调时改用朱丝栏双线框（`.rail-frame`，见 `tokens.css`） |
| 竖排诗卡 | `.poem-vertical`；最多 5 列；标题为最右列；双线朱丝栏框；左下角落款 |
| 界行 | `.verse-ruled`：行高与格距一致，格线 `--rail-soft`；**只用于诗行，不用于散文段落** |
| 眉批 | 页眉处朱字批注（楷体），底部 1px `--rail`；每条可点击跳到对应行 |
| 词谱格 | 逐格 11px 方格，格线 `--rail`；平 = 实心 `--text`，仄 = 空心，可平可仄 = 半透明，韵脚 = `--seal-soft` 底 + `--seal` 边 |
| 状态点 / 量表 | 点 6px；量表 = 3px 轨道 + `--seal` 填充，读数用等宽字体。**只在确有数量时出现** |
| 浮层 | 灯箱、对话框、抽屉、提示一律 `position: fixed` 就地渲染；**Astro 岛内禁止 `<Teleport>`**（会破坏宿主 DOM） |
| 灯箱 | 纯黑底（不随主题）；焦点锁定；Esc 关闭；← → 切换；触屏滑动 |
| 分页 | 「‹ 1 / 15 ›」等宽数字；禁用态用 `aria-disabled` |
| 空状态 / 错误态 | 说明发生了什么、下一步做什么；不道歉、不含糊 |
| 骨架屏 | 仅影廊缩略图与 PDF 页使用 |

层级：导航 20、吸顶 30、浮层 50、提示 60、通知 70。`main` 与 `footer` 永远不加 `z-index`。

### 4.6 动效

- 时长 120 / 200 / 320ms，缓动 `cubic-bezier(.2,.8,.2,1)`。
- `prefers-reduced-motion` 时时长归零，雪花默认关闭。
- 身份动效只保留**雪**：≤ 38 个粒子、指针风场、按帧间隔换算位移、标签页隐藏时暂停。
- 其余装饰动效（纸面倾斜、印章涟漪、墨迹光标）**建议移除**——待站点主人确认（§11）。
- 竖排诗卡换页：淡入 200ms + 位移 8px；不做 3D 翻转。

### 4.7 图标

线性图标，1.5px 描边，18px；用内联 SVG 雪碧图或 tree-shaken 的 lucide。不引入第二套 UI 组件库或动画库。

## 5. 逐页规格

### 5.1 全局外壳（门户）

```
┌───────────────────────────────────────────────────────────────┐
│ [雪] yuki's stop    首页 诗词 填词 相册 分类 标签 归档   ⌕  主题  雪 │ 56px
├───────────────────────────────────────────────────────────────┤
│                                                               │
│   main（不加 z-index）                                         │
│                                                               │
├───────────────────────────────────────────────────────────────┤
│ © yuki · RSS · 公安备案 · ICP                                   │
└───────────────────────────────────────────────────────────────┘
   播放器：底部胶囊，展开为歌单面板     搜索：⌘K 居中浮层     阅读印章：滚动 > 120px 出现
```

### 5.2 门户 · 首页 `/`（ink）

```
┌───────────────────────────────┬───────────────────────────────┐
│ ┌ 双线朱丝栏 ───────────────┐ │ 五言绝句                        │
│ │ 标  千  万  孤  独        │ │ 12 / 81                        │
│ │ 题  山  径  舟  钓        │ │ ─────────────────────────────  │
│ │ 江  鸟  人  蓑  寒        │ │ 填词案头       词牌 153 · 韵书 3 │
│ │ 雪  飞  踪  笠  江        │ │ 影廊           353 张            │
│ │     绝  。  翁  ，        │ │ 归档           诗 48 · 词 29     │
│ │  —— 柳宗元    雪 。       │ │                                │
│ └───────────────────────────┘ │ [复制] [读全文]  ‹ ›            │
│                               │ [▶ 歌单 · 138 首]               │
└───────────────────────────────┴───────────────────────────────┘
```

- 左 7/12：竖排「今日一签」。内容来自 `src/data/poem-quotes.json`（81 条 `{title, quote}`），构建期按 title 映射到真实文章 id。← → 换签，最多重试 8 次避免与上一签重复。
- 右 5/12：序号、三个入口（行式，悬停时左侧出现 1px 朱线）、播放器。
- ≤ 900px：诗卡在上，入口在下。

### 5.3 门户 · 诗词墙 `/poems`（ink）

- 单卡轮播，一次只呈现一首。数据 `src/data/poetry-wall.json`（81 条，`content` 是 HTML：`<p>` + `<br>`）。
- 筛选：体裁 `全部 / 诗 / 词 / 诗词`；标签 `全部 / 七绝 / 七律 / 五律 / 词`。
- 诗卡：竖排，≤ 5 列，超出按列换幅（规则沿用 `src/utils/poem-card.js` 的 10 列分幅思路）。诗中的图片显示为缩略图，点击进灯箱；外链图片加载失败时显示「外链暂不可达」占位。
- 操作：复制（格式 `《标题》\n\n正文\n\n—— yuki's stop`）、导出诗笺（canvas 竖排 PNG，下载或复制到剪贴板；无 `ClipboardItem` 时提示改用下载）、读全文（跳文章页）。
- 键盘 ← → 换诗，触屏滑动，Esc 关灯箱。
- **slug 只能用构建期由 `post.id` 覆写后的值**（`src/pages/poems/index.astro` 现有逻辑）。禁止从文件名或标题推导——历史上因此产生过 39/81 的死链。

### 5.4 门户 · 文章详情 `/posts/[slug]`（book，韵书铅印）

```
┌ 竹纸 ───────────────────────────────────────────────────────┐
│ 眉批栏（朱字；仅在确有内容时出现，见 §11 第 4 条）              │
│ ┌ 界行 ─────────────────────────────────────────────────┐   │
│ │          水 龙 吟 · 过 建 康 赏 心 亭                   │   │ 仿宋 32px，字距 0.3em
│ │          词 · 2026-10-04 · 阅读 1 分钟                  │   │ 淡墨 14px
│ │                                                        │   │
│ │   更经秋雨连阴，雾迷烟冷风声碎。                          │   │ 楷体 20px，行高 1.9
│ │   ……                                                   │   │ 最宽 36em
│ └────────────────────────────────────────────────────────┘   │
│ 目次（h2/h3 ≥ 3 条时显示；≥ 1024px 贴左侧，否则收进顶部折叠）    │
│ 分类：词    标签：词                                            │
│ ← 更早一篇                                      更新一篇 →     │
└──────────────────────────────────────────────────────────────┘
```

- 版心 `44rem`；正文 `.verse-ruled`，散文段落不加格线。
- 目次、分类/标签链接、上一篇（更早）/下一篇（更新）都必须保留。
- 导出诗笺入口（复用 `src/utils/poem-card.js`：`splitPoemGroups(post.body)`）。
- 阅读印章：滚动超过 120px 出现在右下，朱底方章，点击回顶；`prefers-reduced-motion` 时直接跳转。

### 5.5 门户 · 归档 / 分类 / 标签（book，韵书铅印）

- **归档** `/archives`、`/archives/2`…：按年分「卷」，每行 `日期（等宽）  标题（楷）  体裁`；每页 20 篇；无日期的归入「早期」。
- **分类索引** `/categories`、**标签索引** `/tags`：两栏清单，`名称 ─ 篇数`，悬停靛色下划线。空分类归「未分类」，空标签归「未标记」。
- **分类/标签详情** `/categories/[cat]`、`/tags/[tag]`：每页 20 篇。
- 索引页的序号用中文数字（一、二、三），因为这里序号本身就是「韵书」的隐喻；其他页面不要用编号装饰。
- 分页组件全站统一。

### 5.6 门户 · 搜索、404、重定向（ink）

- 搜索浮层：输入框置顶，结果 15 条以内，标题命中高亮。评分不变：标题 10、分类/标签 5、正文 1。
- 404：朱印「迷」+「此路无雪」+ 返回首页 / 打开搜索。
- `/blog` → `/poems`：保留跳转页（静态产物）与 sitemap 过滤。

### 5.7 门户 · 影廊 `/images`（ink）

```
┌───────────────────────────────────────────────────────────────┐
│ [全部 353] [初音🥰 68] [经行地 62] [反月雅士 53] [终末地 39] …  [实时同步] │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ │
│ │    │ │    │ │    │ │    │ │    │ │    │ │    │ │    │ │    │ │ 缩略图 w_600 webp
│ └────┘ └────┘ └────┘ └────┘ └────┘ └────┘ └────┘ └────┘ └────┘ │ 4:3 裁切，懒加载
│ ┌────┐ ┌────┐ ┌────┐ …                                         │
│ └────┘ └────┘ └────┘                          ‹ 1 / 15 ›         │
└───────────────────────────────────────────────────────────────┘
```

- 网格 `repeat(auto-fill, minmax(220px, 1fr))`，间距 12px；每页 24 张；缩略图 `aspect-ratio: 4/3; object-fit: cover; loading="lazy"`；悬停轻微放大 1.02 并显示文件名。
- 数据：进页先取 `/gallery.json`（静态快照，立即可见），再**静默**请求 `/api/images`；失败不提示。只有用户点「实时同步」才报告错误，并注明当前展示的是快照。
- 筛选标签由数据里的分类动态生成，按数量降序，「未分类」排最后。
- 灯箱：纯黑底；先显示缩略图，预载大图（`?x-oss-process=image/auto-orient,1/resize,w_1280/quality,q_80/format,webp`）后替换；预取相邻各一张；键盘 ← → Esc；触屏滑动（阈值 40px）；「原图」新标签打开；复制 Markdown `![](url)`。
- 管理（需密码）：输入密码 → `POST /api/auth/login` → token 存 `localStorage['gallery-token']`；之后请求带 `X-Auth-Token`。可改分类（**注意 `PUT /api/categories` 是全量替换**，要提交整张表）、删除图片（原生 `confirm` 或等价确认框）。401 时清 token、重新询问密码并**自动重放刚才的操作**。
- 用模态框输密码，不要用 `window.prompt`。

### 5.8 门户 · 填词案头 `/poetry`（ink + 眉批）

```
┌ 词牌 [虞美人 ▾]   双调五十六字 · 词林正韵   变体 [正体][变体一]   韵书 [自动 ▾] ┐
├──────────────────────────────────────────────┬──────────────────────────┤
│ 眉批  第 2 句「少」属第八部，与基准韵部…（朱字）│ 词谱（逐格）                │
│ ┌────┬─────────────────────────────────────┐ │ 中仄中平中仄仄（换）          │
│ │ 1  │ 春花秋月何时了，                      │ │ 中平中仄平平仄（叶）          │
│ │ 2  │ 往事知多少。                          │ │ …                          │
│ │ 3  │ 小楼昨夜又东风，                      │ │ 韵段  仄 · 第八部            │
│ │ 4  │ 故国不堪回首月明中。                   │ │ 多音  1                     │
│ └────┴─────────────────────────────────────┘ │ [复制] [导出诗笺]            │
│ 28 字 · 出律 0 · 出韵 0 · 多音 1                │                              │
└──────────────────────────────────────────────┴──────────────────────────┘
 词牌说明（别名、字数、注释、例词）      韵书速查（右侧抽屉）     草稿已自动保存 · 清空
```

- **编辑器**：透明 `<textarea>` 叠在高亮层上（逐字 `span`），光标颜色 `--ice`。输入法组合期间不触发分析，`compositionend` 才提交。行号栏显示行号，出错的行加朱点。
- **逐字标记**（颜色 + 形状，缺一不可）：

| 状态 | 颜色 | 形状 |
|---|---|---|
| 平 | `--tone-ping` | 无 |
| 仄 | `--tone-ze` | 无 |
| 可平可仄 | `--tone-ke` 55% | 无 |
| 韵脚 | `--tone-rhyme` | 字底 2px 短线 |
| 出律 | `--tone-error` | 波浪下划线 + 行号朱点 + 眉批 |
| 多音 | `--tone-multi` | 点状下划线，点击出候选 |
| 未收录 | `--tone-unknown` | 虚线方框 + 右上「?」 |

- **眉批**：引擎的错误以朱字批注列在编辑区上方，每条「第 N 句「字」+ 原因」，点击跳到该行该字。句号必须用真实行号（`line`），不要用韵脚序号。
- **词谱**：逐格显示当前模板（`pattern` 数组），可切换变体（`formats[]`，36 个词牌有多体）。点格子跳到编辑区对应位置。
- **多音字**：悬停或点击出提示：候选读音（读音、平仄、释义）+ 推荐项（按邻字平仄交替推荐）。手写候选表只覆盖 18 个字，其余多音字显示「请根据上下文判断」。选择候选后覆盖该字的平仄，文本变化时覆盖自动失效。
- **词牌选择**：可搜索下拉（名称 / id / 别名），支持 ↑ ↓ Enter Esc。
- **韵书速查**：右侧抽屉；输入一个字，显示它在三套韵书里所属的全部韵部；长字表先显示 60 字，可展开。
- **草稿**：`localStorage['poetry-draft:v1']`，存 `{text, patternId, rhymeBook, savedAt}`，400ms 防抖。**恢复时三个字段都要还原**（现有实现只还原了文本，是已知缺陷）。
- 韵书默认：词牌 → 词林正韵，诗 → 中华新韵；用户可手动覆盖。
- 引擎调用一律走公共入口 `src/poetry-engine/index.js`（§7.2）。
- 此页用 `client:only="vue"`（引擎依赖 localStorage 与按需取数，服务端渲染无意义）。

### 5.9 bookswich（ink，工作台；默认 `dark`，支持 `light`）

界面全部在 `bookswich/frontend/src/`。保留 Vue 3 + Vite，输出仍是 `frontend/dist`。

```
┌──────────┬─────────────────────────────────────────────────────────────┐
│ 书库      │ 上传 PDF    访问受保护时先登录                                 │
│ ● 已重建  │ 医药应用概率统计           [章节 ▾] [导出 ▾] [导入 Obsidian] [删除] │
│ ◐ 解析中  │ ┌ 原书 · 第 34 页 ──────┐ ┌ 重建 Markdown ───────────────────┐ │
│   3 / 15  │ │                       │ │ §3.2 随机变量                     │ │
│ ○ 待解析  │ │                       │ │ ……                               │ │
│           │ └───────────────────────┘ └─────────────────────────────────┘ │
│ 优先页数   │ 报告 | 章节对比 | 并排预览                                      │
│ 640/1000 ▮▮│                                                             │
└──────────┴─────────────────────────────────────────────────────────────┘
```

- **登录**：未登录时整页只显示登录卡（输入密码 → `POST /api/auth/login` → token 存 `localStorage['bookswich_token']`）。后端未配置密码时不显示登录页。
- **外壳**：左侧可折叠书库栏（展开 240px，折叠 56px 图标条）+ 工作区。顶栏状态条：后端不可达、解析进度、优先页数已用/上限、文件数已用/上限、未配置 MinerU 密钥、Obsidian 已连接。
- **上传**：拖拽或点选，只接受 PDF；显示百分比进度；上限 200MB；上传后**不**自动解析，提示去左侧点「解析」；优先页数用尽时显示横幅说明将进入普通队列。
- **书库列表**：五种状态 `pending / parsing / parsed / structure_ok / failed`，用状态点 + 文字表示（颜色 + 文字，不靠颜色）。解析中显示 `3 / 15` 与进度条。**失败时显示后端返回的 `parse_error` 原文**并提供「重试」。
- **解析任务**：每 4 秒轮询 `GET /api/books/{id}`，出错自动重试；刷新页面后自动接管仍在解析的书；完成后刷新书库与配额并给出结果提示。
- **书目详情**：状态、章节下拉、导出（整书 / 某章；rebuilt / raw / obsidian）、导入 Obsidian（仅在后端配置了 vault 时显示）、删除（需确认，解析中禁止）。下载链接、PDF、图片都要带 token。
- **对比面板**（状态为 `parsed` / `structure_ok` 时）：
  - 报告：章数、覆盖页数、表格转换统计、图片引用与缺失、警告。
  - 章节对比：原始输出与重建结果的行级差异（相同行折叠计数，增删行逐行显示）。
  - 并排预览：左侧 pdf.js（按需渲染可视页，支持分段加载），右侧渲染后的 Markdown（含公式与表格；图片经带 token 的 media 地址加载；输出经 DOMPurify 消毒）。
- 文案全部中文，按钮写明动作（「保存更改」「导出 ZIP」），同一动作在全流程用同一个词。
- **构建门禁必须同步更新**：`frontend/scripts/verify_build.mjs` 目前断言旧设计的颜色与类名（`--accent: #e05256`、`.rail`、`.workspace` 等）。改为断言新设计的不变量（例如 `--seal`、`[data-mode="ink"]`、`.rail`、`.workspace`），不要删掉门禁本身。

### 5.10 相册自有页（my-oss-gallery，ink，低优先级）

`views/index.ejs` + `public/css/` + `public/js/gallery.js` 是一份不依赖框架的静态相册页（部署在 GitHub Pages，也是服务直出页）。改样式即可：引入同一份令牌（相册的页面没有构建步骤，可内联关键变量），行为全部保留——每页 50 张、分类标签、灯箱、复制 Markdown、改分类。主题沿用 `shiro-theme`。资源路径保持**相对路径**（`assets/...`），因为同一份模板要在三个挂载点下工作。

## 6. 必须保留的功能（逐条验收）

**门户 · 全局**

- [ ] 每页唯一的 title / description、canonical、OG 与 Twitter 绝对 URL、默认分享图 `/og-default.png`。
- [ ] 主题：首帧前由内联脚本应用（无闪白）；换页后重新应用；切换可用键盘操作；键与取值不变。
- [ ] 雪开关 `localStorage['yuki-snow']`；`prefers-reduced-motion` 时默认关闭。
- [ ] 导航七项，文案保持现状：首页 / 诗词 / 填词 / **相册** / 分类 / 标签 / 归档（本文正文把 `/images` 这一页称作「影廊」，仅是行文叫法）；当前项高亮；≤ 720px 折叠。
- [ ] 搜索：`⌘/Ctrl+K` 开关；↑ ↓ Enter Esc；首次打开才取 `/search-index.json`；命中高亮。
- [ ] 播放器：首次展开才取 `/playlist.json`；iframe 挂在 `<html>` 下并用内联样式对齐占位块；`fee === 1` 的曲目新标签打开网易并提示；收起不销毁；换页与重新挂载后恢复当前曲目。
- [ ] 页脚：版权、RSS、公安备案（图标 `/beian.png` + 文字「豫公网安备41090002411116号」→ `https://beian.mps.gov.cn/#/query/webSearch?code=41090002411116`）、ICP（「豫ICP备2026021381号-1」→ `https://beian.miit.gov.cn/`）、雪开关。原样照搬 `web-portal/src/components/Footer.astro`。
- [ ] 404 页；`/blog` → `/poems` 跳转；`rss.xml`、`sitemap-index.xml`、`robots.txt`、`search-index.json` 正常生成。
- [ ] `main` / `footer` 不加 `z-index`；Astro 岛内不使用 `<Teleport>`。

**门户 · 内容页**：§5.2–§5.6 列出的全部交互与数据来源。

**门户 · 影廊**：§5.7。

**门户 · 填词案头**：§5.8。

**bookswich**：§5.9。

## 7. 数据与接口契约（只读，不得更改）

### 7.1 门户数据文件

| 文件 | 生产者 | 形状 |
|---|---|---|
| `src/data/poetry-wall.json` | `scripts/sync-poetry-wall.mjs`（`npm run build` 自动跑） | `[{slug, title, date, categories, tags, content}]`，`content` 为 HTML |
| `src/data/poem-quotes.json` | 手写 | `[{title, quote}]`，81 条 |
| `public/gallery.json` | `scripts/extract-gallery.js`（手动） | `[{key, name, url, thumb, time, category}]`，353 条 |
| `public/cipai.json` | 生成 | `{code: 0, data: [{id, name, alias, charCount, sentences, formats, notes, examples, …}]}` |
| `public/playlist.json` | `scripts/sync-playlist.mjs`（手动） | `{id, name, cover, trackCount, declaredCount, updatedAt, tracks: [{id, name, artist, album, duration, fee}]}` |
| `dist/search-index.json` | 构建端点 `src/pages/search-index.json.js` | `[{slug, title, date, categories, tags, body}]` |

词牌条目里的 `sentences[]`：`{index, length, pattern: ('平'|'仄'|'可平可仄')[], isRhyme, rhymeType}`；`formats[]`：`{label, planSegments, sentences}`；`examples[]`：`{author, text, note}`。

文章 slug **只能取 `post.id`**（Astro 的 glob loader 会把 ASCII 小写化并去掉 `.`，空格变 `-`）。

### 7.2 填词引擎

唯一入口：`web-portal/src/poetry-engine/index.js`（说明见同目录 `README.md`）。既有深路径导入仍然可用。

| 导出 | 签名 | 说明 |
|---|---|---|
| `analyzeText` | `(text, rhymeBook?) → ToneChar[][]` | 逐字平仄；不 trim、不过滤空行，行号与输入一一对应 |
| `analyzeLine` | `(line, rhymeBook?) → ToneChar[]` | `tone`：`平 / 仄 / 多音 / ? / skip / punct` |
| `matchPattern` | `(lineResults, template, rhymeBook) → MatchCell[][]` | 逐位比对；韵脚 = 行内最后一个非空白非标点字 |
| `extractRhymeChars` | `(lineResults, sentenceMetas) → {char, line, rhymeType}[]` | 取韵脚字 |
| `checkRhyme` | `(rhymeChars, rhymeBook?) → RhymeResult` | 按连续同 `rhymeType` 分段，支持转韵；`errors[]` 含 `index`（全局序号）、`segmentIndex`、`segment`、`line` |
| `collectErrors` | `(matchResults, rhymeResult) → PoetryError[]` | 扁平错误表 `{line, col, char, type, message}`；多音字不入表 |
| `getRhymeGroup` / `getRhymeGroups` | `(char, rhymeBook?) → string \| null` / `string[]` | 查韵部；多韵部字返回全部 |
| `defaultRhymeBook` | `(patternType) → 'cilin' \| 'xinyun'` | 体裁含「词」用词林正韵 |
| `isMultiTone` `getCandidates` `suggestReading` `findAllMultiTone` | 见 README | 多音字辅助 |
| `RHYME_BOOKS` `RHYME_BOOK_LABELS` | 常量 | `xinyun / pingshui / cilin` → 中华新韵 / 平水韵 / 词林正韵 |

分析流水线（顺序固定）：`analyzeText` → 应用用户的多音字覆盖 → `matchPattern` → `extractRhymeChars` → `checkRhyme` → `collectErrors` → `findAllMultiTone`。

诗律模板：`src/poetry-engine/data/patterns/shige.json`（8 个）；人工覆写：`src/poetry-engine/data/custom.json`。

### 7.3 相册接口（`/api`，由 my-oss-gallery 的 Node 服务提供）

| 方法 路径 | 鉴权 | 请求 | 响应 |
|---|---|---|---|
| `GET /api/images` | 无 | — | `{ok: true, images: [{key, name, url, thumb, time, category}], categories}`；`category` 缺省为 `"未分类"` |
| `GET /api/categories` | 无 | — | `{categories: {objectKey: 分类名}}` |
| `PUT /api/categories` | token | `{categories: {…}}`，**全量替换** | `{ok: true, count}` |
| `DELETE /api/images` | token | `{objectKey}` | `{ok: true, deleted}` |
| `POST /api/auth/login` | — | `{password}` | `{token}`；密码错 401 |

- token 放请求头 `X-Auth-Token` 或查询参数 `?token=`。服务端未配置密码时，登录与写接口返回 503（这是有意的 fail-closed）。
- 错误统一为 JSON：`{error, requestId?}`。
- 图片后缀：缩略图 `?x-oss-process=image/auto-orient,1/resize,w_600/quality,q_30/format,webp`；灯箱 `…/resize,w_1280/quality,q_80/format,webp`。
- 例外（2026-12-03）：原图超过 20 MiB 时 OSS 同步处理不可用（`400 ImageTooLarge`），服务端返回的 `thumb` 直接等于 `url`（不带后缀）；前端遇到 `thumb === url` 时灯箱也直接用原图，不要再去请求处理地址。

### 7.4 bookswich 接口（`/api`）

鉴权：配置了密码后，除 `POST /api/auth/login` 外的 `/api/*` 都要带 `X-Auth-Token` 或 `?token=`。字段细节以 `bookswich/backend/app/api/routes.py` 为准。

| 方法 路径 | 用途 | 要点 |
|---|---|---|
| `POST /api/auth/login` | `{password}` → `{token}` | |
| `GET /api/health` | 健康检查 | |
| `POST /api/books/upload` | 上传（multipart 字段 `file`） | 200MB 上限；返回 `{book_id, title, page_count, raw_path}` |
| `GET /api/books` | 书库列表 | 含 `parse_status`、`parse_progress`、`parse_error` |
| `GET /api/books/{id}` | 单本详情 | 轮询用 |
| `POST /api/books/{id}/parse` | 开始解析 | 解析中再点返回 409 |
| `DELETE /api/books/{id}` | 删除 | 解析中返回 409 |
| `GET /api/books/{id}/chapters` | `[{no, title}]` | |
| `GET /api/books/{id}/pdf` | 原书 PDF（支持 HEAD 与分段请求） | |
| `GET /api/books/{id}/media/{path}` | 书内图片 | 路径限定在该书目录内 |
| `GET /api/books/{id}/compare` | 对比报告 | |
| `GET /api/books/{id}/compare/chapter/{no}?as=diff\|markdown` | 章节差异 / 章节 Markdown | |
| `GET /api/books/{id}/export?format=rebuilt\|raw\|obsidian&chapter=N&images=local\|oss` | 导出 ZIP | 只有 rebuilt 支持 `chapter` |
| `POST /api/books/{id}/import-obsidian` | 导入 Obsidian | 需后端配置 vault 与 OSS |
| `GET /api/settings` | `{obsidian_vault_configured, obsidian_sub_dir}` | |
| `GET /api/quota` | 当日配额 | |

`parse_status`：`pending`（待解析）/ `parsing`（解析中）/ `parsed`（已解析）/ `structure_ok`（已重建）/ `failed`（失败）。

## 8. 工程约束

### 8.1 技术栈

- **门户**：保留 Astro 5 + Vue 3 岛（路由、静态生成、sitemap、RSS、View Transitions 都是现成的）。样式推荐「`tokens.css` + 原生 CSS」；若保留 Tailwind 3，颜色必须同时提供 `--color-x` 与 `--color-x-rgb` 两个变量，否则带透明度修饰符的类会静默不生成。
- **bookswich**：保留 Vue 3 + Vite；依赖 `pdfjs-dist`、`marked`、`marked-katex-extension`、`dompurify`、`katex` 不变。
- 不新增 UI 组件库、动画库、状态管理库。

### 8.2 URL 与发布门禁

门户 URL 一个都不能变：`/`、`/poems`、`/posts/[slug]`、`/archives/[…page]`、`/categories`、`/categories/[cat]/[…page]`、`/tags`、`/tags/[tag]/[…page]`、`/images`、`/poetry`、`/404`、`/rss.xml`、`/search-index.json`。

发布只走 `web-portal/scripts/publish.ps1`（**不要修改它**）。它的产物断言必须继续成立：

- `dist/` 下存在 `index.html`、`404.html`、`search-index.json`、`gallery.json`、`cipai.json`、`playlist.json`、`rss.xml`、`robots.txt`、`sitemap-index.xml`、`og-default.png`；
- `dist/posts/` 的子目录数等于 `src/content/blog/*.md` 的篇数（当前 81）；
- HTML 文件数不少于 100（当前 108，页面数 107）。

### 8.3 禁改清单

- 生成型数据：`public/gallery.json`、`public/playlist.json`、`public/cipai.json`、`src/data/poetry-wall.json`。
- 后端与脚本：`web-portal/src/poetry-engine/core/`、`web-portal/src/poetry-engine/data/`、`web-portal/scripts/publish.ps1`、三个仓库的全部后端代码（`bookswich/backend/`、`my-oss-gallery/app.js` 与 `lib/`）。
- 密钥与环境：任何 `.env`。
- 仓库约定文档里仍有效的硬规则：`web-portal/AGENTS.md`、`bookswich/CLAUDE.md`、`my-oss-gallery/AGENTS.md`。重写完成后，把其中已过时的条目（例如「无自动化测试」、旧令牌名）更新掉，但不要删除仍然成立的规则。

### 8.4 分支与提交

每个仓库开一个分支（建议 `redesign/ink-book`）。不要部署——发布由站点主人执行。

## 9. 可访问性与性能底线

**可访问性（WCAG 2.1 AA）**

- 正文对比度 ≥ 4.5:1，大字与 UI 部件 ≥ 3:1（令牌已保证，前提是不绕开令牌）。
- 所有交互可用键盘完成；焦点可见（`--focus-ring`）；灯箱与对话框锁定焦点并在关闭时归还。
- 触屏目标的点击区域不小于 44 × 44px。
- 图标按钮有可访问名称；装饰性元素 `aria-hidden`；灯箱图片有替代文本（文件名）。
- 状态不只靠颜色表达（文字、形状或图标并用）。
- `prefers-reduced-motion` 下关闭动效与雪花。
- `<html lang="zh-CN">`。

**性能**

- 门户内容页保持静态生成；岛按需水合（首屏交互 `client:load`，次屏 `client:idle`，首屏之外 `client:visible`，纯客户端页面 `client:only`）。
- 大数据不内联进岛的 props：搜索索引、相册、词牌都按需 fetch（诗词墙数据内联是既有例外，保持即可）。
- 图片全部懒加载；缩略图走 OSS 的 600px 处理参数。
- 字体子集化并自托管；只预加载首屏分片。
- 门户单页新增 JS（gzip）控制在 120KB 以内；bookswich 首屏不做改动之外的增量。

**浏览器**：Chrome / Edge / Safari / Firefox 最近两个版本，iOS Safari 16+。

## 10. 验收标准（完成的定义）

**门户**

```bash
cd web-portal
npm test            # 103 个测试全部通过（引擎与脚本的测试，与界面无关，不得变红）
npm run build       # 107 page(s) built；dist 下 108 个 html；dist/posts/ 下 81 个目录
git status --short -- src/data public   # 必须为空
```

- §6 清单逐条勾选。
- 360px、768px、1280px 三档宽度无横向滚动、无重叠、无裁切。
- 仅用键盘走通：搜索 → 打开文章 → 返回 → 换主题 → 打开影廊灯箱 → 关闭。
- Lighthouse 无障碍与最佳实践 ≥ 95（移动端）。
- 深浅两个主题下逐页截图，与 `ref/` 对照：朱只出现在线、印、大字上；没有第三种彩色。

**bookswich**

```bash
cd bookswich/frontend
npm test            # 现有 18 个 vitest 用例通过，或按新界面有意更新后通过
npm run verify:build   # 门禁已改为断言新设计的不变量
cd ../backend && .venv/Scripts/python.exe -m pytest   # 183 passed / 9 skipped，不得变化
```

- §5.9 清单逐条勾选；深浅主题各截图一遍。

**相册自有页**

```bash
cd my-oss-gallery
npm test            # 31 个测试通过
node --check app.js lib/app.js public/js/gallery.js
```

`npm run build:static` 需要 OSS 凭据，由站点主人执行。

## 11. 未决问题（先问站点主人）

1. **样式方案**：`tokens.css` + 原生 CSS，还是保留 Tailwind？
2. **字体**：是否自托管？首屏加载哪几个字重（建议：宋 700、楷 400、黑 400/500、等宽 400）？
3. **默认主题**：首次访问跟随系统（现状，建议保留），还是固定雪夜？
4. **文章页眉批**：是否在构建期对每篇文章跑一次引擎，在阅读页眉部显示韵部与体裁？这是新功能，不做也可以。
5. **装饰动效**：雪保留；纸面倾斜、印章涟漪、墨迹光标是否移除？
6. **播放器**：是否保留网易云 iframe 方案？
7. **影廊每页张数**：24（现状）还是 50？
8. **导航**：是否加入 bookswich 入口？（现有约定是**不加**，如无明确指示保持不加。）

## 12. 路径索引

| 主题 | 路径 |
|---|---|
| 令牌 | `frontend-redesign/tokens.css` |
| 界面参考图 | `frontend-redesign/ref/*.png` |
| 门户页面 | `web-portal/src/pages/`、`web-portal/src/layouts/BaseLayout.astro` |
| 门户组件 | `web-portal/src/components/`（`poetry/` 为填词案头） |
| 诗笺导出 | `web-portal/src/utils/poem-card.js` |
| 客户端动效基础设施 | `web-portal/src/scripts/motion.js` |
| 填词引擎 | `web-portal/src/poetry-engine/index.js`、`README.md` |
| 门户约定 | `web-portal/AGENTS.md`、`README.md` |
| 发布脚本 | `web-portal/scripts/publish.ps1` |
| bookswich 前端 | `bookswich/frontend/src/`、`frontend/scripts/verify_build.mjs` |
| bookswich 接口 | `bookswich/backend/app/api/routes.py` |
| bookswich 约定 | `bookswich/CLAUDE.md`、`docs/TECH.md` |
| 相册自有页 | `my-oss-gallery/views/`、`public/css/`、`public/js/gallery.js` |
| 相册接口 | `my-oss-gallery/lib/app.js`、`lib/images.js` |
