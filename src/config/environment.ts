import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3013', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isDevelopment: (process.env.NODE_ENV || 'development') === 'development',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',

  // Database
  databasePath: process.env.DATABASE_PATH || path.join(__dirname, '../../data/mpc.sqlite3'),
  databaseLogging: process.env.DATABASE_LOGGING === 'true',

  // MPC
  mpcThreshold: parseInt(process.env.MPC_THRESHOLD || '3', 10),
  mpcTotalParticipants: parseInt(process.env.MPC_TOTAL_PARTICIPANTS || '5', 10),
  mpcRecoveryTimeout: parseInt(process.env.MPC_RECOVERY_TIMEOUT || '3600000', 10), // 1 hour

  // CORS
  corsOrigins: process.env.CORS_ORIGINS || '*',

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
  debugRetrieve: process.env.DEBUG_RETRIEVE === 'true',
  debugRestoreCrypto: process.env.DEBUG_RESTORE_CRYPTO === 'true',
};

// Validate critical configuration
if (config.mpcThreshold < 2) {
  throw new Error('MPC_THRESHOLD must be at least 2');
}

if (config.mpcTotalParticipants < config.mpcThreshold) {
  throw new Error('MPC_TOTAL_PARTICIPANTS must be >= MPC_THRESHOLD');
}

export default config;
