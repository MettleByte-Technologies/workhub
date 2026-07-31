import cors from 'cors';
import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import authRoutes from './modules/auth/auth.routes';
import errorHandler from './shared/middleware/error-handler';
import { NotFoundError } from './shared/utils/errors';
import { sendSuccess } from './shared/utils/response';

const app: Express = express();

// Standard Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint
app.get('/health', (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
  }, 'Server is running smoothly');
});

// Register API Modules
app.use('/api/auth', authRoutes);

// Fallback for unmatched routes
app.use((req: Request, _res: Response, next: NextFunction) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// Centralized Global Error Handler
app.use(errorHandler);

export default app;
