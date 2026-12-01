import { defineConfig } from 'vitest/config';

/**
 * vitest 配置 — 只跑纯逻辑层测试（不涉及 Astro/Vue 组件）。
 *
 * 为什么必须走 vitest（而不是裸 `node --test`）：
 *   core 模块用 `import x from '../data/rhymes/xinyun.json'` 静态导入 JSON，
 *   Node 原生 ESM 不会给 `.json` 加默认导出，必须由 Vite 的 JSON 插件转换。
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'src/poetry-engine/**/*.test.js',
      'scripts/**/*.test.js'
    ],
    reporters: 'default'
  }
});
