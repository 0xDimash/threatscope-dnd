import { defineConfig } from 'vite';
import { createAiProxy } from './server/aiProxy';

// base './' so the built site also works when Electron loads it from a file path.
export default defineConfig({
  base: './',
  build: { outDir: 'dist-web', emptyOutDir: true },
  server: { port: 5174, strictPort: true, allowedHosts: ['.trycloudflare.com'] },
  plugins: [
    {
      name: 'ai-proxy',
      configureServer(server) {
        server.middlewares.use(
          '/api',
          createAiProxy(() => process.env.ANTHROPIC_API_KEY ?? null),
        );
      },
    },
  ],
});
