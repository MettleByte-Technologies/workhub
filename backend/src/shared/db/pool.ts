import pg from 'pg';
import config from '../../config/index';

const { Pool } = pg;

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  ssl: config.env === 'production' || config.db.host.includes('supabase') ? { rejectUnauthorized: false } : false,
  // Add reasonable default pool settings
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Event listeners for connection monitoring
pool.on('connect', () => {
  if (config.env !== 'test') {
    console.log('🔌 Database connected successfully');
  }
});

pool.on('error', (err) => {
  console.error('❌ Unexpected database error on idle client:', err);
  process.exit(-1);
});

export default pool;
