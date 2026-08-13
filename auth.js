// Auth helpers — bcrypt password hashing + JWT sessions stored in an
// httpOnly cookie. requireAuth re-checks the DB on every request so a
// deleted admin's existing session stops working immediately.

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { client } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-insecure-secret-change-me';
if (!process.env.JWT_SECRET) {
  console.warn('[auth] JWT_SECRET not set — using an insecure default. Set JWT_SECRET in production (Render can auto-generate this for you).');
}

const COOKIE_NAME = 'church_session';

function hashPassword(pw) {
  return bcrypt.hash(pw, 10);
}

function verifyPassword(pw, hash) {
  return bcrypt.compare(pw, hash);
}

function signToken(user) {
  return jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '30d' });
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

async function requireAuth(req, res, next) {
  const token = req.cookies ? req.cookies[COOKIE_NAME] : null;
  if (!token) return res.status(401).json({ error: 'Not logged in.' });

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return res.status(401).json({ error: 'Session expired, please log in again.' });
  }

  try {
    const result = await client.execute({ sql: 'SELECT id, name, email FROM users WHERE id = ?', args: [payload.id] });
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'This account no longer exists.' });
    req.user = { id: user.id, name: user.name, email: user.email };
    next();
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error validating session.' });
  }
}

module.exports = { hashPassword, verifyPassword, signToken, setAuthCookie, clearAuthCookie, requireAuth, COOKIE_NAME };
