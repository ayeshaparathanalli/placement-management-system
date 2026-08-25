// ============================================
//  db.js — MySQL Connection Pool
//  Reads credentials from .env via dotenv
// ============================================

require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host:              process.env.DB_HOST     || 'localhost',
  port:              process.env.DB_PORT     || 3306,
  user:              process.env.DB_USER     || 'root',
  password:          process.env.DB_PASSWORD || '',
  database:          process.env.DB_NAME     || 'placement_db',
  waitForConnections: true,
  connectionLimit:   10,
  queueLimit:        0,
});

// Test connection on startup
(async () => {
  try {
    const conn = await pool.getConnection();
    console.log(`✅  MySQL connected → ${process.env.DB_HOST}:${process.env.DB_PORT || 3306} / ${process.env.DB_NAME}`);
    conn.release();
  } catch (err) {
    console.error('❌  MySQL connection FAILED:', err.message);
    console.error('    Check your .env file — DB_HOST, DB_USER, DB_PASSWORD, DB_NAME');
    process.exit(1);   // stop server if DB unreachable
  }
})();

module.exports = pool;