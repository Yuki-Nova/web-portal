# poetry-engine

填词引擎的纯算法层：平仄分析、押韵校验、格律匹配、多音字辅助。
不依赖 Vue / Astro / DOM，输入字符串，输出纯数据对象；前端可以用任何框架重写而不动这里。

## 入口

```js
import {
  analyzeLine, analyzeText,
  getRhymeGroup, getRhymeGroups, checkRhyme, extractRhymeChars, defaultRhymeBook,
  matchPattern, collectErrors,
  isMultiTone, getCandidates, suggestReading, findAllMultiTone,
  RHYME_BOOKS, RHYME_BOOK_LABELS
} from '../src/poetry-engine/index.js';
```

`index.js` 只是汇总导出。`core/*.js` 的深路径导入（如 `core/toneAnalyzer.js`）继续可用，行为未变。

> 运行环境：core 模块用 `import x from '../data/xxx.json'` 静态导入 JSON，
> 需要 Vite / Astro / vitest 这类会做 JSON 转换的打包器；不能用裸 `node` 直接执行。

## 公开函数

### 平仄分析 — `core/toneAnalyzer.js`

| 函数 | 签名 | 说明 |
|---|---|---|
| `analyzeLine` | `(line, rhymeBook?) => ToneChar[]` | 单句逐字分析；空串/非字符串返回 `[]` |
| `analyzeText` | `(text, rhymeBook?) => ToneChar[][]` | 按 `\n` 切行，**不 trim、不过滤空行**，输出行号与输入一一对应 |

`ToneChar = { char, tone, isMulti }`，`tone` 取值：

| 值 | 含义 |
|---|---|
| `'平'` / `'仄'` | 单声调字 |
| `'多音'` | 平仄表标 `多` 的字（数据里的 `多` 会被归一成 `多音`；`isMulti=true`） |
| `'?'` | 三张平仄表都未收录 |
| `'skip'` | 空白字符（不参与格律比对） |
| `'punct'` | 中英文标点（不参与格律比对，含 `“”‘’「」『』〈〉《》〔〕【】·～` 等） |

### 押韵校验 — `core/rhymeChecker.js`

| 函数 | 签名 | 说明 |
|---|---|---|
| `getRhymeGroup` | `(char, rhymeBook?) => string \| null` | 首个命中的韵部（`custom.json` 覆写优先） |
| `getRhymeGroups` | `(char, rhymeBook?) => string[]` | 全部韵部（多音字可跨部） |
| `checkRhyme` | `(rhymeChars, rhymeBook?) => RhymeResult` | 按连续同 `rhymeType` 分段校验，支持转韵 |
| `extractRhymeChars` | `(lineResults, sentenceMetas) => RhymeChar[]` | 从逐句结果取每句最后一个非空白/非标点字 |
| `defaultRhymeBook` | `(patternType?) => string` | 体裁字符串含「词」→ `'cilin'`，否则 `'xinyun'` |

`checkRhyme` 的行为要点：

- 韵脚按「连续同 `rhymeType`」分段（run-length）；段内必须同韵部，段间互不比较（虞美人式转韵）。
- 段内基准 = 多数票韵部；多音字的每个韵部各投一票，含基准即算同部。
- 韵脚少于 2 个 → 直接 `valid: true`。
- 全部韵脚都未收录时 `neighborWarning` 非空。
- `errors[].index` 是该韵脚字在**全部**韵脚中的全局序号（跨段唯一），另有
  `segmentIndex`（段内序号）与 `segment`（段序号），`line` 为原行号。

`RhymeResult = { valid, group, rhymeBook, rhymeBookLabel, allSame, errors, neighborWarning }`；
`errors[] = { char, group, index, segmentIndex, segment, line }`。

### 格律匹配 — `core/patternMatcher.js`

| 函数 | 签名 | 说明 |
|---|---|---|
| `matchPattern` | `(lineResults, template, rhymeBook?) => MatchCell[][]` | 逐字比对模板；`template` 即 `Pattern.sentences` |
| `collectErrors` | `(matchResults, rhymeResult) => PoetryError[]` | 汇总出律、未收录、出韵三类错误 |

`MatchCell = { char, expected, actual, isRhyme, rhymeGroup, status }`，`status`：

| 值 | 含义 |
|---|---|
| `'ok'` | 平仄正确 |
| `'tone-error'` | 出律 |
| `'multi-tone'` | 多音字，待人工判断（不计入错误表） |
| `'unknown'` | 未收录；**输入行数多于模板时，多出的整行也标 `unknown`** |
| `'skip'` | 空白/标点 |
| `'ok-rhyme'` / `'rhyme-warn'` | 韵脚字满足/不满足 `rhymeType` 的声调要求 |

`PoetryError = { line, col, char, type, message }`，`type` 为 `'tone' | 'unknown' | 'rhyme'`。
押韵错误的 `col` 为 `-1`（列号由前端用 `line` 在匹配结果中定位）。

### 多音字辅助 — `core/charClassifier.js`

| 函数 | 签名 | 说明 |
|---|---|---|
| `isMultiTone` | `(char) => boolean` | 平仄表标 `多` 或在内置候选表里 |
| `getCandidates` | `(char) => {reading, tone, meaning}[]` | 内置 18 个多音字的候选读音；表外返回 `[]` |
| `suggestReading` | `(char, prevTone, nextTone) => candidate \| null` | 「邻字平仄交替」启发式：前字仄→建议平声，前字平→建议仄声；取不到时返回第一个候选 |
| `findAllMultiTone` | `(lineResults) => {line, col, char, candidates, suggested}[]` | 批量定位文本中的多音字 |

## 数据与结构

```
data/
├── tones-modern.json   # 现代表：字 → '平'|'仄'|'多'（约 6.7k 字）
├── tones-classic.json  # 中古表：字 → '平'|'仄'|'多'（约 8.2k 字）
├── tones.json          # 历史合并表，仅当所选韵书表未收录时回退
├── custom.json         # 人工覆写：tones.{字} 与 rhymes.{韵书}.{字}，优先级最高
├── rhymes/
│   ├── xinyun.json     # 中华新韵 14 韵部
│   ├── pingshui.json   # 平水韵 105 韵部
│   └── cilin.json      # 词林正韵 19 韵部
└── patterns/shige.json # 五绝/七绝/五律/七律 8 种格律模板
```

- **平仄表** `ToneTable = Record<字, '平'|'仄'|'多'>`。
- **韵书** `RhymeBook = { name, groups: [{ name, chars: string[] }] }`；
  `groups` 的顺序就是查字时的命中顺序（多韵部字取首个时依赖它）。
- **格律模板** `Pattern = { id, name, type, charCount, sentences }`；
  `sentences[] = { index, length, pattern: string[], isRhyme, rhymeType }`，
  `pattern` 逐字取值 `'平' | '仄' | '可平可仄' | '韵脚'`。

### 韵书 ↔ 平仄表

| 韵书 key | 显示名 | 使用的平仄表 |
|---|---|---|
| `xinyun` | 中华新韵 | `tones-modern.json` |
| `pingshui` | 平水韵 | `tones-classic.json` |
| `cilin` | 词林正韵 | `tones-classic.json` |

查平仄的优先级：`custom.json` 覆写 → 上表所选平仄表 → `tones.json` 合并表 → 未收录（`?`）。
未知韵书按中古表处理（兼容旧调用）。

## 测试

```bash
npm test        # vitest run，覆盖 core 算法、公共入口与 scripts/ 下的构建期脚本
```

用例在 `core/__tests__/`（多为表征测试，钉住当前行为）、`__tests__/index.test.js`（公共入口契约），
以及 `scripts/__tests__/`（`extract-gallery.js` 的解析/校验/原子写、`new-post.mjs` 的 frontmatter 转义）。
`rhymeChecker` 的索引实现保留了一份「原始线性扫描」参考实现做逐字一致性比对（三本韵书全部字 + 表外字）。
