import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

export default defineConfig({
  base: './', // For GitHub Pages relative paths
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          // Separate large, rarely-changing format data into pokemon-data chunk
          if ((id.includes('src/data/formats') || id.includes('src\\data\\formats')) && id.endsWith('.json')) {
            return 'pokemon-data';
          }
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    pool: 'threads',
  },
});
