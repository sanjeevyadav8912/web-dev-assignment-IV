// Simple in-memory data store (swap for a real DB in production)
const users = [];
const notes = [];
let userSeq = 1;
let noteSeq = 1;

module.exports = {
  users,
  notes,
  nextUserId: () => userSeq++,
  nextNoteId: () => noteSeq++,
};
