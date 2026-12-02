const express = require('express');
const store = require('../store');
const events = require('../events');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate); // every notes route is protected

function validate(body, partial = false) {
  const { title, content } = body || {};
  if (!partial || title !== undefined) {
    if (typeof title !== 'string' || !title.trim() || title.length > 100) return 'Title is required (max 100 chars)';
  }
  if (!partial || content !== undefined) {
    if (typeof content !== 'string' || content.length > 5000) return 'Content must be a string (max 5000 chars)';
  }
  return null;
}

// Fetch a note only if it belongs to the requester
function findOwned(req, res) {
  const note = store.notes.find((n) => n.id === parseInt(req.params.id, 10));
  if (!note || note.ownerId !== req.user.id) {
    // Same response for "missing" and "not yours" so IDs can't be probed
    res.status(404).json({ error: 'Note not found' });
    return null;
  }
  return note;
}

// CREATE
router.post('/', (req, res) => {
  const err = validate(req.body);
  if (err) return res.status(400).json({ error: err });

  const now = new Date().toISOString();
  const note = {
    id: store.nextNoteId(),
    ownerId: req.user.id,
    title: req.body.title.trim(),
    content: req.body.content,
    createdAt: now,
    updatedAt: now,
  };
  store.notes.push(note);
  events.emit('note:created', note);
  res.status(201).json(note);
});

// READ all (own)
router.get('/', (req, res) => {
  res.json(store.notes.filter((n) => n.ownerId === req.user.id));
});

// READ one
router.get('/:id', (req, res) => {
  const note = findOwned(req, res);
  if (note) res.json(note);
});

// UPDATE
router.put('/:id', (req, res) => {
  const note = findOwned(req, res);
  if (!note) return;
  const err = validate(req.body, true);
  if (err) return res.status(400).json({ error: err });

  if (req.body.title !== undefined) note.title = req.body.title.trim();
  if (req.body.content !== undefined) note.content = req.body.content;
  note.updatedAt = new Date().toISOString();
  events.emit('note:updated', note);
  res.json(note);
});

// DELETE
router.delete('/:id', (req, res) => {
  const note = findOwned(req, res);
  if (!note) return;
  store.notes.splice(store.notes.indexOf(note), 1);
  events.emit('note:deleted', note);
  res.json({ message: 'Note deleted' });
});

module.exports = router;
