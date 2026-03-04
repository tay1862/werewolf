const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `role_${Date.now()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/roles', (req, res) => {
  const roles = db.prepare('SELECT * FROM roles ORDER BY team, name').all();
  res.json(roles);
});

router.post('/roles', upload.single('image'), (req, res) => {
  const { name, display_name, description, ability, team } = req.body;
  if (!name || !display_name || !description || !team) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const image_filename = req.file ? req.file.filename : null;
  try {
    const stmt = db.prepare(
      `INSERT INTO roles (name, display_name, description, ability, team, image_filename)
       VALUES (@name, @display_name, @description, @ability, @team, @image_filename)`
    );
    const result = stmt.run({ name, display_name, description, ability: ability || '', team, image_filename });
    const role = db.prepare('SELECT * FROM roles WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(role);
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Role name already exists' });
    res.status(500).json({ error: err.message });
  }
});

router.put('/roles/:id', upload.single('image'), (req, res) => {
  const { display_name, description, ability, team, is_active } = req.body;
  const existing = db.prepare('SELECT * FROM roles WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Role not found' });

  const image_filename = req.file ? req.file.filename : existing.image_filename;

  db.prepare(
    `UPDATE roles SET display_name=@display_name, description=@description, ability=@ability,
     team=@team, image_filename=@image_filename, is_active=@is_active WHERE id=@id`
  ).run({
    id: req.params.id,
    display_name: display_name || existing.display_name,
    description: description || existing.description,
    ability: ability !== undefined ? ability : existing.ability,
    team: team || existing.team,
    image_filename,
    is_active: is_active !== undefined ? parseInt(is_active) : existing.is_active,
  });

  res.json(db.prepare('SELECT * FROM roles WHERE id = ?').get(req.params.id));
});

router.delete('/roles/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM roles WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Role not found' });
  db.prepare('DELETE FROM roles WHERE id = ?').run(req.params.id);
  if (existing.image_filename && !['werewolf.png','alphaWolf.png','villager.png','seer.png',
    'doctor.png','bodyguard.png','witch.png','hunter.png','mayor.png','cupid.png',
    'drunk.png','fool.png','tanner.png'].includes(existing.image_filename)) {
    const imgPath = path.join(UPLOADS_DIR, existing.image_filename);
    if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
  }
  res.json({ success: true });
});

module.exports = router;
