const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  const roles = db.prepare('SELECT * FROM roles WHERE is_active = 1 ORDER BY team, name').all();
  res.json(roles);
});

router.get('/all', (req, res) => {
  const roles = db.prepare('SELECT * FROM roles ORDER BY team, name').all();
  res.json(roles);
});

router.get('/:id', (req, res) => {
  const role = db.prepare('SELECT * FROM roles WHERE id = ?').get(req.params.id);
  if (!role) return res.status(404).json({ error: 'Role not found' });
  res.json(role);
});

module.exports = router;
