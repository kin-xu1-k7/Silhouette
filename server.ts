import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { CONFIG } from './server/config.ts';
import { createRateLimiter } from './server/middleware/rateLimit.ts';
import { securityHeaders } from './server/middleware/securityHeaders.ts';
import { createApiRouter } from './server/routes/api.ts';
import { mountStaticAndSpa } from './server/static.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: CONFIG.jsonBodyLimit }));
  app.use(securityHeaders);

  app.use('/api', createRateLimiter(), createApiRouter());

  await mountStaticAndSpa(app, __dirname);

  // Safe error handler that never leaks stack traces or internal paths
  app.use((_err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({ error: 'Internal server error.' });
  });

  const server = app.listen(CONFIG.port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${CONFIG.port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
