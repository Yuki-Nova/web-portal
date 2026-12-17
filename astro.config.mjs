// @ts-check
import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

/**
 * 将诗词段落内的单个软换行转为 <br>，确保绝句/律诗/词在详情页逐句清晰折行。
 */
function remarkPoemBreaks() {
  return (tree) => {
    const walk = (node) => {
      if (!node || !Array.isArray(node.children)) return;
      if (node.type === 'paragraph') {
        const next = [];
        for (const child of node.children) {
          if (child.type === 'text' && child.value.includes('\n')) {
            const parts = child.value.split(/\r?\n/);
            parts.forEach((part, idx) => {
              if (part) next.push({ type: 'text', value: part });
              if (idx < parts.length - 1) next.push({ type: 'break' });
            });
          } else {
            next.push(child);
          }
        }
        node.children = next;
      } else {
        for (const child of node.children) walk(child);
      }
    };
    walk(tree);
  };
}

export default defineConfig({
  site: 'https://yukinova.top',
  output: 'static',
  redirects: {
    '/blog': '/poems',
  },
  markdown: {
    remarkPlugins: [remarkPoemBreaks],
  },
  integrations: [
    vue(),
    tailwind({
      applyBaseStyles: false,
    }),
    sitemap({
      filter: (page) => !page.includes('/blog'),
    }),
  ],
});
