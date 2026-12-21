import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const questionFile = new URL('./src/data/questions.json', import.meta.url);
const questionImporter = normalizePath(
  fileURLToPath(new URL('./src/data/builtinQuestions.ts', import.meta.url)),
);
const questionBankId = '\0builtin-question-bank';
const questionChunks = ['questions-part-1', 'questions-part-2'];
const questionChunkIds = questionChunks.map((name) => '\0' + name);

function splitBuiltinQuestions(): Plugin {
  let questions: unknown[] = [];

  return {
    name: 'split-builtin-questions',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      this.addWatchFile(fileURLToPath(questionFile));
      const bank = JSON.parse(readFileSync(questionFile, 'utf8')) as { questions?: unknown };
      questions = Array.isArray(bank.questions) ? bank.questions : [];
    },
    resolveId(source, importer) {
      if (source === './questions.json' && importer && normalizePath(importer) === questionImporter) {
        return questionBankId;
      }
      if (importer === questionBankId && questionChunkIds.includes(source)) {
        return source;
      }
    },
    load(id) {
      if (id === questionBankId) {
        const imports = questionChunkIds.map(
          (chunk, index) => 'import part' + index + ' from ' + JSON.stringify(chunk) + ';',
        );
        return imports.join('\n') + '\nexport default { questions: [...part0, ...part1] };';
      }

      const index = questionChunkIds.indexOf(id);
      if (index === -1) return;

      const size = Math.ceil(questions.length / questionChunkIds.length);
      const start = index * size;
      return 'export default ' + JSON.stringify(questions.slice(start, start + size)) + ';';
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            ...questionChunks.map((name, index) => ({
              name,
              test: (id: string) => id === questionChunkIds[index],
            })),
            { name: 'vendor', test: /[/\\]node_modules[/\\]/ },
          ],
        },
      },
    },
  },
  plugins: [
    splitBuiltinQuestions(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: '衛生管理者 試験対策アプリ',
        short_name: '衛生管理者',
        description:
          '第一種・第二種 衛生管理者試験対策（科目別演習・弱点克服・模擬試験・オフライン対応）',
        theme_color: '#0284c7',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'portrait-primary',
        lang: 'ja',
        start_url: './',
        scope: './',
        icons: [
          {
            src: './pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: './pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: './pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
});
