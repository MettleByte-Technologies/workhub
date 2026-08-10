import pg from 'pg';
import config from '../../config/index';

const { Pool } = pg;

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  // Add reasonable default pool settings
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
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
