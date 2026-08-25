// ============================================
//  PLACEMENT MANAGEMENT SYSTEM - BACKEND
//  server.js  |  Node.js + Express + MySQL
// ============================================

require('dotenv').config();          // load .env first

const express  = require('express');
const bcrypt   = require('bcrypt');
const jwt      = require('jsonwebtoken');
const cors     = require('cors');
const path =require('path');
const pool     = require('./db');    // ← MySQL pool from db.js
const multer   = require('multer');                          // ← ADD THIS
const XLSX     = require('xlsx');                            // ← ADD THIS
const upload   = multer({ storage: multer.memoryStorage() }); 

const app        = express();
const PORT       = process.env.PORT       || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

// ── Middleware ─────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));  // serve frontend

// ── Auth Middleware ─────────────────────────
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'Admin access required' });
  next();
}

// ══════════════════════════════════════════
//  AUTH ROUTES
// ══════════════════════════════════════════

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: 'Username and password required' });

  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (rows.length === 0)
      return res.status(401).json({ error: 'Invalid credentials' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, full_name: user.full_name },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({ token, role: user.role, full_name: user.full_name });
  } catch (err) {
    res.status(500).json({ error: 'Server error', detail: err.message });
  }
});

// ══════════════════════════════════════════
//  STATS (dashboard summary)
// ══════════════════════════════════════════
app.get('/api/stats', authenticateToken, async (req, res) => {
  try {
    const [[{ total_companies }]] = await pool.query('SELECT COUNT(*) AS total_companies FROM companies');
    const [[{ total_students }]] = await pool.query('SELECT COUNT(*) AS total_students FROM students');
    const [[{ total_placed }]] = await pool.query("SELECT COUNT(DISTINCT student_id) AS total_placed FROM placements WHERE status != 'declined'");
    const [[{ avg_package }]] = await pool.query("SELECT ROUND(AVG(package),2) AS avg_package FROM placements WHERE status != 'declined'");
    const [[{ highest_package }]] = await pool.query("SELECT MAX(package) AS highest_package FROM placements WHERE status != 'declined'");

    res.json({ total_companies, total_students, total_placed, avg_package, highest_package });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════
//  COMPANIES ROUTES
// ══════════════════════════════════════════

// GET /api/companies — list all
app.get('/api/companies', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.*, 
        COUNT(DISTINCT p.student_id) AS placed_count,
        MAX(p.package) AS top_package
      FROM companies c
      LEFT JOIN placements p ON c.id = p.company_id AND p.status != 'declined'
      GROUP BY c.id
      ORDER BY c.visit_date DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/companies — add company (admin only)
app.post('/api/companies', authenticateToken, requireAdmin, async (req, res) => {
  const { name, industry, website, hr_contact, hr_email, visit_date, package_min, package_max, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Company name required' });
  try {
    const [result] = await pool.query(
      'INSERT INTO companies (name, industry, website, hr_contact, hr_email, visit_date, package_min, package_max, description) VALUES (?,?,?,?,?,?,?,?,?)',
      [name, industry, website, hr_contact, hr_email, visit_date, package_min, package_max, description]
    );
    res.status(201).json({ id: result.insertId, message: 'Company added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/companies/:id (admin only)
app.delete('/api/companies/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM companies WHERE id = ?', [req.params.id]);
    res.json({ message: 'Company deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════
//  STUDENTS ROUTES
// ══════════════════════════════════════════

// GET /api/students — list all + search
app.get('/api/students', authenticateToken, async (req, res) => {
  const { q } = req.query;
  try {
    let query = `
      SELECT s.*, 
        p.package, p.role, p.offer_type, p.status AS placement_status,
        c.name AS company_name
      FROM students s
      LEFT JOIN placements p ON s.id = p.student_id AND p.status != 'declined'
      LEFT JOIN companies c ON p.company_id = c.id
    `;
    const params = [];
    if (q) {
      query += ` WHERE s.full_name LIKE ? OR s.student_id LIKE ? OR s.branch LIKE ? OR c.name LIKE ?`;
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    query += ' ORDER BY s.full_name ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/students — add student (admin only)
app.post('/api/students', authenticateToken, requireAdmin, async (req, res) => {
  const { student_id, full_name, email, phone, branch, batch_year, cgpa } = req.body;
  if (!student_id || !full_name) return res.status(400).json({ error: 'Student ID and name required' });
  try {
    const [result] = await pool.query(
      'INSERT INTO students (student_id, full_name, email, phone, branch, batch_year, cgpa) VALUES (?,?,?,?,?,?,?)',
      [student_id, full_name, email, phone, branch, batch_year, cgpa]
    );
    res.status(201).json({ id: result.insertId, message: 'Student added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════
//  PLACEMENTS ROUTES
// ══════════════════════════════════════════

// GET /api/placements — all placements
app.get('/api/placements', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, s.full_name AS student_name, s.student_id AS roll_no,
        s.branch, c.name AS company_name, c.industry
      FROM placements p
      JOIN students s ON p.student_id = s.id
      JOIN companies c ON p.company_id = c.id
      ORDER BY p.offer_date DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/placements — add placement (admin only)
app.post('/api/placements', authenticateToken, requireAdmin, async (req, res) => {
  const { student_id, company_id, offer_date, joining_date, package: pkg, role, offer_type, status, remarks } = req.body;
  if (!student_id || !company_id || !pkg) return res.status(400).json({ error: 'Student, company, and package required' });
  try {
    const [result] = await pool.query(
      'INSERT INTO placements (student_id, company_id, offer_date, joining_date, package, role, offer_type, status, remarks) VALUES (?,?,?,?,?,?,?,?,?)',
      [student_id, company_id, offer_date, joining_date, pkg, role, offer_type, status, remarks]
    );
    res.status(201).json({ id: result.insertId, message: 'Placement added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/placements/:id (admin only)
app.delete('/api/placements/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM placements WHERE id = ?', [req.params.id]);
    res.json({ message: 'Placement deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  // ====================================================
//  EXPORT — Download all students as Excel
// ====================================================
app.get('/api/export/students', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        s.student_id  AS 'Roll Number',
        s.full_name   AS 'Full Name',
        s.email       AS 'Email',
        s.phone       AS 'Phone',
        s.branch      AS 'Branch',
        s.batch_year  AS 'Batch Year',
        s.cgpa        AS 'CGPA',
        c.name        AS 'Company',
        p.role        AS 'Role',
        p.package     AS 'Package (LPA)',
        p.offer_type  AS 'Offer Type',
        p.status      AS 'Status'
      FROM students s
      LEFT JOIN placements p ON s.id = p.student_id AND p.status != 'declined'
      LEFT JOIN companies  c ON p.company_id = c.id
      ORDER BY s.full_name ASC
    `);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 14 }, { wch: 22 }, { wch: 28 }, { wch: 14 },
      { wch: 22 }, { wch: 12 }, { wch: 8  }, { wch: 18 },
      { wch: 26 }, { wch: 14 }, { wch: 12 }, { wch: 10 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Students & Placements');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', `attachment; filename="students_${Date.now()}.xlsx"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ====================================================
//  TEMPLATE — Download blank Excel import template
// ====================================================
app.get('/api/export/template', authenticateToken, async (req, res) => {
  try {
    const sample = [{
      'Roll Number': 'CS2024011',
      'Full Name':   'Example Student',
      'Email':       'example@college.edu',
      'Phone':       '9876543220',
      'Branch':      'Computer Science',
      'Batch Year':  2024,
      'CGPA':        8.5
    }];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sample);
    ws['!cols'] = [
      { wch: 14 }, { wch: 22 }, { wch: 28 },
      { wch: 14 }, { wch: 22 }, { wch: 12 }, { wch: 8 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Import Template');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename="student_import_template.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ====================================================
//  IMPORT — Upload Excel file → insert students to DB
// ====================================================
app.post('/api/import/students', authenticateToken, requireAdmin, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  if (!req.file.originalname.match(/\.(xlsx|xls)$/i))
    return res.status(400).json({ error: 'Only .xlsx or .xls files allowed' });

  try {
    const wb   = XLSX.read(req.file.buffer, { type: 'buffer' });
    const ws   = wb.Sheets[wb.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(ws);

    if (!data.length) return res.status(400).json({ error: 'Excel file is empty' });

    let inserted = 0, skipped = 0, errors = [];

    for (const row of data) {
      const student_id = String(row['Roll Number'] || row['student_id'] || row['Roll No'] || '').trim();
      const full_name  = String(row['Full Name']   || row['full_name']  || row['Name']    || '').trim();

      if (!student_id || !full_name) { skipped++; continue; }

      try {
        await pool.query(
          `INSERT IGNORE INTO students
            (student_id, full_name, email, phone, branch, batch_year, cgpa)
           VALUES (?,?,?,?,?,?,?)`,
          [
            student_id,
            full_name,
            row['Email']      || null,
            row['Phone']      ? String(row['Phone']) : null,
            row['Branch']     || null,
            row['Batch Year'] || null,
            row['CGPA']       || null,
          ]
        );
        inserted++;
      } catch (e) {
        errors.push(`${student_id}: ${e.message}`);
        skipped++;
      }
    }

    res.json({ message: `${inserted} added, ${skipped} skipped`, inserted, skipped, errors });
  } catch (err) {
    res.status(500).json({ error: 'Failed to parse file: ' + err.message });
  }
});
  console.log(`✅  PlacePro API running  →  http://localhost:${PORT}`);
  console.log(`    Health check          →  http://localhost:${PORT}/`);
});