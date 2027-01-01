import express from 'express';
import { createApiRouter } from '../server/routes/api.ts';
import { createRateLimiter } from '../server/middleware/rateLimit.ts';
import { securityHeaders } from '../server/middleware/securityHeaders.ts';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json({ limit: '16kb' }));
app.use(securityHeaders);
app.use('/api', createRateLimiter(), createApiRouter());

export default app;
