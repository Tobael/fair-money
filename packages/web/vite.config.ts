import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import path from 'path'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'

const require = createRequire(import.meta.url)
const ocrAssets = {
  'worker.js': 'tesseract.js/dist/worker.min.js',
  'core.js': 'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'eng.traineddata.gz': '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'deu.traineddata.gz': '@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz',
}

// Keep the worker, core and language files local in development and production.
function receiptAssets(): Plugin {
  return {
    name: 'receipt-assets',
    configureServer(server) {
      server.middlewares.use('/ocr', async (request, response, next) => {
        const name = request.url?.slice(1)
        if (!name || !Object.hasOwn(ocrAssets, name)) return next()
        const file = ocrAssets[name as keyof typeof ocrAssets]
        response.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/octet-stream')
        response.end(await readFile(require.resolve(file)))
      })
    },
    async generateBundle() {
      for (const [name, file] of Object.entries(ocrAssets)) {
        this.emitFile({ type: 'asset', fileName: 'ocr/' + name, source: await readFile(require.resolve(file)) })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), receiptAssets()],
  resolve: {
    alias: {
      '@fair-money/core': path.resolve(__dirname, '../core/src/index.ts'),
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        app: path.resolve(__dirname, 'index.html'),
        reload: path.resolve(__dirname, 'reload.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@noble/post-quantum/')) return 'post-quantum';
          if (id.includes('/node_modules/cborg/')) return 'invite-codec';
          if (id.includes('/node_modules/zod/')) return 'validation';
        },
      },
    },
  },
  server: {
    proxy: {
      // Proxy WebSocket connections to the relay server
      '/ws/v3': {
        target: 'ws://localhost:8443',
        ws: true,
        changeOrigin: true,
      },
      // Proxy REST API calls to the relay server
      '/api': {
        target: 'http://localhost:8443',
        changeOrigin: true,
      },
    },
  },
})
