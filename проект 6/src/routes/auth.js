const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, RefreshToken } = require('../models');
const { check } = require('../utils');

const hash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

async function issueTokens(user) {
  const accessToken = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  await RefreshToken.create({ tokenHash: hash(refreshToken), expiresAt, userId: user.id });
  return { accessToken, refreshToken };
}

function credentials(body = {}) {
  const { email, password } = body;
  check(typeof email === 'string' && /^\S+@\S+\.\S+$/.test(email), 'Valid email is required');
  check(typeof password === 'string' && password.length >= 8 && password.length <= 72, 'Password must be 8-72 characters');
  return { email: email.toLowerCase(), password };
}

router.post('/register', async (req, res) => {
  const { email, password } = credentials(req.body);
  check(!(await User.findOne({ where: { email } })), 'Email already registered', 409);
  // role is never taken from the request body
  const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ id: user.id, email, role: user.role });
});

router.post('/login', async (req, res) => {
  const { email, password } = credentials(req.body);
  const user = await User.findOne({ where: { email } });
  check(user && (await bcrypt.compare(password, user.passwordHash)), 'Wrong email or password', 401);
  res.json(await issueTokens(user));
});

// destroy() returns the number of deleted rows, so a token works only once
async function consume(body = {}) {
  const row = await RefreshToken.findOne({ where: { tokenHash: hash(body.refreshToken) } });
  check(row && (await RefreshToken.destroy({ where: { id: row.id } })), 'Invalid refresh token', 401);
  return row;
}

router.post('/refresh', async (req, res) => {
  const row = await consume(req.body);
  check(row.expiresAt > new Date(), 'Refresh token expired', 401);
  res.json(await issueTokens(await User.findByPk(row.userId)));
});

router.post('/logout', async (req, res) => {
  await consume(req.body);
  res.status(204).end();
});

module.exports = router;
