import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { getConfig, resolveGeminiApiKey } from './server/config.ts';
import { analysisRouter } from './server/routes/analysisRoutes.ts';
import { careerRouter } from './server/routes/careerRoutes.ts';
import { coachRouter } from './server/routes/coachRoutes.ts';
import { jobRouter } from './server/routes/jobRoutes.ts';
import { marketRouter } from './server/routes/marketRoutes.ts';
import { resumeRouter } from './server/routes/resumeRoutes.ts';
import { userRouter } from './server/routes/userRoutes.ts';
import { defaultApiLimiter } from './server/utils/security.ts';

export async function createAppServer() {
  const cfg = getConfig();
  const app = express();
  const rootDir = import.meta.dirname;

  app.set('trust proxy', 1);

  // CORS configuration supporting AI Studio, Cloud Run preview hosts, and local development
  const allowedOriginSet = new Set(cfg.allowedOrigins.map((o) => o.replace(/\/$/, '')));
  const isTrustedStudioOrigin = (origin: string, req: Request): boolean => {
    const normalized = origin.replace(/\/$/, '');
    if (allowedOriginSet.has(normalized)) return true;

    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      return false;
    }

    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (hostHeader && parsed.host.toLowerCase() === hostHeader) {
      return true;
    }

    const hostname = parsed.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }

    if (parsed.protocol !== 'https:') return false;

    return (
      hostname === 'aistudio.google.com' ||
      hostname.endsWith('.aistudio.google.com') ||
      hostname.endsWith('.run.app') ||
      hostname.endsWith('.googleusercontent.com') ||
      hostname.endsWith('.usercontent.goog') ||
      hostname.endsWith('.firebaseapp.com') ||
      hostname.endsWith('.web.app') ||
      hostname.endsWith('.vercel.app')
    );
  };

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && isTrustedStudioOrigin(origin, req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization, Content-Type, X-Requested-With, Accept, X-Dev-Mode',
      );
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use('/api', defaultApiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    const currentCfg = getConfig();
    res.json({
      status: 'ok',
      backend: 'node-express',
      development_mode: currentCfg.developmentMode,
      sample_jobs_enabled: currentCfg.enableSampleJobs,
      gemini_configured: Boolean(resolveGeminiApiKey()),
    });
  });

  app.use('/api/users', userRouter);
  app.use('/api/resumes', resumeRouter);
  app.use('/api/analysis', analysisRouter);
  app.use('/api/careers', careerRouter);
  app.use('/api/jobs', jobRouter);
  app.use('/api/coach', coachRouter);
  app.use('/api/market', marketRouter);
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ detail: 'API endpoint not found.' });
  });

  app.get('/firebase-applet-config.json', (_req: Request, res: Response) => {
    const cfgPath = path.resolve(rootDir, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      res.type('application/json').sendFile(cfgPath);
      return;
    }
    res.status(404).json({ detail: 'Firebase config not found.' });
  });

  // Error handler for Multer & API exceptions
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      res.status(status).json({ detail: err.message });
      return;
    }
    if (err instanceof Error) {
      res.status(500).json({ detail: err.message });
      return;
    }
    next(err);
  });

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
