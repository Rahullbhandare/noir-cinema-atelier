import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  esbuild: {
    jsx: 'automatic',
  },
  server: {
    port: 5175,
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
})
