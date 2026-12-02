const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const config = require('../config');
const store = require('../store');
const events = require('../events');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Dummy hash so login takes similar time whether or not the user exists
const DUMMY_HASH = bcrypt.hashSync('dummy-password', config.saltRounds);

// Very small in-memory login throttle: 5 failures / 15 min per username
const attempts = new Map();
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;

function isLocked(username) {
  const rec = attempts.get(username);
  if (!rec) return false;
  if (Date.now() - rec.first > WINDOW_MS) { attempts.delete(username); return false; }
  return rec.count >= MAX_FAILS;
}
function recordFail(username) {
  const rec = attempts.get(username);
  if (!rec || Date.now() - rec.first > WINDOW_MS) attempts.set(username, { count: 1, first: Date.now() });
  else rec.count++;
}

const signToken = (user) =>
  jwt.sign({ sub: user.id, username: user.username, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });

// POST /api/auth/signup
router.post('/signup', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};

    if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({ error: 'Username must be 3-20 chars: letters, numbers, underscore' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const uname = username.toLowerCase();
    if (store.users.some((u) => u.username === uname)) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const passwordHash = await bcrypt.hash(password, config.saltRounds);
    const user = {
      id: store.nextUserId(),
      username: uname,
      passwordHash,
      role: uname === config.adminUsername ? 'admin' : 'user',
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    events.emit('user:registered', user);

    res.status(201).json({
      message: 'User registered successfully',
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (err) { next(err); }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const uname = username.toLowerCase();
    if (isLocked(uname)) {
      return res.status(429).json({ error: 'Too many failed attempts. Try again later.' });
    }

    const user = store.users.find((u) => u.username === uname);
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

    if (!user || !ok) {
      recordFail(uname);
      events.emit('login:failed', { username: uname });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    attempts.delete(uname);
    events.emit('user:loggedIn', user);
    res.json({
      message: 'Login successful',
      token: signToken(user),
      expiresIn: config.jwtExpiresIn,
    });
  } catch (err) { next(err); }
});

// GET /api/auth/profile  (protected)
router.get('/profile', authenticate, (req, res) => {
  const user = store.users.find((u) => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: user.id, username: user.username, role: user.role, createdAt: user.createdAt });
});

module.exports = router;
