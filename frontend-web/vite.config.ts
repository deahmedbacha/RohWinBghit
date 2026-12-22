/// <reference types="vitest" />
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * The CSP in vercel.json only lets the site talk to the listed hosts. Fail the
 * build, rather than the site, when VITE_API_URL points to another one.
 */
const checkApiIsInCsp = (): Plugin => ({
  name: 'check-api-is-in-csp',
  apply: 'build',
  configResolved({ mode, envDir }) {
    const apiUrl = loadEnv(mode, envDir || __dirname, 'VITE_').VITE_API_URL
    if (!apiUrl?.startsWith('https://')) return // relative or local
    const { origin } = new URL(apiUrl)
    if (!readFileSync(path.join(__dirname, 'vercel.json'), 'utf8').includes(`${origin} `)) {
      throw new Error(`VITE_API_URL (${origin}) is missing from the Content-Security-Policy in vercel.json`)
    }
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), checkApiIsInCsp()],

  optimizeDeps: {
    esbuildOptions: {
      // Fix: maplibre-gl Web Workers don't support esbuild's __publicField helper.
      // Setting target to es2022 prevents esbuild from downleveling class fields.
      target: 'es2022',
    },
  },

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@services': path.resolve(__dirname, './src/services'),
      '@store': path.resolve(__dirname, './src/store'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@types': path.resolve(__dirname, './src/types'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/osrm': {
        target: 'https://router.project-osrm.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/osrm/, ''),
      },
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
})