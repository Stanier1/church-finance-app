require('dotenv').config();

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');

const { client, initSchema } = require('./db');
const { hashPassword } = require('./auth');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const accountRoutes = require('./routes/accounts');
const transactionRoutes = require('./routes/transactions');
const categoryRoutes = require('./routes/categories');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/categories', categoryRoutes);

app.use(express.static(PUBLIC_DIR));

// Single-page app: any non-API route serves the same index.html.
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Creates the very first admin login from ADMIN_NAME/ADMIN_EMAIL/ADMIN_PASSWORD
// env vars, but only if no admins exist yet. After that, admins are managed
// from inside the app (Admins tab) — this never overwrites or duplicates.
async function ensureBootstrapAdmin() {
  const result = await client.execute('SELECT COUNT(*) as c FROM users');
  const count = Number(result.rows[0].c);
  if (count > 0) return;

  const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = process.env.ADMIN_NAME || 'Admin';

  if (!email || !password) {
    console.warn(
      '\n[setup] No admin accounts exist yet, and ADMIN_EMAIL / ADMIN_PASSWORD are not set.\n' +
      '[setup] Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD (in .env locally, or Render env vars),\n' +
      '[setup] then restart the server to create the first admin login.\n'
    );
    return;
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();
  await client.execute({
    sql: 'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?,?,?,?,?)',
    args: [id, name, email, passwordHash, now],
  });
  console.log(`[setup] Created first admin account: ${email}`);
}

async function start() {
  await initSchema();
  await ensureBootstrapAdmin();
  app.listen(PORT, () => {
    console.log(`Church Finance Dashboard running at http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
