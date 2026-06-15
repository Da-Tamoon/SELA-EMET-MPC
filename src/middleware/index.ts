import { Request, Response, NextFunction } from 'express';
import config from '../config/environment';

/**
 * Request logging middleware
 */
export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`
    );
  });
  next();
};

/**
 * Health check endpoint
 */
export const healthCheck = (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
};

/**
 * Error handling middleware
 */
export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(`[${new Date().toISOString()}] Error:`, err);
  res.status(500).json({
    error: 'Internal server error',
    message: config.isDevelopment ? err.message : 'An error occurred',
  });
};

/**
 * 404 Not Found middleware
 */
export const notFound = (req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not found',
    path: req.originalUrl,
  });
};
