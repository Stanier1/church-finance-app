const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { client } = require('../db');
const { requireAuth } = require('../auth');

router.use(requireAuth);

function rowToAccount(r) {
  return {
    id: r.id,
    name: r.name,
    logo: r.logo || null,
    opening: r.opening_balance,
    openingDate: r.opening_date,
    createdAt: r.created_at,
  };
}

async function attachMembers(accounts) {
  if (!accounts.length) return accounts;
  const ids = accounts.map(a => a.id);
  const placeholders = ids.map(() => '?').join(',');
  const result = await client.execute({
    sql: `SELECT account_id, name FROM account_members WHERE account_id IN (${placeholders})`,
    args: ids,
  });
  const byAccount = {};
  result.rows.forEach(r => {
    (byAccount[r.account_id] = byAccount[r.account_id] || []).push(r.name);
  });
  accounts.forEach(a => { a.members = byAccount[a.id] || []; });
  return accounts;
}

async function saveMembers(accountId, members) {
  await client.execute({ sql: 'DELETE FROM account_members WHERE account_id = ?', args: [accountId] });
  const list = Array.isArray(members) ? members.filter(m => m && String(m).trim()) : [];
  for (const m of list) {
    await client.execute({
      sql: 'INSERT INTO account_members (id, account_id, name) VALUES (?, ?, ?)',
      args: [crypto.randomUUID(), accountId, String(m).trim()],
    });
  }
}

router.get('/', async (req, res) => {
  const result = await client.execute('SELECT * FROM accounts ORDER BY created_at ASC');
  const accounts = result.rows.map(rowToAccount);
  await attachMembers(accounts);
  res.json(accounts);
});

router.post('/', async (req, res) => {
  const { name, logo, opening, openingDate, members } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Account name is required.' });

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const openingBalance = Number(opening) || 0;
  const date = openingDate || now.slice(0, 10);

  try {
    await client.execute({
      sql: 'INSERT INTO accounts (id, name, logo, opening_balance, opening_date, created_at, updated_at) VALUES (?,?,?,?,?,?,?)',
      args: [id, name.trim(), logo || null, openingBalance, date, now, now],
    });
    await saveMembers(id, members);
    const account = rowToAccount({ id, name: name.trim(), logo: logo || null, opening_balance: openingBalance, opening_date: date, created_at: now });
    account.members = Array.isArray(members) ? members.filter(Boolean) : [];
    res.status(201).json(account);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error creating account.' });
  }
});

router.put('/:id', async (req, res) => {
  const { name, logo, opening, openingDate, members } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Account name is required.' });

  const now = new Date().toISOString();
  try {
    await client.execute({
      sql: 'UPDATE accounts SET name=?, logo=?, opening_balance=?, opening_date=?, updated_at=? WHERE id=?',
      args: [name.trim(), logo || null, Number(opening) || 0, openingDate || now.slice(0, 10), now, req.params.id],
    });
    await saveMembers(req.params.id, members);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error updating account.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await client.execute({ sql: 'DELETE FROM transactions WHERE account_id = ?', args: [req.params.id] });
    await client.execute({ sql: 'DELETE FROM account_members WHERE account_id = ?', args: [req.params.id] });
    await client.execute({ sql: 'DELETE FROM accounts WHERE id = ?', args: [req.params.id] });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error deleting account.' });
  }
});

module.exports = router;
