import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';

// Every published version gets a number. The page carries its own and compares it with version.json.
const build = process.env.BUILD || execSync('git rev-list --count HEAD').toString().trim();
export default defineConfig({
  base: './',
  build: { target: ['es2020', 'safari14'], chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  plugins: [{
    name: 'version',
    transformIndexHtml: (html) => html.replaceAll('%BUILD%', build),
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); },
  }],
});
