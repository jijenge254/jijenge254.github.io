import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

export type AppEnvironment = 'development' | 'staging' | 'production';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_WEBHOOK_SECRET = crypto.randomBytes(24).toString('hex');

export interface ServerConfig {
  env: AppEnvironment;
  port: number;
  databaseUrl: string | null;
  sessionSecret: string;
  corsOrigin: string;
  mpesaEnv: string;
  mpesaCallbackSecret: string;
}

export function loadConfig(): ServerConfig {
  const rawEnv = process.env.NODE_ENV;
  const env: AppEnvironment =
    rawEnv === 'production' || rawEnv === 'staging' ? rawEnv : 'development';

  return {
    env,
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: process.env.DATABASE_URL ? process.env.DATABASE_URL : null,
    sessionSecret: process.env.SESSION_SECRET || EPHEMERAL_SESSION_SECRET,
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
    mpesaEnv: process.env.MPESA_DARAJA_ENV ?? 'sandbox',
    mpesaCallbackSecret: process.env.MPESA_CALLBACK_SECRET || EPHEMERAL_WEBHOOK_SECRET,
  };
}
