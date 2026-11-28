import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execFileSync} from 'child_process';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function getLatestMtimeMs(targetPath: string): number {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let maxMtime = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath, {withFileTypes: true})) {
    const full = path.join(targetPath, entry.name);
    const mtime = entry.isDirectory()
      ? getLatestMtimeMs(full)
      : fs.existsSync(full)
      ? fs.statSync(full).mtimeMs
      : 0;
    if (mtime > maxMtime) maxMtime = mtime;
  }
  return maxMtime;
}

function getLatestSourceMtimeMs(rootDir: string): number {
  const candidates = [
    path.resolve(rootDir, 'src'),
    path.resolve(rootDir, 'index.html'),
    path.resolve(rootDir, 'package.json'),
    path.resolve(rootDir, 'vite.singlefile.config.ts'),
    path.resolve(rootDir, 'vite.config.ts'),
  ];
  return candidates.reduce((acc, p) => Math.max(acc, getLatestMtimeMs(p)), 0);
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'app-logo.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Amader Market',
          short_name: 'AmaderMarket',
          description: 'Fast, offline-capable shopping & marketplace control app for Amader Market.',
          theme_color: '#043934',
          background_color: '#032629',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp,woff,woff2}'],
          globIgnores: ['**/single-index.html'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({request}) => request.destination === 'image',
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'amader-product-images',
                expiration: {
                  maxEntries: 350,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs still resolve, plus single-file index.html
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const singleOut = path.resolve(__dirname, 'dist-single/index.html');
          if (fs.existsSync(distDir) && fs.existsSync(singleOut)) {
            fs.copyFileSync(singleOut, path.resolve(distDir, 'single-index.html'));
          }
        },
      },
      {
        name: 'serve-built-apk',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (
              urlPath === '/app-debug.apk' ||
              urlPath === '/APK_DOWNLOAD/app-debug.apk' ||
              urlPath === '/.build-outputs/app-debug.apk'
            ) {
              const apkPath = path.resolve(__dirname, 'APK_DOWNLOAD/app-debug.apk');
              if (fs.existsSync(apkPath)) {
                const stat = fs.statSync(apkPath);
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/vnd.android.package-archive');
                res.setHeader(
                  'Content-Disposition',
                  'attachment; filename="Amader-Market-v2.0.2-debug.apk"',
                );
                res.setHeader('Content-Length', String(stat.size));
                res.setHeader('Cache-Control', 'no-store');
                fs.createReadStream(apkPath).pipe(res);
                return;
              }
            }
            if (urlPath === '/github-source.zip') {
              try {
                const zipBuf = execFileSync('git', ['archive', '--format=zip', 'HEAD'], {
                  cwd: __dirname,
                  maxBuffer: 50 * 1024 * 1024,
                });
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/zip');
                res.setHeader(
                  'Content-Disposition',
                  'attachment; filename="amader-market-github-source.zip"',
                );
                res.setHeader('Content-Length', String(zipBuf.length));
                res.setHeader('Cache-Control', 'no-store');
                res.end(zipBuf);
                return;
              } catch {
                // fallback to next if git archive fails
              }
            }
            if (urlPath === '/single-index.html' || urlPath === '/download/index.html') {
              try {
                const singlePath = path.resolve(__dirname, 'dist-single/index.html');
                const fallbackDist = path.resolve(__dirname, 'dist/single-index.html');
                const latestSrcMtime = getLatestSourceMtimeMs(__dirname);
                const singleMtime = fs.existsSync(singlePath)
                  ? fs.statSync(singlePath).mtimeMs
                  : 0;

                if (!fs.existsSync(singlePath) || latestSrcMtime > singleMtime) {
                  execFileSync('npx', ['vite', 'build', '--config', 'vite.singlefile.config.ts'], {
                    cwd: __dirname,
                    maxBuffer: 50 * 1024 * 1024,
                  });
                  const distDir = path.resolve(__dirname, 'dist');
                  if (fs.existsSync(distDir) && fs.existsSync(singlePath)) {
                    fs.copyFileSync(singlePath, fallbackDist);
                  }
                }

                const targetPath = fs.existsSync(singlePath)
                  ? singlePath
                  : fs.existsSync(fallbackDist)
                  ? fallbackDist
                  : '';
                if (targetPath && fs.existsSync(targetPath)) {
                  const htmlBuf = fs.readFileSync(targetPath);
                  res.statusCode = 200;
                  res.setHeader('Content-Type', 'text/html; charset=utf-8');
                  res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
                  res.setHeader('Content-Length', String(htmlBuf.length));
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(htmlBuf);
                  return;
                }
              } catch {
                // fallback
              }
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (
              urlPath === '/app-debug.apk' ||
              urlPath === '/APK_DOWNLOAD/app-debug.apk' ||
              urlPath === '/.build-outputs/app-debug.apk'
            ) {
              const apkPath = path.resolve(__dirname, 'APK_DOWNLOAD/app-debug.apk');
              if (fs.existsSync(apkPath)) {
                const stat = fs.statSync(apkPath);
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/vnd.android.package-archive');
                res.setHeader(
                  'Content-Disposition',
                  'attachment; filename="Amader-Market-v2.0.2-debug.apk"',
                );
                res.setHeader('Content-Length', String(stat.size));
                res.setHeader('Cache-Control', 'no-store');
                fs.createReadStream(apkPath).pipe(res);
                return;
              }
            }
            if (urlPath === '/github-source.zip') {
              try {
                const zipBuf = execFileSync('git', ['archive', '--format=zip', 'HEAD'], {
                  cwd: __dirname,
                  maxBuffer: 50 * 1024 * 1024,
                });
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/zip');
                res.setHeader(
                  'Content-Disposition',
                  'attachment; filename="amader-market-github-source.zip"',
                );
                res.setHeader('Content-Length', String(zipBuf.length));
                res.setHeader('Cache-Control', 'no-store');
                res.end(zipBuf);
                return;
              } catch {
                // fallback to next if git archive fails
              }
            }
            if (urlPath === '/single-index.html' || urlPath === '/download/index.html') {
              const singlePath = path.resolve(__dirname, 'dist-single/index.html');
              const fallbackDist = path.resolve(__dirname, 'dist/single-index.html');
              const targetPath = fs.existsSync(singlePath)
                ? singlePath
                : fs.existsSync(fallbackDist)
                ? fallbackDist
                : '';
              if (targetPath && fs.existsSync(targetPath)) {
                const htmlBuf = fs.readFileSync(targetPath);
                res.statusCode = 200;
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
                res.setHeader('Content-Length', String(htmlBuf.length));
                res.setHeader('Cache-Control', 'no-store');
                res.end(htmlBuf);
                return;
              }
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
