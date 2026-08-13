const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { client } = require('../db');
const { requireAuth } = require('../auth');

router.use(requireAuth);

function rowToTx(r) {
  return {
    id: r.id,
    account: r.account_id,
    date: r.date,
    type: r.type,
    category: r.category,
    description: r.description || '',
    amount: r.amount,
    createdBy: r.created_by,
    createdByName: r.created_by_name,
    createdAt: r.created_at,
  };
}

router.get('/', async (req, res) => {
  const result = await client.execute('SELECT * FROM transactions ORDER BY date ASC, created_at ASC');
  res.json(result.rows.map(rowToTx));
});

router.post('/', async (req, res) => {
  const { accountId, date, type, category, description, amount } = req.body || {};
  if (!accountId || !date || !type || !category || !amount) {
    return res.status(400).json({ error: 'accountId, date, type, category, and amount are required.' });
  }
  if (!['income', 'expense'].includes(type)) {
    return res.status(400).json({ error: 'type must be "income" or "expense".' });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const amt = Math.abs(Number(amount)) || 0;

  try {
    await client.execute({
      sql: `INSERT INTO transactions
              (id, account_id, date, type, category, description, amount, created_by, created_by_name, created_at, updated_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      args: [id, accountId, date, type, category, description || '', amt, req.user.id, req.user.name, now, now],
    });
    res.status(201).json(rowToTx({
      id, account_id: accountId, date, type, category, description: description || '', amount: amt,
      created_by: req.user.id, created_by_name: req.user.name, created_at: now,
    }));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error creating transaction.' });
  }
});

router.put('/:id', async (req, res) => {
  const { date, type, category, description, amount } = req.body || {};
  if (!date || !type || !category || !amount) {
    return res.status(400).json({ error: 'date, type, category, and amount are required.' });
  }
  const now = new Date().toISOString();
  const amt = Math.abs(Number(amount)) || 0;

  try {
    await client.execute({
      sql: 'UPDATE transactions SET date=?, type=?, category=?, description=?, amount=?, updated_at=? WHERE id=?',
      args: [date, type, category, description || '', amt, now, req.params.id],
    });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error updating transaction.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await client.execute({ sql: 'DELETE FROM transactions WHERE id = ?', args: [req.params.id] });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error deleting transaction.' });
  }
});

module.exports = router;
