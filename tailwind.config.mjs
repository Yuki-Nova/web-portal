/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // 颜色走 RGB 通道变量，保证 Tailwind 3 透明度修饰符正常生成
        canvas: 'rgb(var(--color-canvas-rgb) / <alpha-value>)',
        surface: 'rgb(var(--color-surface-rgb) / <alpha-value>)',
        'surface-elevated': 'rgb(var(--color-surface-elevated-rgb) / <alpha-value>)',
        ink: 'rgb(var(--color-ink-rgb) / <alpha-value>)',
        'ink-muted': 'rgb(var(--color-ink-muted-rgb) / <alpha-value>)',
        'ink-faint': 'rgb(var(--color-ink-faint-rgb) / <alpha-value>)',
        'border-paper': 'var(--color-border)',
        indigo: 'rgb(var(--indigo-rgb) / <alpha-value>)',
        seal: 'rgb(var(--color-seal-rgb) / <alpha-value>)',
        'seal-soft': 'var(--color-seal-soft)',
        amber: 'rgb(var(--color-amber-rgb) / <alpha-value>)',
      },
      fontFamily: {
        serif: ['"Zhuque Fangsong"', '"Noto Serif SC"', '"STFangsong"', '"FangSong"', '"仿宋"', '"Songti SC"', 'serif'],
        poem: ['"LXGW WenKai Screen"', '"LXGW WenKai"', '"Kaiti SC"', '"STKaiti"', '"KaiTi"', '"楷体"', '"Noto Serif SC"', 'serif'],
        sans: ['"Noto Sans SC"', '"Source Han Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Sarasa Mono SC"', 'ui-monospace', 'Consolas', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '0px',
        sm: '0px',
        md: '0px',
        lg: '0px',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'wenku-line': {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.32s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'wenku-line': 'wenku-line 0.26s cubic-bezier(0.2, 0.8, 0.2, 1) both',
      },
    },
  },
  plugins: [],
};
