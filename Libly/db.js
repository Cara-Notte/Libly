const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

let pool;

function getPool() {
  if (pool) return pool;

  const missing = ['DB_USER', 'DB_PASSWORD', 'DB_NAME'].filter(name => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing database settings: ${missing.join(', ')}. Copy Libly/.env.example to Libly/.env and fill it in.`);
  }

  pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: Number(process.env.DB_CONN_LIMIT) || 10,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
    // An object in place of a value is always text, never part of the query.
    stringifyObjects: true,
    multipleStatements: false
  });
  return pool;
}

/**
 * Run `work` in a transaction. Two people acting on the same rows can make the
 * database cancel one of them, so a cancelled transaction is tried again.
 */
async function transaction(work) {
  for (let attempt = 1; ; attempt += 1) {
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback();
      const cancelled = error.code === 'ER_LOCK_DEADLOCK' || error.code === 'ER_LOCK_WAIT_TIMEOUT';
      if (!cancelled || attempt === 5) throw error;
    } finally {
      conn.release();
    }
  }
}

module.exports = { getPool, transaction };
