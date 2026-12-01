# web-portal · yukinova.top 统一门户

把原本各自为政的四个站点（Hexo 博客 / Express 相册 / Vue3 诗词工具 / Bookswich）整合为**一个 Astro 静态门户**，共享一套布局与设计令牌，由 Nginx 直接分发静态文件，以降低阿里云 ECS（1.6G 内存）上的常驻进程开销。

规划源头文档（原 `../docs/FRONTEND_REDESIGN_PLAN.md`、`../docs/WEBSITE_ARCHITECTURE.md`、`../docs/INTEGRATION_PLAN.md`）已不在仓库内（2026-10-20 核实 `../docs` 不存在）——**现行约定以本项目 `AGENTS.md` 为准**，第六节「发布流程」与第八、九节覆盖了上线后的全部事实。

## 当前状态（2026-10-20 核实）

| 项 | 实测值 |
|---|---|
| 构建 | `npm run build` 全绿，**107 页**（7.9s）；`dist/` 148 个文件 / 4,747 KB，其中 HTML 108 个 / 2,863 KB，`tar.gz` 654 KB |
| 内容 | 文章 81 篇、诗词墙 81 首、金句 81 条、相册 353 张、词牌 153、歌单 138 首（`fee=1` 65 / `fee=8` 65 / `fee=0` 8） |
| 链接完整性 | 诗词墙 81/81 个 slug 命中 `dist/posts/`；金句标题 81/81 命中博客 frontmatter |
| 运行时 | 岛数：`/` 7、`/archives` 6、`/poetry` 8、文章页 8；客户端换页后 `agent-browser errors` 为空；播放器 iframe 换页后仍为同一对象 |
| 版本 | Astro 5.18.2 / Vue 3.5.43 / Tailwind 3.4.19 |
| Git | `main` 工作区干净；本地有 4 个提交未推送（`git log origin/main..main`：播放器 2 个 + 文档同步 + VIP 播放修复） |
| 线上 | 首页、`/search-index.json`（26,400 字节，SHA-256 与本地产物相同）、`/rss.xml`、`/sitemap-index.xml` 均 200；**`/playlist.json` 404** → 10-11 的站内播放器两个提交**尚未发布**，需跑 `npm run pub` |

## 做什么

| 路由 | 内容 | 数据来源 |
|---|---|---|
| `/` | 个人名片 + 门户入口卡片 + 拈阄·抽诗签挂件（走 BaseLayout 统一骨架） | 静态 + `src/data/poem-quotes.json` |
| `/poems` | 诗词墙（纯诗词页，无存稿列表与个人信息卡） | `src/data/poetry-wall.json`（由 `scripts/sync-poetry-wall.mjs` 从 `src/content/blog/` 生成，**禁止手改**） |
| `/posts/[slug]` | 文章详情页（居中单栏、上下篇导航、朱砂钤印、阅读进度印章） | `src/content/blog/*.md` |
| `/archives` | 文集编年（每页 20 篇，构建期分页） | content collection |
| `/categories` `/tags` | 分类 / 标签索引卡片；详情页 `/categories/<分类>/`、`/tags/<标签>/` 各自分页 | content collection |
| `/images` | 影廊（353 张，纯静态快照 + 可选 OSS 实时同步） | `public/gallery.json` |
| `/poetry` | 填词案头（153 词牌、平仄引擎、韵书校验） | `public/cipai.json` + `src/poetry-engine/` |
| `/404` | 未寻得页（部署时 Nginx 需配 `error_page 404 /404.html;` 才生效） | 静态 |

`bookswich`（教材解析工作台）不在本工程内，代码不合并；门户导航与名片页**不提供入口**（2026-10-03 按用户要求移除）。

## 可交互层（2026-10-09 落地）

全站装饰性交互集中在**一份降级基础设施**上，规划与验收清单见 [TODO-INTERACTIVE.md](TODO-INTERACTIVE.md)。

| 交互 | 落位 | 触发条件 |
|---|---|---|
| 朱砂落印点击涟漪 | `src/scripts/stamp-ripple.js` | 鼠标点击「非交互」空白处；触屏与减弱动效下不注册 |
| 水墨游丝光标 | `src/scripts/ink-cursor.js` | 精细指针设备；**保留系统原生光标**，游丝只作拖尾 |
| 宣纸卡片 3D 微倾 + 反光 | `src/scripts/paper-tilt.js` + `global.css` 的 `[data-tilt]` | 首页入口卡、`/categories`、`/tags` 索引卡；≤4deg |
| 拈阄·抽诗签 | `src/components/PoemFortune.vue` + `src/data/poem-quotes.json` | 首页右下角常驻，可抽签/前往品读/复制名句 |
| 朱砂印阅读进度 | `src/components/ReadingSeal.vue` | 文章页滚动注墨、点击回顶 |
| 随风碎雪 + 页脚开关 | `src/components/YukiSnow.vue` + `SnowToggle.vue` + `src/scripts/snow-state.js` | 默认开启，`localStorage['yuki-snow']` 持久化；减弱动效下停帧 |
| 站内音乐播放器 | `src/components/YukiPlayer.vue` + `public/playlist.json` | 全站左下角常驻；歌单构建期抓取，非 VIP 走网易云官方 iframe，VIP 行走新标签页 |

约定（改这块前先看 `AGENTS.md` 第八节）：

- `src/scripts/motion.js` 是**唯一**的降级判定与换页生命周期入口（`decorationEnabled()` / `onPageLoad()` / `createRafLoop()`）；不要在业务脚本里各写一份介质查询。
- 两条门禁必须同时成立才运行动效：`(hover: hover) and (pointer: fine)` 且非 `(prefers-reduced-motion: reduce)`；`document.hidden` 时 rAF 自动停帧。
- 所有位移/衰减按帧间隔换算，保证 60Hz 与高刷屏观感一致（实测本机 headless 为 145Hz）。

## 怎么跑

```bash
npm install        # 依赖已随仓库外的 node_modules 就位；重装走 npmmirror 源更快
npm run dev        # 开发服务器（--host）
npm run build      # 输出到 dist/，纯静态
npm run preview    # 预览构建产物，默认 http://localhost:4321
npm test           # vitest run：填词引擎 core 算法 + 构建期脚本的单测（无需起 dev server）
```

环境：Node 24 + npm；本机 pnpm 位于 `D:\Myworksoftware\Node.js\node_global`。

## 换歌单（站内音乐播放器）

播放器在**全站左下角**：折叠态是一枚印章钮（播放中有朱砂小点），展开后是可滚动曲目列表，
底部嵌网易云官方外链播放器。站内**不自建音乐后端、不需要 Cookie、不需要改动服务器** ——
音频流量直连网易云 CDN，不消耗本站服务器带宽，只有歌单 JSON（当前 138 首约 18 KB）走本域。
标 `VIP`（`fee=1`，65 首）的行点击会**在新标签页打开网易云歌曲页**：站内嵌的播放器属第三方上下文，
浏览器不会把登录 Cookie 送进 iframe，页面内无论是否登录都拿不到会员身份（表现为「点了没反应」）。
新标签页是顶层页面，登录会员后即可播放。`fee=0` 与 `fee=8`（共 73 首）仍由站内播放条直接出声。

```bash
# 1. 改歌单 ID：src/data/playlist.config.json
#    取歌单链接 https://music.163.com/playlist?id=XXXXXXX 里的数字
# 2. 重新生成 public/playlist.json
npm run sync:playlist
# 3. 正常发布
npm run pub
```

`npm run sync:playlist` **刻意不挂在 `npm run build` 上**：构建不应依赖外网。抓取失败时脚本会
保留旧文件并以 exit 1 报错（不会把线上歌单清空）；歌单未变化时跳过写入（不产生假 diff）。
`public/playlist.json` 与 `gallery.json` 同属「生成型数据」，**不要手改**。

## 发布（本地构建 → 上传服务器）

线上只吃静态产物，**源码与构建都只在本地**。发布统一走 `scripts/publish.ps1`，不要手工 `scp`。

```powershell
# 有未提交改动时：脚本会自动用这句中文说明提交，作为回滚基线
pwsh -NoProfile -File scripts\publish.ps1 -Message "新增博文《xxx》"

# 无改动、只想把当前产物推上去
pwsh -NoProfile -File scripts\publish.ps1

# 只演练：打印将执行的命令，不做任何改动（校验仍会跑，因为它只发 GET）
pwsh -NoProfile -File scripts\publish.ps1 -DryRun
```

| 参数 | 说明 |
|---|---|
| `-Message` | git 提交说明（中文简述）；工作区有改动时必填 |
| `-SkipBuild` | 复用现有 `dist/`，不重新构建 |
| `-DryRun` | 只打印命令，零改动 |
| `-Prune` | 删除远端站点根中不在本次产物内的多余文件（**默认关**，只报告） |
| `-NoVerify` | 跳过发布后的 curl 校验 |
| `-SshHost` / `-RemoteRoot` | 默认 `root@121.43.153.125` / `/www/wwwroot/yukinova.top-new` |

脚本的 8 步：前置检查（含免密 SSH 探测）→ git 基线 → `npm run build` → 产物断言 → `tar` 打包 → `scp` → 远端解压覆盖 + `chown www:www` + 缺失门禁 → curl 校验 10 条固定 URL + 最新一篇（共 11 条，含中文 slug）并比对线上/本地 `search-index.json` 字节数。

**前置（一次性）**：部署 SSH 公钥，之后全程免密。

```powershell
type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh root@121.43.153.125 "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
```

**回滚**：产物由 git 保证可复现，退到上一版提交重新构建再发布即可（脚本结束时会打印确切命令）。

```powershell
git checkout <上一版 sha>
npm run build
pwsh -NoProfile -File scripts\publish.ps1 -SkipBuild
```

发布细节与六个已踩的坑（Windows `bsdtar` 的 CRLF 清单、PowerShell 管道进 `ssh` 的 CRLF、文件模式、清单空行、BOM、`-DryRun` 守卫）见 [AGENTS.md](AGENTS.md) 第六节。

## 技术栈

- **Astro 5.18.2**（`output: 'static'`，当前构建 107 个静态页面）
- **Vue 3.5.43 Islands**（填词引擎、相册、诗词墙、搜索、主题切换、飘雪开关、抽诗签、阅读印章、笺纸卡片、站内播放器等交互孤岛；**岛数随功能增减，不要记死某个数字**——2026-10-20 实测 `/` 7、`/archives` 6、`/poetry` 8、文章页 8）
- **Tailwind CSS 3.4.19**（配置式主题，颜色全部走 CSS 变量）
- 设计系统「纸墨·新文人」：`src/styles/tokens.css` 是唯一令牌源

## 目录结构

```
src/
├── content/blog/          81 篇诗词 Markdown（唯一事实源，新文章写这里）
├── data/
│   ├── poem-quotes.json   81 条诗词金句（抽诗签用；title 必须与 content/blog 的 frontmatter title 逐字一致）
│   └── poetry-wall.json   诗词墙数据（由 scripts/sync-poetry-wall.mjs 从 content/blog 生成，禁止手改）
├── poetry-engine/         填词引擎：core 算法 + composables + 韵书/平仄数据
├── scripts/               客户端装饰性交互（motion.js 为降级/换页基础设施 + 四个原生脚本）
├── components/
│   ├── poetry/            填词案头 UI（自 poetry_tool 迁移）
│   └── *.astro|vue        全站组件（Header/Footer/侧栏/相册/诗词墙/搜索/诗签/阅读印章/飘雪/播放器）
├── layouts/BaseLayout.astro
├── pages/                 路由
└── styles/
    ├── tokens.css         设计令牌（含 poetry 组件兼容层）
    └── global.css         纸墨卡片、印章徽标、文章正文排版
public/cipai.json          153 词牌数据（构建期随 dist 一起发布）
public/gallery.json        相册数据 353 张（由 scripts/extract-gallery.js 生成，禁止手改）
public/playlist.json       站内播放器歌单（由 scripts/sync-playlist.mjs 生成，禁止手改）
scripts/new-post.mjs       新建博文脚手架（npm run new）
scripts/sync-playlist.mjs  抓网易云歌单生成 playlist.json（npm run sync:playlist；不进 build）
scripts/sync-poetry-wall.mjs 由 content/blog 生成 poetry-wall.json（npm run sync，build 前自动跑）
scripts/publish.ps1        一键发布：git 基线 → 构建 → 断言 → 打包 → 上传 → 校验
scripts/extract-gallery.js 从旧相册静态快照抽取 gallery.json
```

## 部署形态

- 主域 `yukinova.top`：Nginx 托管本工程 `dist/` 静态产物。
- 相册写操作（保存分类 / 删除 OSS 图片 / 实时同步）依赖 `/api/*` → Nginx 反代到 `images-server`（127.0.0.1:3000）。后端不可达时前端静默退回构建期静态快照。
- 词牌数据更新 = 重新生成 `public/cipai.json` 后重新构建（或只替换该文件），无需后端。
- 站内播放器不需要任何后端：歌单在构建期抓成 `public/playlist.json`，播放由浏览器直接加载
  `music.163.com` 的官方外链播放器完成。访客浏览器需能访问 `music.163.com`，否则只有播放条不显示，
  其余站点功能不受影响（面板会停留在「点上方曲目播放」）。

## 已知问题

| 严重度 | 问题 | 位置 |
|---|---|---|
| ~~高~~ 已修（2026-10-03） | 填词工作台白屏：`EditorTooltip` 内的 Teleport 叠加容器与引擎接口不匹配（`useAnalysis`/`useDraft` 签名、事件载荷全对不上，`onMounted` 调用未定义函数直接抛错） | `poetry/EditorTooltip.vue` + `poetry/PoetryWorkbench.vue` |
| ~~高~~ 已修（2026-10-03） | Vue `<Teleport to="body">` 与 Astro 岛组合会把整个 `<header>` 从 DOM 中移除；已改为触发按钮与弹窗分离部署 | `src/components/SearchTrigger.vue` + `SearchModal.vue`，见 `AGENTS.md` |
| ~~中~~ 已修（2026-10-03） | 全站搜索曾把 80 篇正文内联进**每个**页面（87 页 HTML 合计 5.1MB）；现改为构建期静态索引 `/search-index.json`，打开搜索时才加载 | `src/pages/search-index.json.js` |
| ~~中~~ 已修（2026-10-03） | Google Fonts 外链会拖住 `load` 事件（外网受限时首屏被拖慢）；已改为 `media="print"` 非阻塞加载 + `noscript` 兜底 | `src/layouts/BaseLayout.astro` |
| ~~中~~ 已修（2026-10-03） | 首页曾自带独立 `<html>` 骨架、拿不到全站导航；已并入 BaseLayout，重做为「名片 + 门户入口卡片」 | `src/pages/index.astro` |
| ~~低~~ 已修（2026-10-03） | Header 曾硬编码深色条 `#1a1c20` + emoji 图标；已改为纸墨令牌体系（纸底 + 墨字 + 印章红下划线）并去除 emoji | `src/components/Header.astro` |
| ~~中~~ 已修（2026-10-09） | 动效降级双向失效：`matchMedia('(a), (b)')` 合并写法的 `change` 事件在「精细指针恒为真」时不触发（实测一次开/关切换收到 0 个事件，单一查询各 1 个），导致减弱动效开/关都不生效；已改为分别订阅两条查询 | `src/scripts/motion.js` 的 `watchDecoration()` |
| ~~中~~ 已修（2026-10-09） | 阅读印章在页底被页脚盖住：`main` 上的 `z-10` 建出层叠上下文，把内部 `z-40` 的固定挂件关在里面；已改为 `main`/`footer` 只加 `position: relative` 不加 `z-index` | `src/layouts/BaseLayout.astro` |
| ~~低~~ 已修（2026-10-09） | 昼间态碎雪在宣纸上完全不可见（白填充 + 7% 墨边，且描边还要再乘一次填充透明度，实际不足 5%）；已提高墨边并把描边透明度独立出来 | `src/components/YukiSnow.vue` |
| 低 | 主题只按「首次加载 / 换页」应用，系统深浅色**实时**切换不会跟随（需手动刷新）；属既有行为，未在本轮改动 | `src/layouts/BaseLayout.astro` |
| ~~低~~ 已修（2026-12-01） | 曾无自动化测试（旧 poetry_tool 的 vitest 用例未随引擎迁移）；已补 vitest（`npm test`）：`src/poetry-engine/core/` 四个算法模块与 `scripts/extract-gallery.js` 纯逻辑均有用例 | `vitest.config.js` + `src/poetry-engine/core/__tests__/` + `scripts/__tests__/` |

## 相关文档

- 项目开发约定与坑点：[AGENTS.md](AGENTS.md)
- 上线部署方案与首次接管记录：[DEPLOY.md](DEPLOY.md)
- 可交互层规划与验收清单（全部完成）：[TODO-INTERACTIVE.md](TODO-INTERACTIVE.md)
- 同级工作区总览：[../README.md](../README.md)
