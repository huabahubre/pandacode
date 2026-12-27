import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { brandText } from './src/brand-name.ts';
// Compile every module, including the shared pure modules under mobile/, with the desktop tsconfig's target (the only field Vite would read from it): Vite only skips the nearest tsconfig (mobile's extends Expo, absent from desktop installs) when tsconfigRaw is a string.
const { target } = JSON.parse(readFileSync(new URL('./tsconfig.json', import.meta.url), 'utf8')).compilerOptions;
const tsconfigRaw = JSON.stringify({ compilerOptions: { target } });
// The packaged window says WahCode (src/brand-name.ts). The dev server and the tests keep the upstream texts, and so do the
// PandaOS pages, which are about the upstream project's server product.
const brand: Plugin = {
  name: 'wahcode-brand', apply: 'build', enforce: 'pre',
  transform: (code, id) => /[\\/]src[\\/](?!brand-name|pandaos|preview)[^?]*\.ts$/.test(id) ? { code: brandText(code), map: null } : undefined,
  // The packaged app also wears the calm chat (src/calm-chat.css): plain text on a plain page.
  transformIndexHtml: html => brandText(html).replace('<html', '<html data-calm-chat'),
  config: () => ({ define: { 'import.meta.env.WAHCODE': 'true' } }),
};
// ES-module workers: the diff highlighter worker (@pierre/diffs) imports Shiki chunks.
export default defineConfig({ clearScreen: false, plugins: process.env.PW_PROD ? [] : [brand], esbuild: { tsconfigRaw }, server: { port: 1420, strictPort: true, watch: { ignored: ['**/src-tauri/**', '**/playwright-report/**', '**/test-results/**'] } }, build: { target: 'es2022', assetsInlineLimit: 0, rollupOptions: { input: { main: 'index.html', 'agents-dock': 'agents-dock.html', 'local-monitor': resolve(__dirname, 'local-monitor.html') } } }, worker: { format: 'es' } });
