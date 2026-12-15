import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as dotenv from 'dotenv';
import * as schema from './schema.ts';

dotenv.config();

const { Pool } = pg;

declare global {
  var _postgresPool: InstanceType<typeof Pool> | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString && process.env.NODE_ENV === 'production') {
      throw new Error('DATABASE_URL environment variable is required in production to connect to Neon PostgreSQL.');
    }

    const useSsl = Boolean(
      connectionString &&
      !connectionString.includes('.railway.internal') &&
      !connectionString.includes('localhost') &&
      !connectionString.includes('127.0.0.1') &&
      !connectionString.includes('sslmode=disable')
    );

    global._postgresPool = new Pool({
      connectionString: connectionString || 'postgresql://localhost:5432/kasma',
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle Neon PostgreSQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
