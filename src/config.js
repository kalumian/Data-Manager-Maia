import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(rootDir, '.env') });

function parseJsonEnv(name, fallback) {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }

  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`Invalid JSON in ${name}: ${error.message}`);
  }
}

const config = {
  port: Number(process.env.PORT) || 5126,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  sessionSecret: process.env.SESSION_SECRET || 'change-me-in-production',
  adminAccounts: parseJsonEnv('ADMIN_ACCOUNTS', []),
  allowedOrigins: parseJsonEnv('ALLOWED_ORIGINS', []),
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
  rootDir,
};

export function validateConfig() {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required. Copy .env.example to .env and set your PostgreSQL connection string.');
  }

  if (config.isProduction && config.sessionSecret === 'change-me-in-production') {
    throw new Error('SESSION_SECRET must be set in production.');
  }

  if (config.adminAccounts.length === 0) {
    throw new Error('ADMIN_ACCOUNTS must include at least one admin user.');
  }
}

export default config;
