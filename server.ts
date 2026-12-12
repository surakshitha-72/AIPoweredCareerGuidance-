import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createApiApp } from './server/apiApp.ts';
import { getConfig } from './server/config.ts';

export async function createAppServer() {
  const cfg = getConfig();
  const app = createApiApp();
  const rootDir = import.meta.dirname;

  if (cfg.environment === 'production') {
    const distDir = path.resolve(rootDir, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.html') || filePath.endsWith('.js')) {
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            }
          },
        }),
      );
      app.get('/', (_req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
    app.locals.vite = vite;
  }

  return app;
}

const isMainEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMainEntry) {
  const cfg = getConfig();
  createAppServer()
    .then((app) => {
      app.listen(cfg.port, '0.0.0.0', () => {
        console.log(`AI Powered Career Guidance server listening on http://0.0.0.0:${cfg.port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Express server:', err);
      process.exit(1);
    });
}
