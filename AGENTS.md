# AGENTS.md · web-portal 项目约定

本文件只记录**本项目特有**的规则与坑点；通用开发规范见用户级 `~/.dsh/AGENTS.md`。

## 一、项目定位与权威源

- 本工程是 `yukinova.top` 主域的**唯一门户**，输出纯静态产物，由 Nginx 托管。
- **`src/poetry-engine/` 是填词引擎的唯一权威源**（2026-10-03 拍板）。旧项目 `../poetry_tool/` 已冻结，只作历史参考，**不要再往旧仓库加功能**，否则两处继续漂移。
- `bookswich` 不在本工程内，代码不合并、不改动；门户导航与名片页**不放入口**（2026-10-03 按用户要求移除，不要再加回）。
- 旧 Hexo 博客（`../PortableHexo/blog`）的 81 篇文章已迁入 `src/content/blog/`，**新文章直接写这里**。

## 二、硬规则

### 1. Tailwind 颜色必须同时提供 RGB 通道变量

Tailwind 3 **无法**给 `var(--x)` 形式的颜色计算透明度：`bg-seal/5`、`border-seal/15` 这类类会**静默不生成**，页面上表现为浅色底、淡边框、分隔线凭空消失（构建不报错，极易漏掉）。

因此新增或修改颜色时：

```css
/* src/styles/tokens.css */
--color-xxx: #123456;          /* 供 CSS 直接引用 */
--color-xxx-rgb: 18 52 86;     /* 供 Tailwind 透明度修饰符使用 */
```

```js
// tailwind.config.mjs
xxx: 'rgb(var(--color-xxx-rgb) / <alpha-value>)',
```

例外：`--color-border` 这类**本身就是半透明值**的颜色保持 `var()` 直引，其上的 `/60` 之类修饰符无效，直接写不带修饰符的类。

**改完必须验证产物**（见第四节），不要只看源码。

### 2. 诗词组件的样式令牌走兼容层

`src/components/poetry/` 下的组件自 `poetry_tool` 整体迁移，内部 scoped 样式仍按旧令牌名书写（`--paper-card`、`--ink`、`--ping-bg`、`--accent` 等 25 个）。这些名字在 `tokens.css` 末尾的「诗词工坊兼容层」统一映射到纸墨令牌，**不要逐个改写组件样式**，也不要在兼容层之外新造同名变量。

### 3. 生成型数据不要手改

`public/gallery.json` 由 `scripts/extract-gallery.js` 从旧相册静态快照抽取（读 `../my-oss-gallery/docs/index.html` + `categories.json`）。相册内容有变动时重跑 `node scripts/extract-gallery.js`，不要手编 JSON。

### 4. 全站布局统一走 BaseLayout

除 `BaseLayout.astro` 自身外，**任何页面都不要自带 `<!doctype html>` / `<html>` / `<body>`**。首页原先就是一套独立骨架，因此它拿不到全站导航；2026-10-03 已并入。

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
---
<BaseLayout title="页面标题" description="页面描述">
  ...页面内容...
</BaseLayout>
```

导航项集中在 `Header.astro` 的 `navItems`（纯文字，**不要加 emoji 图标**），当前页由 `aria-current="page"` 标记、以印章红下划线高亮。

### 5. 列表页一律构建期分页，分类/标签走「索引 + 详情」

单页塞下全部文章曾让归档/分类/标签页各占 65 KB。现行结构（与旧站 Hexo 对齐，每页 20 篇）：

| 路由 | 文件 | 说明 |
|---|---|---|
| `/archives`、`/archives/2` … | `src/pages/archives/[...page].astro` | Astro `paginate()`，页内仍按年分组 |
| `/categories` | `src/pages/categories/index.astro` | **只列分类卡片与篇数** |
| `/categories/<分类>/`、`/2` … | `src/pages/categories/[cat]/[...page].astro` | 该分类的文章列表 + 分页 |
| `/tags`、`/tags/<标签>/` … | 同构于 categories | — |

分页 UI 统一用 `src/components/Pagination.astro`。**新增列表页照此办理**，不要退回"一页列全部"。

两处易忘的配套项：
- `src/pages/404.astro` 生成 `dist/404.html`，部署时 Nginx 需配 `error_page 404 /404.html;` 才生效。
- `Footer.astro` 内的 ICP/公安备案号是**合规项**，重写页脚时不要删；图标在 `public/beian.png`。

## 三、已定位的坑点

### 1. `<Teleport to="body">` 会删掉整个 `<header>`（**已修复**，2026-10-03）

- **现象**：真实浏览器打开任意使用 `BaseLayout` 的页面，顶部导航（header）连同其中的主题切换、搜索两个岛一起从 DOM 消失；填词页工作台也不渲染。禁用 JS 时一切正常，因此极易误判为「CSS 问题」。
- **根因**：`src/components/SearchModal.vue:19` 的 `<Teleport to="body">` 在 Astro 岛的 hydration 过程中把 header 从 DOM 中移除。
- **定位证据**（隔离实验，2026-10-03）：

  | 实验 | 结果 |
  |---|---|
  | 禁用全部 JS（`network route "*.js" --abort`） | `HEADER,MAIN,FOOTER`，islands=3，正常 |
  | 移除 header 内两个 Vue 岛 | 正常 |
  | 仅保留 `ThemeToggle` | 正常 |
  | 保留 `SearchModal`（`client:idle` 或 `client:load` 均试过） | header 消失 |
  | 精简 SearchModal 的 props（去掉 80 篇正文） | 仍消失（排除 props 体积） |
  | `<Teleport to="body" disabled>` | **恢复正常**（islands=3） |
  | 移除 `<ClientRouter />` | 仍消失（排除 View Transitions） |

- **已采用的修复**：把搜索功能拆成两半——
  - `src/components/SearchTrigger.vue`：触发按钮留在 Header，点击派发 `shiro:open-search` 全局事件；
  - `src/components/SearchModal.vue`：**去掉 `<Teleport>`**，改由 `BaseLayout.astro` 挂到 `<Footer />` 之后的 body 末尾，直接以 `fixed inset-0` 覆盖全屏（不在 `backdrop-blur` 容器内，无需 Teleport），并监听上述事件。

  **不要**把弹窗挪回 Header，也**不要**再加回 `<Teleport>`。若将来确需 Teleport，先跑上表的隔离实验确认。
- **回归要点**：`agent-browser eval 'Array.from(document.body.children).map(e=>e.tagName).join(",")'` 在首页应包含 `HEADER,MAIN,FOOTER` 且顺序正确；`document.querySelectorAll("astro-island").length` 在 `/poetry` 页**当前为 8**（Header 内 2 + body 末尾搜索弹窗 1 + 填词工作台 1 + 韵书速查 1 + 飘雪 1 + 页脚飘雪开关 1 + 站内播放器 1；2026-10-20 实测），其他页面各有自己的数字：`/` 7（另有抽诗签）、`/archives` 6、文章页 8（另有阅读印章与笺纸卡片导出）。**岛数会随功能增减而变化，不要把某个数字当判据**——真正的判据是 `body.children` 结构完好、且与实际岛数一致；注意 body 末尾本来就还有 Astro 自带的 `astro-route-announcer`（DIV）与游丝 canvas（`#shiro-ink-cursor`），它们不是岛。`agent-browser errors` 应为空；点击 Header 第二个按钮后 `input[placeholder]` 存在且输入关键词能出结果。

### 2. 大块数据不要内联进岛的 props（**已修**，2026-10-03）

原先 `BaseLayout` 把 80 篇文章正文当 props 传给 `SearchModal`（该岛标签 26KB），相册又把 353 张图的 JSON 当 props 传给 `GalleryView`（`/images` 页 259KB），87 页 HTML 合计 5.1MB。现已全部改为按需加载：

| 数据 | 运行时来源 | 体积（gzip） |
|---|---|---|
| 检索索引 | `/search-index.json`，由 `src/pages/search-index.json.js` 构建期生成；打开搜索时 fetch，会话内缓存 | 11 KB |
| 相册快照 | `/gallery.json`，由 `scripts/extract-gallery.js` 生成到 `public/`；进相册页时 fetch | 9.8 KB |
| 词牌数据 | `/cipai.json`（既有） | 约 200 KB |

**新增大块数据时照此办理**：放 `public/` 或做构建期端点，由客户端按需取，不要塞进组件 props。分页重构后 2026-10-20 实测为 107 页、HTML 108 个 / 2,863 KB（`dist/` 合计 148 个文件 / 4,747 KB；重构前 87 页 5,118 KB）。

### 3. 相册接口是「可选后端」

`GalleryView.vue` 会请求 `/api/images`、`/api/auth/login`、`/api/categories`（生产由 Nginx 反代到 `images-server`）。页面载入时**静默**尝试同步，失败即退回构建期静态快照，不弹错误提示；只有用户手动点「实时同步」才提示失败。改动这段时别把静默降级去掉。

### 4. 填词容器必须按 composables 的真实签名调用

`PoetryWorkbench.vue` 原先按一套并不存在的 API 书写（`useAnalysis({text, pattern, rhymeBook})`、`useDraft(selectedId)`、解构 `updateMultiToneOverride`/`loadDraft`/`saveDraft`/`draftRestored` 等），导致 `onMounted` 调用未定义函数直接抛错、整个岛白屏。**改任何调用前先读 composables 源码**，真实契约如下：

| 位置 | 真实签名 |
|---|---|
| `useCipai()` | 无参 → `{ list }` |
| `usePattern(cipaiListRef)` | 位置参数 → `{ selectedId, currentPattern, groupedPatterns, selectPattern(id) }` |
| `useAnalysis(text, pattern, rhymeBookOverride)` | 位置参数 → `{ analyzing, matchResults, stats, errors, multiToneList, rhymeResult, effectiveRhymeBook, setToneOverride(line, col, char, tone) }` |
| `useDraft({ text, patternId, rhymeBook })` | 对象参数 → `{ load, clear, hasDraft, restored, savedAt }`，内部已 watch 自动落盘，**没有** `saveDraft` |
| `PatternSelector` | `emit('select', id)` —— 抛**字符串 id**，不是对象 |
| `PatternPreview` / `ErrorPanel` | `emit('jump', line, col)` —— 两个位置参数 |
| `EditorTooltip` | `emit('select', { line, col, char, candidate })` |
| `PoetryIDE` | `defineExpose({ jumpTo(line, col) })` |

韵书传给 `useAnalysis` 的第三参数是**用户覆盖值**；传空串即交给引擎按体裁自动推导（诗体→新韵，词牌→词林正韵）。

### 5. 全项目禁止 `<Teleport>`

Astro 岛内使用 Vue 的 `<Teleport>` 会在 hydration 时破坏宿主 DOM（详见坑点一，已在 `SearchModal` / `EditorTooltip` / `GalleryView` 三处踩过）。弹窗一律就地 `fixed` 定位（确认祖先没有 transform / filter / backdrop-filter），或作为独立岛挂到 `BaseLayout` 的 body 末尾。

### 6. View Transitions 会抹掉 `<html>` 上的 `data-theme`（**已修**，2026-10-03）

- **现象**：在任一子页切到夜模式后，点导航跳到别的页面会先闪成昼模式，刷新才恢复。
- **根因**：`ClientRouter` 的 swap 用新页面的 `<html>` 属性覆盖当前文档，而 SSR 输出的 `<html lang="zh-CN">` 不带 `data-theme`，属性被移除；`localStorage['shiro-theme']` 其实还记着夜模式，所以刷新又对了。
- **实测证据**（修复前）：整页加载 `data-theme=dark` / body `rgb(18,20,23)`；客户端导航后 `data-theme=null` / body `rgb(249,248,245)`。
- **修复**：`BaseLayout.astro` 把主题应用抽成 `applyTheme()`，除首次执行外再监听 `astro:after-swap` 重新应用（用 `window.__shiroThemeWatcher` 标志位防止内联脚本被重复执行时重复注册）；`ThemeToggle.vue` 的状态读取改为 `localStorage` 优先，不再依赖当时可能尚未补回的 DOM 属性。
- **回归要点**：设为夜模式 → 连点导航切两次页面 → `document.documentElement.getAttribute("data-theme")` 应始终为 `"dark"`、body 背景为 `rgb(18, 20, 23)`；切到昼模式后导航应保持 `null` / `rgb(249, 248, 245)`。

## 四、改动后的验证流程

1. `npm run build`（当前 107 页）。页数会随文章增减而变，**不要记死某个数字**；判断标准是构建全绿，且 `dist/posts/` 的文章页数等于 `src/content/blog/*.md` 的篇数（`publish.ps1` 步骤 3 已把它做成硬断言）。
2. 检查产物里的令牌与透明度类是否真的生成（源码通过不代表 CSS 通过）：

   ```powershell
   $css = (Get-ChildItem dist\_astro\*.css | ForEach-Object { Get-Content $_ -Raw }) -join "`n"
   [regex]::Matches($css, '\.bg-seal\\/5\{[^}]*\}').Value   # 应输出 rgb(var(--color-seal-rgb) / .05)
   ```

3. 起 `npm run preview`，用 `agent-browser` 实测（服务端返回正常 ≠ 客户端 DOM 正常）：

   ```powershell
   agent-browser open "http://localhost:4321/poetry"
   agent-browser eval "Array.from(document.body.children).map(e=>e.tagName).join(',')"
   agent-browser errors
   ```

   期望 `HEADER,MAIN,FOOTER`。**只看 `Invoke-WebRequest` 的 HTML 会漏掉客户端删 DOM 这类问题。**

4. 装饰性动效的验收断言（`agent-browser` 0.34.0，viewport 1264×569；本机 headless 实测 rAF ≈ 145fps）：

   | 断言对象 | 判据 |
   |---|---|
   | 落印涟漪 | `window.__shiroRippleCount` 递增、`.shiro-ripple` 节点 400ms 内自毁；点击 `button`/`a` **不**计数 |
   | 宣纸微倾 | 真实鼠标移到卡片偏角后 `el.style.getPropertyValue('--tilt-x')` 非空（≤4deg），移出后清空且 `is-tilting` 移除 |
   | 游丝光标 | 移动时 `__shiroInkCursor.points > 0`，静止约 1s 后归 0；`#shiro-ink-cursor` 只有一个 |
   | 抽诗签 | 浮层 `data-slug` 必须能在 `dist/posts/` 找到同名目录（应 81/81），`前往品读` 的 href 是 `encodeURIComponent(post.id)` |
   | 阅读印章 | 滚到底 `data-progress` 为 100，点击后 `scrollY === 0`，页底 `elementFromPoint` 命中印章而非 footer |
   | 随风碎雪 | `__shiroSnow.active/count`、雪花坐标随时间变化、canvas `z-index:0` 且 `pointer-events:none`；页脚开关写 `localStorage['yuki-snow']` |
   | 降级 | `agent-browser set media dark reduced-motion` 后：游丝 canvas 为 0、`--tilt-x` 不被写入、涟漪计数不动、雪 `active:false`；`set media dark` 复原后应**不刷新**即自动恢复 |

   **注意**：`agent-browser set device` 的设备预设（iPhone 15/Pixel 9 等）只改视口与 UA，**改不了 `hover`/`pointer` 媒体特性**——headless 下 `(hover: hover) and (pointer: fine)` 恒为 true，触屏分支无法用它验证。可行做法是注入 `window.matchMedia` 桩（对 `hover: hover`/`pointer: fine` 返回 `matches:false`）后做一次客户端导航，让 `onPageLoad` 重新判定门禁。

5. 换页兼容：点击导航换页后 `body.children` 结构与实际岛数一致、`#shiro-ink-cursor` 与 `.yuki-snow` 各只有 1 个、`agent-browser errors` 为空。

## 五、边界

- `dist/`、`node_modules/`、`.astro/` 已在 `.gitignore`，不要提交。
- 改动前先确认工作区干净（`git status`），大改前打 tag 或建分支。
- 涉及服务器（Nginx、images-server、OSS）的操作先与用户确认，不要擅自部署。
- **发布只走 `scripts/publish.ps1`**，不要手工 `scp` 产物或手工改服务器文件（见第六节）。

## 六、发布流程（2026-10-05 建立）

线上是纯静态产物，**构建与源码只在本地**，服务器上没有源码、没有 Node 构建环境。

| 项 | 值（2026-10-05 服务器只读核实） |
|---|---|
| 发布入口 | `pwsh -NoProfile -File scripts\publish.ps1 -Message "中文简述"` |
| SSH | `root@121.43.153.125`，已部署 `~/.ssh/id_ed25519` 公钥（免密） |
| 站点根 | `/www/wwwroot/yukinova.top-new`（属主 `www:www`，无 `.user.ini`、无不可变属性） |
| 旧站点目录 | `/www/wwwroot/yukinova.top` **已删除**，回滚只能解 `/root/_archive/website-old-20261003.tar.gz` |
| 发布方式 | `tar -czf` → `scp` 到 `/tmp` → 远端 `tar -xzf` 覆盖 → `chmod` 归一化 `755/644` → `chown -R www:www` → 删临时包 |
| Nginx | **不需要 reload**（纯静态覆盖）。只有改 conf 才 reload，且必须 `/etc/init.d/nginx reload`（`nginx -s reload` 在这台机上无效，pid 在 `/www/server/nginx/logs/nginx.pid`） |

**硬规则**

1. 脚本在步骤 1 保证每次发布都有可回滚基线；未提供 `-Message` 时会自动提取变更文章标题（如“更新博文《xxx》”），亦可显式传 `-Message`。
2. 产物断言不可绕过：必备文件（`index.html`/`404.html`/`search-index.json`/`gallery.json`/`cipai.json`/`playlist.json`/`rss.xml`/`robots.txt`/`sitemap-index.xml`/`og-default.png`/`tone-quick.json`/`poems-index.json`/`cipai-index.json`，共 13 项，见 `$required` 第 240–242 行）存在、`dist/posts/` 文章页数 == `src/content/blog/*.md` 篇数、html 数 ≥ 100。构建不完整必须拦下，不许上传。**新增前端入口时同步把文件名加进 `publish.ps1` 的 `$required` 与线上 curl 校验表**（2026-10-06 随 SEO/RSS、2026-10-10 随歌单、2026-12-17 随改版三个按需端点补齐）。
3. 落位后有完整性门禁：远端 `REMOTE_MISSING` 必须为 0，否则中止。
4. `-Prune`（删远端多余文件）**默认关闭**，开启前先看脚本打印的待删清单并确认。当前站点根无不可变属性文件，逻辑上安全。
5. 发布后脚本会 curl 校验 **13 条固定 URL + 最新一篇（共 14 条，含中文 slug）** 并比对线上/本地 `search-index.json` 字节数；出现 BAD 不自动回滚，按摘要里的回滚命令处理。
6. **博文与诗词唯一事实源**：新文章直接写 `src/content/blog/<标题>.md`，可用 `npm run new "标题"` 脚手架创建。`src/data/poetry-wall.json` 已改为构建期与发布期由 `scripts/sync-poetry-wall.mjs` 自动同步，**禁止手工编辑该 JSON 文件**。发布执行 `npm run pub`（即 `pwsh -NoProfile -File scripts\publish.ps1`）一键提交、同步、构建、部署与校验。
7. **诗词墙跳转 slug 的唯一权威源是内容集合的 `post.id`**：`src/pages/poems/index.astro` 在构建期用 `getCollection('blog')` 按标题映射后注入岛的 props。**禁止用文件名或标题推导 slug** —— Astro 的 glob loader 会小写化 ASCII 并删掉 `.`/`·`/`，` 等标点（`Eden.md` → `eden`、`永遇乐.voyager_01.md` → `永遇乐voyager_01`）。2026-10-04 曾用「空格换短横线」的近似算法，导致诗词墙 **39/81 个链接 404**。改动此处后，务必比对 `dist/poems/index.html` 的 props 里所有 slug 与 `dist/posts/` 的目录名（应 81/81 命中）。

**六个已踩的坑（改脚本时务必注意）**

- **Windows 版 `bsdtar`（`C:\WINDOWS\system32\tar.exe`）的 `-tzf` 清单是 CRLF 结尾**，拿它做 `grep -v '/$' | sort | comm` 会全错（实测 124 个文件被算成 39 条、91 条“多余”）。**清单比对一律放在服务器上做**（Ubuntu GNU tar 输出 LF）；本地只负责打包，不解包、不列清单。
- **PowerShell here-string 管道进 `ssh "bash -s"` 会带 CRLF**，远端把 `\r` 当命令的一部分（实测 `xargs` 报 `md5sum\r: No such file or directory`、`tail -1` 报 `option used in invalid context`）。`publish.ps1` 的 `Invoke-Remote` 统一 `-replace "\r",""` 后再发送，改这段时不要去掉。
- **Windows 版 `bsdtar` 会把 Windows 的文件模式写进归档**（目录 777、文件 666），GNU tar 解压时照搬，线上权限被放宽（2026-10-05 首次实跑即把全站从 755/644 变成 777/666）。因此远端脚本解压后必须 `find -type d -exec chmod 755` + `find -type f -exec chmod 644` 再 `chown www:www`，这三步不能省。发布后可用 `find <站点根> -type d -printf '%m\n' | sort | uniq -c` 与 `-type f` 版核对：目录应全为 755、文件应全为 644（**具体个数随文章增减变化，不要记死数字**；2026-10-04 那次是 108 个目录、126 个文件）。
- **远端清单过滤必须 `grep -v '^$'`**：`tar` 的根条目 `./` 经 `sed 's|^\./||'` 后是空行，不滤掉会让 `comm` 误报「缺失 1 个文件」。
- **`scripts/publish.ps1` 必须保存为 UTF-8 with BOM**：Windows PowerShell 5.1 没有 BOM 时按系统 ANSI 代码页解码整个文件，中文被解错后直接抛 **60 个解析错误**（`Unexpected token '}'`），脚本完全无法运行（2026-10-04 实测）。用编辑器另存时注意别把 BOM 丢掉；`pwsh` 7 不受影响，所以只用 7 测试会漏掉这个坑。**2026-10-06 补充实测：程序化改写（本机用的编辑工具）会静默吃掉 BOM**，改完必须验字节：`[System.IO.File]::ReadAllBytes($p)[0..2]` 应为 `239,187,191`；并用 `powershell.exe -NoProfile` 跑一次 `Parser::ParseFile` 复核（PS 5.1 才是暴露这个坑的引擎）。
- **任何会写文件的步骤都要在 `-DryRun` 下跳过**：`publish.ps1` 步骤 1 会跑 `sync-poetry-wall.mjs` 重写 `src/data/poetry-wall.json`，曾因缺 `-not $DryRun` 守卫让 dry-run 改动了工作区（2026-10-04 实测 mtime 变化）。

**本机依赖**：Node 24 + `npm`、`git`、系统 `tar`/`curl`、`ssh`/`scp`（OpenSSH 9.5）。**本机没有 `rsync`**，所以是全量发布（2026-10-20 实测产物 148 个文件 / 4,747 KB，`tar.gz` 654 KB，上传约 1–2 秒）。

## 七、2026-10-06 新增的模块与入口

| 新增 | 作用 | 注意 |
|---|---|---|
| `src/utils/excerpt.js` | 正文 → 单行纯文本摘要（`toExcerpt`），供 `meta description` 与 RSS 共用 | 只做粗粒度去标记，不是 Markdown 解析器 |
| `src/utils/reading.js` | 字数统计与预计阅读时长（`countWords` / `readingMinutes`，中文按 350 字/分钟） | 文章页顶部展示，口径只在这里改 |
| `src/utils/poem-card.js` | 笺纸卡片 canvas 渲染（`splitPoemGroups` / `splitGroupsFromHtml` / `renderPoemCard` / `canvasToPngBlob`） | 竖排、单句按标点断列；**每幅最多 10 列（`BAND_COLUMNS`），超出的长调换下一幅**——不分幅时《水龙吟》会排成 2486px 宽的窄带；卡片宽度按标题实测字宽兜底，防止长标题被裁；字体走系统字体栈，导出字形随本机字体变化 |
| `src/components/PoemCardPanel.vue` | 卡片「预览 + 下载 + 复制」面板（自己没有触发按钮） | 文章页与诗词墙两个入口共用；`watch(title/groups)` 在新诗上重画；复制依赖 `ClipboardItem` + 安全上下文（https 或 localhost），失败会如实提示 |
| `src/components/PoemCardExport.vue` + `PoetryWall.vue` 的「卡片」按钮 | 两个导出入口：文章页就地展开预览；诗词墙用就地 `fixed` 浮层（`z-[150]`，高于图片 lightbox 的 `z-50`） | 诗词墙数据是**单卡片轮播**，正文来自 `src/data/poetry-wall.json` 的 `content` 字段（HTML，故走 `splitGroupsFromHtml`，与文章页的 markdown 入口分开）。浮层必须留在 `.poetry-wall-wrapper` 内且**不在** `overflow-hidden` 的那张 poem 卡片里，并继续禁止 `<Teleport>` |
| `src/components/poetry/RhymeLookupDrawer.vue` | 填词页「韵书速查」抽屉：单字反查韵部 / 同韵字 / 跨韵书对照 | **复用** `poetry-engine/core/rhymeChecker.js` 的 `RHYME_BOOKS`，**不要**再 fetch 一次 JSON |
| `src/pages/rss.xml.js` | RSS 2.0 订阅源（`/rss.xml`） | 链接 slug 必须用 `post.id` 推导（同第六节硬规则 7） |
| `src/pages/posts/[slug].astro` 的字数与目录段 | 文章页「字数 · 预计阅读时长」+ 长文折叠目录 | 目录只在 `h2`/`h3` 合计 ≥ 3 时出现；当前 81 篇诗词都没有 `##` 标题，故通常不渲染 |
| `public/robots.txt`、`public/og-default.png`、`scripts/make-og-image.py` | robots 声明；默认社交分享图（1200×630）及其生成脚本 | 生成脚本用 Pillow，**不是项目依赖**，只在需要重做图时手工跑一次 |
| `astro.config.mjs` 的 `sitemap()` | 构建期生成 `sitemap-index.xml` / `sitemap-0.xml` | `/blog` 是 redirects 生成的跳转页，已在 filter 里排除 |

两处配套改动：

- `src/components/SearchModal.vue` 的 `goToPost` 改为动态 `import('astro:transitions/client')` 后调 `navigate()`，**不再整页跳转**；用动态 import 是因为该虚拟模块仅客户端可用，静态 import 会被构建期的 SSR 解析到，取用失败时回退整页跳转。
- `scripts/publish.ps1` 的 `$required` 与线上 curl 校验表已加入 `rss.xml` / `robots.txt` / `sitemap-index.xml` / `og-default.png`。

## 八、2026-10-09 新增的装饰性交互层

规划与逐项验收清单见 [TODO-INTERACTIVE.md](TODO-INTERACTIVE.md)（8 个任务全部完成）。

| 新增 | 作用 | 注意 |
|---|---|---|
| `src/scripts/motion.js` | **唯一**的降级判定与换页生命周期入口：`finePointer()` / `prefersReducedMotion()` / `decorationEnabled()` / `onPageLoad()` / `onBeforeSwap()` / `createRafLoop()` / `watchDecoration()` / `fitCanvas()` / `cssRgb()` | 由 BaseLayout 以 `<script src>` 引入 → Astro 打包成模块，**每页只执行一次**、换页不重跑；模块级代码不能假设会重跑，页面级初始化一律走 `onPageLoad()` |
| `src/scripts/stamp-ripple.js` | 落印涟漪（Task 1.1） | 只在 document 上注册一次；跳过 `a/button/input/summary/[role=button]` 等交互元素与 `[data-no-ripple]`；120ms 节流；样式随脚本注入（无 JS 时零成本），`z-index:45` 低于吸顶导航与所有弹层 |
| `src/scripts/ink-cursor.js` | 水墨游丝光标（Task 1.2） | **保留系统原生光标**（用户拍板），游丝只是拖尾 canvas（`#shiro-ink-cursor`，`z-index:160`、`pointer-events:none`）；换页后 body 子节点被替换，靠 `canvas.isConnected` 在下一帧补挂；关闭时连节点一起摘掉 |
| `src/scripts/paper-tilt.js` | 宣纸 3D 微倾 + 反光（Task 2.1/2.2） | 只写 CSS 变量（`--tilt-x/--tilt-y/--sheen-x/--sheen-y/--sheen-opacity`），位移与微光由 `global.css` 的 `[data-tilt]` 消费；目标是首页 5 入口卡 + `/categories` + `/tags` 索引卡——**不含** `/archives`（那里单篇是裸 `<article>` 行，只有年份区块是 `paper-card`） |
| `src/components/PoemFortune.vue` + `src/data/poem-quotes.json` | 拈阄·抽诗签（Task 3.1） | 首页右下角触发；浮层**就地 fixed**（禁 Teleport），必须挂在没有 `transform/filter/backdrop-filter` 的祖先下——首页那个 `animate-fade-in` 容器**不能**包它（keyframes 带 transform，包含块会一直存在）。slug 规则见下方第 6 条 |
| `src/components/ReadingSeal.vue` | 朱砂印阅读进度 + 点击回顶（Task 4.1） | `data-progress` 同时供无障碍标签与浏览器断言；`prefers-reduced-motion` 下回顶退化为瞬时跳转 |
| `src/components/YukiSnow.vue` + `SnowToggle.vue` + `src/scripts/snow-state.js` | 随风碎雪 + 页脚开关（Task 5.1） | 雪层 `fixed z-0` + `pointer-events:none`；开关存 `localStorage['yuki-snow']`（默认开启）；`snow-state.js` 是两个岛之间的**唯一**状态源 |

### 本轮新增的硬规则与坑点（都踩过并有实测证据）

1. **禁止把两条媒体查询合并成一次 `matchMedia`**。`matchMedia('(a), (b)')` 的 `matches` 是「任一命中」，`change` 只在整体布尔值翻转时触发：精细指针恒为真时，单独切换 `prefers-reduced-motion` 不会让它翻转——实测一次开/关切换收到 **0** 个 change 事件（两条单一查询各 1 个），降级与恢复**双向失效**。统一用 `watchDecoration()`。
2. **按帧推进的位移/衰减必须按帧间隔换算**。本机 headless Chrome 实测 rAF 为 **145fps**；按帧写死会让高刷屏上雪下得快 2.4 倍、游丝 138ms 就消失。基准取 `1000/60`，并把 `dt` 夹在 64ms 内（防后台切回时一帧跳出屏幕）。
3. **不要给 `main` / `footer` 加 `z-index`**。雪层是 `fixed z-0`，`main`/`footer` 只要 `position: relative` 就能靠 DOM 顺序压在它上面；一旦加 `z-index` 就会建出层叠上下文，把内部 `fixed` 挂件（阅读印章 `z-40`）关在里面，反被排在后面的 footer 盖住（实测：页底 `elementFromPoint` 命中 footer，点击直接失败）。
4. **游丝清空后不能靠「数组末项」判断是否追加点**。数组被清空时 `!last` 恒真，会每帧补推一个新点，`points` 永远在 0/1 之间循环、收不干净。改与独立的 `lastPushX/Y` 比较。
5. **昼间态碎雪必须靠墨边勾轮廓**。纯白填充在 `#f9f8f5` 宣纸上不可见；且 canvas 的 `globalAlpha` 被填充与描边共用，若描边沿用填充的透明度（0.28~0.73），0.22 的墨边再乘一次只剩不到 5%。描边要用独立的 `globalAlpha`。
6. **`poem-quotes.json` 只存 `title` + `quote`，slug 必须构建期映射**：`poetry-wall.json` 的 `slug` 字段**只有 42/81 命中**真实 `dist/posts/` 目录名（`Eden`→`eden`、`永遇乐.voyager_01`→`永遇乐voyager_01`、`登阁.别南苑既久`→`登阁别南苑既久`），照抄就是复现 2026-10-04 的 39/81 死链。首页在构建期用 `getCollection('blog')` 按 `post.data.title` 映射（同硬规则 7）。
7. **`src/scripts/` 的脚本由 Astro 打包成模块**：`<script src="../scripts/x.js">` 会被转成 `import "<src>"`（证据：`node_modules/astro/dist/vite-plugin-astro/index.js:142-145`）。**不要**改用 `is:inline`，否则每次换页都会重跑并重复注册 document 监听。
8. **View Transitions 会抹除运行时动态注入的 `<style>` 标签（2026-10-09）**：`ClientRouter` 换页时用新页面 SSR 的 `<head>` 替换当前文档，通过 `document.head.appendChild(style)`（如 `motion.js` 的 `injectStyle`）动态塞入的样式标签全部丢失。模块脚本（如 `ink-cursor.js`、`stamp-ripple.js`）只执行一次、状态标志位（`listening=true` / `bound=true`）依然保留，因此换页后不会重新执行注入逻辑。结果是 `#shiro-ink-cursor` 失去 `position: fixed`，降级为默认的 `position: static` 被挤在页面最底端（`top: 1000px+`），引发**首页面重合但子页面上鼠标与光标严重垂直错位**。**修复**：装饰性样式的核心定位与关键帧一律写入静态打包的 `src/styles/global.css`（Vite 产物跟随全站 link，换页永远保留），且在 `ensureCanvas()` 写入内联样式双重防御（`position: fixed; inset: 0; pointer-events: none; z-index: 160`）。

**发布门禁**：本次**没有新增 dist 根级入口**（新脚本与新组件都被打进 `dist/_astro/` 的哈希文件），所以 `scripts/publish.ps1` 的 `$required` 与线上 curl 校验表**无需改动**。

## 九、2026-10-10 新增：站内音乐播放器（网易云歌单）

全站左下角常驻的悬浮播放器。折叠态是一枚印章钮（播放中带朱砂小点），展开是纸卡面板
（可滚动曲目列表 + 官方播放条）。放左下角是因为右下角已被占用（首页抽诗签 `z-60`、文章页阅读印章 `z-40`）。
本模块**不需要后端、不需要 Cookie、不改服务器**；音频流量直连网易云 CDN，不占本站服务器带宽。

| 新增 | 作用 | 注意 |
|---|---|---|
| `src/data/playlist.config.json` | 歌单 ID 的唯一配置点 | 换歌单只改这里，然后跑 `npm run sync:playlist` |
| `scripts/sync-playlist.mjs` | 构建期抓网易云歌单 → `public/playlist.json` | **刻意不进 `npm run build`**（构建不应依赖外网）；抓取失败保留旧文件并 exit 1；歌单未变化跳过写入 |
| `public/playlist.json` | 歌单数据（用户歌单 138 首约 18 KB） | 生成型数据，禁止手改（同 `gallery.json`、`cipai.json`） |
| `src/components/YukiPlayer.vue` | 播放器 UI + 官方 iframe 的创建与定位 | iframe **不在模板里**，由脚本挂到 `<html>` 下；**VIP（`fee=1`）行走 `<a target="_blank">` 新标签页播放**，见下方坑点 7 |
| `BaseLayout.astro` | `<YukiPlayer client:idle transition:persist="yuki-player" />` | persist 名必须显式，且每页 SSR 都要输出该标记 |

### 本轮的硬规则与坑点（都有实测证据）

1. **官方播放器 iframe 必须挂在 `<html>` 下，不能留在 `<body>` 内**。`ClientRouter` 换页走
   `swapBodyElement` 的 `document.body.replaceWith(newBody)`（`node_modules/astro/dist/transitions/swap-functions.js:42`），
   整个 `<body>` 被替换；而**被 DOM 搬运的 iframe 会重载** —— 实测 `iframe.contentWindow` 在
   `document.body.appendChild()` 前后**不是同一个对象**（`sameWindowProxy: false`），音乐必然中断。
   挂到 `document.documentElement` 下可完全绕开这次替换：实测换页前埋的引用，在**连续 3 次客户端导航**
   （文章页 → 归档 → 标签 → 首页）后仍为 `sameObject: true` / `sameContentWindow: true`。
   副作用：`<html>` 的直接子元素虽不合规范，但 Chromium 实测可正常渲染
   （`htmlChildTags: "HEAD,BODY,IFRAME"`，截图正常）；**Safari / Firefox 尚未实测**，换浏览器时先确认播放条可见。

2. **iframe 的定位样式必须 inline + `global.css` 双写**。同第八节坑点八：换页时 `<head>` 被整体替换，
   只靠样式表会在换页瞬间丢掉 `position: fixed`。`syncFrameRect()` 每次写 inline 几何，
   `global.css` 的 `#yuki-player-frame` 只作兜底。另：面板**不要做 transform 位移/缩放动画**，
   否则占位区 `getBoundingClientRect()` 随动画变化会让 iframe 对不齐（现只做透明度过渡）。

3. **音频直链已经拿不到**（2026-10-10 实测）：`/song/media/outer/url?id=X.mp3` 对试过的 4 首
   **全部 302 → `/404`**；未加密的 `/api/song/enhance/player/url` 返回 `code:-110`、`url:null`、`fee:1`，
   即**必须带登录 Cookie**。故站内播放改走官方外链播放器 iframe，歌单元数据的正确取法见第 8 条。

4. **歌单 JSON 的比较必须排除 `cover`**。网易云会在 `p1`~`p4.music.126.net` 之间轮换封面域名
   （实测资源路径完全一致、仅 host 不同），纳入比较会让每次执行都判为「有变化」、产生 `updatedAt` 假 diff。

5. **`auto=1` 会真的自动出声，但只对「可播放」的曲目生效**（2026-10-11 用户在真实浏览器实测：
   「有的可以自动播放，其余的播放不了」）。这修正了此前仅凭 headless 得出的保守结论 ——
   headless 下带不带 `allow="autoplay"` 都停在 `00:00`，分辨不出可播与不可播。
   能播的一点即响；VIP 且未登录的则不动。UI 仍保留官方播放条，必要时可手动点 ▶。

6. **收起面板只隐藏 iframe（`display:none`）、不销毁**，音乐才会继续；触发钮上的朱砂小点即「正在播放」提示。
   销毁 iframe 会直接掐断播放。

7. **VIP 曲目改走「新标签页」，不要留在站内 iframe**（2026-10-20 由用户实测修正 10-11 的结论）。
   10-11 曾假设「同一浏览器登录过网易云的访客能在嵌播放器里播 VIP」，**实测不成立**：点击 VIP 曲目后
   播放条停在 `00:00`、无任何声响，即使已登录会员并刷新。根因是**第三方上下文的 Cookie**：站内
   iframe 到 `music.163.com` 属跨站，浏览器不会把 `SameSite=Lax` 的 `MUSIC_U` 登录 Cookie 发进去，
   播放器拿到的是未登录身份（免费曲目不受影响，所以只有 VIP 行「点了没反应」）。
   现做法：`fee === 1` 的行渲染成 `<a target="_blank" href="https://music.163.com/song?id=<id>">`，
   点击后在**顶层新标签页**播放（Cookie 正常携带）；面板用 `notice` 说明原因，并保留「在网易云查看歌单」链接。
   **不要把 VIP 行改回 `<button>` + 嵌 iframe**；`fee=0` / `fee=8` 仍走原 iframe。

8. **`/api/playlist/detail` 对普通歌单只给前 10 首，必须改用 v3 接口**（2026-10-11 由用户发现
   「歌单有 138 首却只抓到 10 首」后定位）。未登录请求普通歌单时，旧接口的 `trackCount` 与 `tracks`
   **双双被压成 10**（实测同一个真实 138 首的歌单报 `trackCount: 10`），且**不报任何错**，因此极易漏掉；
   只有官方榜单（热歌榜）才给全量，最初拿热歌榜验证时正是被这一点骗过。`/api/playlist/track/all`
   已下线（`code 404`），`/api/playlist/detail?...&n=1000&s=0` 也没用。可行组合：
   **`/api/v3/playlist/detail?id=X&n=1000&s=0`**（给真实 `trackCount` + 完整 `trackIds`，元素形如
   `{id, v, at, ...}`，要取 `.id`）→ **分批 `/api/song/detail?ids=[...]`**（50 个一批避免 URL 过长，
   返回含 `fee`）→ 按 `trackIds` 原顺序组装。`declaredCount` 与实际条数不等即说明有歌下架/无版权。

**发布门禁**：`playlist.json` 是运行时会 fetch 的 dist 根级文件，已加入 `scripts/publish.ps1` 的
`$required`（第 240–242 行）与线上 curl 校验表（第 429–432 行）。改完照例复核 BOM 与 PS 5.1 解析 ——
本轮**再次踩到「程序化改写吃掉 BOM」**（改后前三字节变成 `60,35,10`），回补为 `239,187,191` 后
`Parser::ParseFile` 通过。

## 十、当前状态与待办（2026-10-20 核实）

本节是唯一一份「截至某日」的现状快照；数值变化时直接改这里，不要散落到上文。

| 项 | 实测 |
|---|---|
| 仓库 | `main` 工作区干净；本地有 **4 个提交未推送**（`git log origin/main..main`：播放器 2 个 + 文档同步 + VIP 播放修复） |
| 构建 | `npm run build` 全绿：107 页 / 7.9s；`dist/` 148 个文件 / 4,747 KB；HTML 108 个 / 2,863 KB；`tar.gz` 654 KB |
| 内容 | 文章 81、诗词墙 81、金句 81、相册 353、词牌 153、歌单 138（VIP 65 / 付费 65 / 免费 8） |
| 一致性 | 诗词墙 slug 81/81 命中 `dist/posts/`；金句标题 81/81 命中 frontmatter；`dist/posts/` 目录数 == `src/content/blog/*.md` == 81 |
| 运行时 | 岛数 `/` 7、`/archives` 6、`/poetry` 8、文章页 8；`agent-browser errors` 为空；播放器 138 首 = 65 个 VIP 新标签页链接 + 73 个站内 iframe 按钮，非 VIP 首次点曲才创建 iframe、客户端换页后仍为同一对象且全局仅 1 个 |
| 线上 | 首页、`/search-index.json`（26,400 字节，SHA-256 与本地产物相同）、`/rss.xml`、`/sitemap-index.xml` 均 200；**`/playlist.json` 404** |

待办（涉及推送/发布，需用户确认后执行）：

1. `npm run pub` 发布 10-11 的站内播放器改动；发布脚本的校验表已含 `/playlist.json`，缺文件会直接 BAD。
2. `git push origin main` 推送上述 4 个提交。
3. README 中原先指向 `../docs/*.md` 的链接已确认失效（`../docs` 不存在），2026-10-20 已清理并改为指向本地文档。
