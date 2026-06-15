import express, { Express } from 'express';
import cors from 'cors';
import sequelize from './db/sequelize';
import config from './config/environment';
import storeRoutes from './routes/storeRoutes';
import retrieveRoutes from './routes/retrieveRoutes';
import restoreRoutes from './routes/restoreRoutes';
import { requestLogger, healthCheck, errorHandler, notFound } from './middleware';

const app: Express = express();

// Middleware
app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(requestLogger);

// Health check
app.get('/health', healthCheck);

// API Routes
app.use('/api/mpc/store', storeRoutes);
app.use('/api/mpc/retrieve', retrieveRoutes);
app.use('/api/mpc/restore', restoreRoutes);

// 404 handler
app.use(notFound);

// Error handler
app.use(errorHandler);

/**
 * Initialize database and start server
 */
async function initializeAndStart() {
  try {
    // Test database connection
    await sequelize.authenticate();
    console.log('Database connected');

    // Sync models (force: false to preserve data across restarts)
    await sequelize.sync({ force: false });
    console.log('Database models synced');

    // Start server
    const server = app.listen(config.port, () => {
      console.log(`MPC Service listening on port ${config.port}`);
      console.log(`Environment: ${config.nodeEnv}`);
      console.log(`MPC Configuration: ${config.mpcThreshold}-of-${config.mpcTotalParticipants}`);
      console.log(`Recovery Timeout: ${config.mpcRecoveryTimeout}ms`);
      console.log(`Retrieve Debug Logging: ${config.debugRetrieve ? 'enabled' : 'disabled'}`);
      console.log(`Restore Crypto Debug: ${config.debugRestoreCrypto ? 'enabled' : 'disabled'}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('SIGTERM received, shutting down gracefully');
      server.close(() => {
        console.log('Server closed');
        sequelize.close().then(() => {
          console.log('Database connection closed');
          process.exit(0);
        });
      });
    });

    process.on('SIGINT', () => {
      console.log('SIGINT received, shutting down gracefully');
      server.close(() => {
        console.log('Server closed');
        sequelize.close().then(() => {
          console.log('Database connection closed');
          process.exit(0);
        });
      });
    });
  } catch (error) {
    console.error('Failed to initialize:', error);
    process.exit(1);
  }
}

// Start if this is the main module
if (require.main === module) {
  initializeAndStart();
}

export default app;
