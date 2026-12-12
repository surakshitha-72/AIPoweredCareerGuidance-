import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server/apiApp.ts';

const apiApp = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  req.url = '/api/health';
  (apiApp as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
