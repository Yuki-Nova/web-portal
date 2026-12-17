/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--bg-rgb) / <alpha-value>)',
        surface: 'rgb(var(--surface-rgb) / <alpha-value>)',
        'surface-elevated': 'rgb(var(--surface-2-rgb) / <alpha-value>)',
        ink: 'rgb(var(--text-rgb) / <alpha-value>)',
        'ink-muted': 'rgb(var(--muted-rgb) / <alpha-value>)',
        'border-paper': 'var(--line)',
        accent: 'rgb(var(--accent-rgb) / <alpha-value>)',
        'accent-2': 'rgb(var(--accent-2-rgb) / <alpha-value>)',
        indigo: 'rgb(var(--accent-rgb) / <alpha-value>)',
        seal: 'rgb(var(--seal-rgb) / <alpha-value>)',
        'seal-soft': 'var(--seal-soft)',
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Songti SC"', '"STSong"', 'serif'],
        poem: ['"Noto Serif SC"', '"LXGW WenKai"', '"Kaiti SC"', '"Songti SC"', 'serif'],
        sans: ['"Inter"', '"Noto Sans SC"', '"PingFang SC"', '"HarmonyOS Sans SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Sarasa Mono SC"', 'ui-monospace', 'Consolas', 'monospace'],
      },
      borderRadius: {
        seal: '2px',
        sm: '4px',
        md: '8px',
        lg: '14px',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'astrolabe-line': {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.36s cubic-bezier(0.22, 1, 0.36, 1) both',
        'astrolabe-line': 'astrolabe-line 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
