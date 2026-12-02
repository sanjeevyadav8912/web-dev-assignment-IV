// Event-driven features built on Node's EventEmitter
const EventEmitter = require('events');

class AppEvents extends EventEmitter {}
const appEvents = new AppEvents();

const stamp = () => new Date().toISOString();

appEvents.on('user:registered', (u) =>
  console.log(`[EVENT ${stamp()}] user:registered -> ${u.username} (${u.role})`));

appEvents.on('user:loggedIn', (u) =>
  console.log(`[EVENT ${stamp()}] user:loggedIn -> ${u.username}`));

appEvents.on('login:failed', ({ username }) =>
  console.warn(`[EVENT ${stamp()}] login:failed -> ${username}`));

appEvents.on('note:created', (n) =>
  console.log(`[EVENT ${stamp()}] note:created -> #${n.id} by user ${n.ownerId}`));

appEvents.on('note:updated', (n) =>
  console.log(`[EVENT ${stamp()}] note:updated -> #${n.id}`));

appEvents.on('note:deleted', (n) =>
  console.log(`[EVENT ${stamp()}] note:deleted -> #${n.id}`));

appEvents.on('chat:joined', ({ username }) =>
  console.log(`[EVENT ${stamp()}] chat:joined -> ${username}`));

appEvents.on('chat:left', ({ username }) =>
  console.log(`[EVENT ${stamp()}] chat:left -> ${username}`));

appEvents.on('chat:message', ({ username, text }) =>
  console.log(`[EVENT ${stamp()}] chat:message -> ${username}: ${text}`));

module.exports = appEvents;
