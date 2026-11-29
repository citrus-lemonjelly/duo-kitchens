import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  plugins: [
    react(),
    {
      // version.json lets an open app notice that a newer release is live and offer to reload.
      name: 'duo-version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version }) });
      },
    },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  // Relative paths so the same build works at github.io/<repo>/ and on any other host.
  base: './',
  test: {
    include: ['src/**/*.test.ts'],
  },
});
