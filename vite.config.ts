import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths keep the same bundle working under file:// inside Electron.
  base: './',
  build: {
    outDir: 'dist-web',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
})
