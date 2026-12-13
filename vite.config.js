import { defineConfig } from 'vite';

// Relative base so the build works on GitHub Pages (/fallingeggs/) or any static host.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
  },
});
