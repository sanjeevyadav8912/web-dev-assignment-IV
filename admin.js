const express = require('express');
const store = require('../store');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize('admin')); // RBAC: admins only

router.get('/users', (req, res) => {
  res.json(store.users.map(({ id, username, role, createdAt }) => ({ id, username, role, createdAt })));
});

router.get('/notes', (req, res) => res.json(store.notes));

module.exports = router;
