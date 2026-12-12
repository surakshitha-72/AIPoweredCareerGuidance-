import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server/apiApp.ts';

const apiApp = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  const rawUrl = req.url || '/api';
  if (!rawUrl.startsWith('/api')) {
    req.url = rawUrl.startsWith('/') ? `/api${rawUrl}` : `/api/${rawUrl}`;
  }
  (apiApp as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
