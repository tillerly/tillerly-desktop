import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// This machine's window (D157), built into Tillerly Desktop's bundles beside its main process
// (bundle/window), loaded from a file: its paths are relative. It reads the app's contract, its words
// and a few schemas from the desktop's sources (@desktop), the Runner's protocol and its primitives and
// theme from the interface's package (@tillerly/ui): never a service, nothing of Node.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The desktop's sources: the app's contract, its words and the schemas it validates with.
      '@desktop': fileURLToPath(new URL('../src', import.meta.url)),
      // The interface's package (D178, D200): its atoms, `cn` and theme, by their sources.
      '@tillerly/ui': fileURLToPath(new URL('../../../packages/ui/src', import.meta.url)),
      // The API's contracts (D200): the notifications' kinds the window shows, by their sources.
      '@tillerly/contracts': fileURLToPath(new URL('../../api/src', import.meta.url)),
      // The Runner's protocol (D200): the local wire's schemas, by their sources.
      '@tillerly/runner/protocol': fileURLToPath(
        new URL('../../runner/src/protocol', import.meta.url),
      ),
    },
  },
  build: {
    outDir: fileURLToPath(new URL('../bundle/window', import.meta.url)),
    emptyOutDir: true,
    // No source map shipped: the package is the bundle only.
    sourcemap: false,
  },
});
