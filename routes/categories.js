// Custom categories that admins type in on top of the built-in preset list.
// The preset lists themselves live in the frontend (public/index.html) since
// they never change; only custom, admin-typed categories are persisted here
// so they show up for everyone, on every device.

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { client } = require('../db');
const { requireAuth } = require('../auth');

router.use(requireAuth);

router.get('/', async (req, res) => {
  const result = await client.execute('SELECT type, name FROM custom_categories ORDER BY name ASC');
  const out = { income: [], expense: [] };
  result.rows.forEach(r => { if (out[r.type]) out[r.type].push(r.name); });
  res.json(out);
});

router.post('/', async (req, res) => {
  const { type, name } = req.body || {};
  if (!['income', 'expense'].includes(type) || !name || !String(name).trim()) {
    return res.status(400).json({ error: 'type ("income"/"expense") and name are required.' });
  }
  try {
    await client.execute({
      sql: 'INSERT INTO custom_categories (id, type, name) VALUES (?, ?, ?)',
      args: [crypto.randomUUID(), type, String(name).trim()],
    });
  } catch (e) {
    // Already exists (UNIQUE constraint) — that's fine, it's already available to everyone.
  }
  res.status(201).json({ ok: true });
});

module.exports = router;
