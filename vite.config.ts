import { defineConfig } from 'vite';

// base './' so the built site also works when Electron loads it from a file path.
export default defineConfig({
  base: './',
  build: { outDir: 'dist-web', emptyOutDir: true },
  server: { port: 5174, strictPort: true, allowedHosts: ['.trycloudflare.com'] },
});
