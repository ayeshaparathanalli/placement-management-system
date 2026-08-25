require('dotenv').config();
const bcrypt = require('bcrypt');
const pool   = require('./db');

async function seedUsers() {
  const adminHash  = await bcrypt.hash('admin123',  10);
  const viewerHash = await bcrypt.hash('viewer123', 10);

  await pool.query('DELETE FROM users');

  await pool.query(
    'INSERT INTO users (username, password, role, full_name) VALUES (?,?,?,?)',
    ['admin', adminHash, 'admin', 'Placement Administrator']
  );
  await pool.query(
    'INSERT INTO users (username, password, role, full_name) VALUES (?,?,?,?)',
    ['viewer', viewerHash, 'viewer', 'Student Viewer']
  );

  console.log('✅  Users seeded with correct password hashes');
  console.log('    admin  → admin123');
  console.log('    viewer → viewer123');
  process.exit(0);
}

seedUsers().catch(err => {
  console.error('❌  Seed failed:', err.message);
  process.exit(1);
});