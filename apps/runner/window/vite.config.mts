import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The Runner app's window (D157), built into the Runner's bundle beside its main process
// (bundle/window), loaded from a file: its paths are relative. It reads the app's contract, its words
// and a few schemas from the Runner's sources (@runner): never a service, nothing of Node.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The Runner's sources: the app's contract, its words and the schemas it validates with.
      '@runner': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL('../bundle/window', import.meta.url)),
    emptyOutDir: true,
    // No source map shipped: the package is the bundle only.
    sourcemap: false,
  },
});
