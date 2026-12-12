import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-career-frontend-assets',
        configureServer(server) {
          const frontendDir = path.resolve(import.meta.dirname, 'frontend');
          const configFile = path.resolve(import.meta.dirname, 'firebase-applet-config.json');

          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '/').split('?')[0];
            if (urlPath === '/firebase-applet-config.json' && fs.existsSync(configFile)) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(fs.readFileSync(configFile));
              return;
            }

            if (urlPath === '/' || urlPath === '/index.html') {
              next();
              return;
            }

            const rel = urlPath.replace(/^\/+/, '');
            const candidate = path.resolve(frontendDir, rel);
            if (
              candidate.startsWith(frontendDir + path.sep) &&
              fs.existsSync(candidate) &&
              fs.statSync(candidate).isFile()
            ) {
              const ext = path.extname(candidate).toLowerCase();
              res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
              res.end(fs.readFileSync(candidate));
              return;
            }

            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const frontendDir = path.resolve(import.meta.dirname, 'frontend');
          const configFile = path.resolve(import.meta.dirname, 'firebase-applet-config.json');

          if (fs.existsSync(distDir) && fs.existsSync(frontendDir)) {
            for (const entry of fs.readdirSync(frontendDir)) {
              if (entry === 'index.html') continue;
              fs.cpSync(
                path.join(frontendDir, entry),
                path.join(distDir, entry),
                {recursive: true, force: true},
              );
            }
          }
          if (fs.existsSync(distDir) && fs.existsSync(configFile)) {
            fs.copyFileSync(configFile, path.join(distDir, 'firebase-applet-config.json'));
          }
        },
      },
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
