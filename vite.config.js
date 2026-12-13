import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

// Version shown on the title screen: package version plus the short commit it was built from.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));
let sha = (process.env.GITHUB_SHA || '').slice(0, 7);
if (!sha) { try { sha = execSync('git rev-parse --short HEAD').toString().trim(); } catch { sha = 'dev'; } }

// Relative base so the build works on GitHub Pages (/fallingeggs/) or any static host.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(`${pkg.version} (${sha})`) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
  },
});
