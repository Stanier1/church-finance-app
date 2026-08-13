// Admin user management — every admin can add or remove other admins.
// There is no public sign-up route on purpose; new logins are only ever
// created by someone who is already logged in (or via the bootstrap admin
// created automatically from ADMIN_EMAIL/ADMIN_PASSWORD on first server start).

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { client } = require('../db');
const { hashPassword, requireAuth } = require('../auth');

router.use(requireAuth);

router.get('/', async (req, res) => {
  const result = await client.execute('SELECT id, name, email, created_at FROM users ORDER BY created_at ASC');
  res.json(result.rows.map(r => ({ id: r.id, name: r.name, email: r.email, createdAt: r.created_at })));
});

router.post('/', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Name is required.' });
  if (!email || !String(email).trim()) return res.status(400).json({ error: 'Email is required.' });
  if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

  const normalizedEmail = String(email).toLowerCase().trim();
  try {
    const existing = await client.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [normalizedEmail] });
    if (existing.rows.length) return res.status(409).json({ error: 'An admin with that email already exists.' });

    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();
    await client.execute({
      sql: 'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      args: [id, name.trim(), normalizedEmail, passwordHash, now],
    });
    res.status(201).json({ id, name: name.trim(), email: normalizedEmail, createdAt: now });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error creating admin.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const countResult = await client.execute('SELECT COUNT(*) as c FROM users');
    const count = Number(countResult.rows[0].c);
    if (count <= 1) return res.status(400).json({ error: 'Cannot delete the only remaining admin account.' });

    await client.execute({ sql: 'DELETE FROM users WHERE id = ?', args: [req.params.id] });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error deleting admin.' });
  }
});

module.exports = router;
