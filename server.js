const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const multer = require('multer');

const app = express();
const port = 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files from the current directory
app.use(express.static(__dirname));

// Database Setup
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // Create Tables
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT,
    dateAdded TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    shopName TEXT,
    address TEXT,
    phone TEXT,
    licenseNo TEXT,
    gstNo TEXT,
    receiptHeader TEXT,
    receiptFooter TEXT,
    defaultInterestRate REAL,
    defaultDuration INTEGER,
    currency TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    name TEXT,
    fatherName TEXT,
    mobile TEXT UNIQUE,
    idProofType TEXT,
    panNumber TEXT UNIQUE,
    aadharNumber TEXT UNIQUE,
    nomineeName TEXT,
    nomineeRelation TEXT,
    address TEXT,
    photo TEXT,
    dateAdded TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS loans (
    id TEXT PRIMARY KEY,
    customerId TEXT,
    loanDate TEXT,
    dueDate TEXT,
    totalNetWeight REAL,
    totalEstimatedValue REAL,
    principal REAL,
    interestMode TEXT,
    interestRate REAL,
    issueFromAccount TEXT,
    notes TEXT,
    status TEXT,
    FOREIGN KEY(customerId) REFERENCES customers(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS gold_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    loanId TEXT,
    type TEXT,
    description TEXT,
    grossWeight REAL,
    netWeight REAL,
    purity TEXT,
    value REAL,
    photo TEXT,
    FOREIGN KEY(loanId) REFERENCES loans(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    loanId TEXT,
    date TEXT,
    amount REAL,
    method TEXT,
    discount REAL,
    settleToAccount TEXT,
    type TEXT,
    remarks TEXT,
    runningBalance REAL,
    FOREIGN KEY(loanId) REFERENCES loans(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT,
    accountNumber TEXT,
    bankName TEXT,
    openingBalance REAL,
    type TEXT,
    dateAdded TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    type TEXT,
    category TEXT,
    amount REAL,
    date TEXT,
    description TEXT,
    account TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS pledges (
    id TEXT PRIMARY KEY,
    loanId TEXT,
    bankName TEXT,
    pledgeDate TEXT,
    amount REAL,
    interestRate REAL,
    status TEXT,
    FOREIGN KEY(loanId) REFERENCES loans(id)
  )`);

  // Seed Data if empty
  db.get("SELECT count(*) as count FROM users", (err, row) => {
    if (row.count === 0) {
      console.log("Seeding database...");
      db.run(`INSERT INTO users (id, name, username, password, role, dateAdded) VALUES ('USR-001', 'Administrator', 'admin', 'admin123', 'admin', '2026-01-01')`);
      
      db.run(`INSERT INTO settings (id, shopName, address, phone, licenseNo, gstNo, receiptHeader, receiptFooter, defaultInterestRate, defaultDuration, currency) VALUES (1, 'Sri Lakshmi Gold Loans', '45 Gandhi Street, Chennai – 600001', '9876543210', 'GL-TN-2024-001', '33ABCDE1234F1Z5', 'Sri Lakshmi Gold Loans', 'Thank you for your trust!', 2, 12, '₹')`);

      db.run(`INSERT INTO accounts (id, name, accountNumber, bankName, openingBalance, type, dateAdded) VALUES 
        ('ACCT-001', 'Cash in Hand', '', '', 500000, 'cash', '2026-01-01'),
        ('ACCT-002', 'SBI Savings Account', '1234567890', 'State Bank of India', 200000, 'bank', '2026-01-01')`);
    }
  });
});

// Generic CRUD API Endpoints

const endpoints = [
  { table: 'users', path: '/api/users' },
  { table: 'customers', path: '/api/customers' },
  { table: 'loans', path: '/api/loans' },
  { table: 'payments', path: '/api/payments' },
  { table: 'accounts', path: '/api/accounts' },
  { table: 'expenses', path: '/api/expenses' },
  { table: 'pledges', path: '/api/pledges' }
];

endpoints.forEach(({ table, path }) => {
  // Get All
  app.get(path, (req, res) => {
    db.all(`SELECT * FROM ${table}`, [], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  });

  // Get Single
  app.get(`${path}/:id`, (req, res) => {
    db.get(`SELECT * FROM ${table} WHERE id = ?`, [req.params.id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(row);
    });
  });

  // Add
  app.post(path, (req, res) => {
    const keys = Object.keys(req.body);
    const values = Object.values(req.body);
    const sql = `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
    db.run(sql, values, function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: req.body.id || this.lastID, ...req.body });
    });
  });

  // Update
  app.put(`${path}/:id`, (req, res) => {
    const keys = Object.keys(req.body).filter(k => k !== 'id');
    const values = keys.map(k => req.body[k]);
    const sql = `UPDATE ${table} SET ${keys.map(k => `${k} = ?`).join(',')} WHERE id = ?`;
    db.run(sql, [...values, req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    });
  });

  // Delete
  app.delete(`${path}/:id`, (req, res) => {
    db.run(`DELETE FROM ${table} WHERE id = ?`, [req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    });
  });
});

// Settings special endpoint (only 1 row)
app.get('/api/settings', (req, res) => {
  db.get("SELECT * FROM settings WHERE id = 1", (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row);
  });
});

app.put('/api/settings', (req, res) => {
  const keys = Object.keys(req.body).filter(k => k !== 'id');
  const values = keys.map(k => req.body[k]);
  const sql = `UPDATE settings SET ${keys.map(k => `${k} = ?`).join(',')} WHERE id = 1`;
  db.run(sql, values, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// Loans with Items Helper
app.get('/api/loans-with-items', (req, res) => {
  db.all("SELECT * FROM loans", [], (err, loans) => {
    if (err) return res.status(500).json({ error: err.message });
    db.all("SELECT * FROM gold_items", [], (err, items) => {
      if (err) return res.status(500).json({ error: err.message });
      const enriched = loans.map(l => ({
        ...l,
        goldItems: items.filter(i => i.loanId === l.id)
      }));
      res.json(enriched);
    });
  });
});

// Add Loan with Items
app.post('/api/loans-complete', (req, res) => {
  const { goldItems, ...loanData } = req.body;
  db.serialize(() => {
    db.run("BEGIN TRANSACTION");
    const keys = Object.keys(loanData);
    const values = Object.values(loanData);
    const sql = `INSERT INTO loans (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
    db.run(sql, values, function(err) {
      if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); }
      
      const itemStmt = db.prepare("INSERT INTO gold_items (loanId, type, description, grossWeight, netWeight, purity, value, photo) VALUES (?,?,?,?,?,?,?,?)");
      goldItems.forEach(item => {
        itemStmt.run(loanData.id, item.type, item.description, item.grossWeight, item.netWeight, item.purity, item.value, item.photo);
      });
      itemStmt.finalize();
      
      db.run("COMMIT", (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id: loanData.id });
      });
    });
  });
});

// Clear All Data
app.post('/api/clear-all', (req, res) => {
  db.serialize(() => {
    db.run("BEGIN TRANSACTION");
    const tables = ['customers', 'loans', 'gold_items', 'payments', 'accounts', 'expenses', 'pledges'];
    tables.forEach(t => db.run(`DELETE FROM ${t}`));
    db.run("COMMIT", (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, message: 'All data cleared' });
    });
  });
});

// Start Server
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
