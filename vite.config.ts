/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Markdown from 'unplugin-vue-markdown/vite'
import { katex } from '@mdit/plugin-katex'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@packages-cs-calculator': fileURLToPath(new URL('./src/packages/cs-calculator', import.meta.url)),
      '@packages-diagram-loads': fileURLToPath(new URL('./src/packages/diagram-loads', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    testTimeout: 30000,
    projects: [
      { extends: true, test: { name: 'app', include: ['tests/**/*.test.ts'] } },
      { extends: true, test: { name: 'cs-calculator', include: ['src/packages/cs-calculator/tests/**/*.test.ts'] } },
      { extends: true, test: { name: 'diagram-loads', include: ['src/packages/diagram-loads/tests/**/*.test.ts'] } },
    ],
  },
  plugins: [
    vue({ include: [/\.vue$/, /\.md$/] }),
    // .md files are compiled into Vue components; $...$ / $$...$$ math is rendered by KaTeX
    Markdown({
      wrapperClasses: 'markdown-body',
      markdownSetup(md) {
        // markdown-exit is runtime-compatible with markdown-it plugins, but its types differ
        md.use(katex as never, {
          // KaTeX keeps the TeX source in the markup; v-pre stops Vue reading {{ }} in it as interpolation
          transformer: (html: string) => html.replace(/^<(\w+)/, '<$1 v-pre'),
        })
      },
    }),
  ],
})
