import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';

export default defineConfig(() => {
  return {
    plugins: [
      {
        name: 'stub-pwa-register-singlefile',
        enforce: 'pre',
        resolveId(id) {
          if (id === 'virtual:pwa-register') {
            return '\0virtual:pwa-register';
          }
        },
        load(id) {
          if (id === '\0virtual:pwa-register') {
            return 'export function registerSW() { return function () {}; }';
          }
        },
      },
      react(),
      tailwindcss(),
      viteSingleFile({
        removeViteModuleLoader: true,
      }),
      {
        name: 'inline-head-icons-singlefile',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const outHtmlPath = path.resolve(__dirname, 'dist-single/index.html');
          if (!fs.existsSync(outHtmlPath)) return;
          let html = fs.readFileSync(outHtmlPath, 'utf-8');

          const toDataUri = (relPath: string): string | null => {
            const p = path.resolve(__dirname, 'public', relPath);
            if (!fs.existsSync(p)) return null;
            const buf = fs.readFileSync(p);
            return `data:image/png;base64,${buf.toString('base64')}`;
          };

          const pwaIcon = toDataUri('pwa-192x192.png');
          const appleIcon = toDataUri('apple-touch-icon.png');
          if (pwaIcon) {
            html = html.replace(/href="\.?\/pwa-192x192\.png"/g, `href="${pwaIcon}"`);
          }
          if (appleIcon) {
            html = html.replace(/href="\.?\/apple-touch-icon\.png"/g, `href="${appleIcon}"`);
          }
          fs.writeFileSync(outHtmlPath, html, 'utf-8');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      outDir: 'dist-single',
      emptyOutDir: true,
      copyPublicDir: false,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
    },
  };
});
