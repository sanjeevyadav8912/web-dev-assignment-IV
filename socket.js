const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('./config');
const events = require('./events');

function initSocket(httpServer) {
  const io = new Server(httpServer);
  const online = new Map(); // socket.id -> username

  // Authenticate the socket handshake with the same JWT used by REST
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication required'));
    try {
      const p = jwt.verify(token, jwtSecret);
      socket.user = { id: p.sub, username: p.username, role: p.role };
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const { username } = socket.user;
    online.set(socket.id, username);
    events.emit('chat:joined', { username });

    socket.broadcast.emit('chat:system', { text: `${username} joined the chat` });
    io.emit('chat:online', [...new Set(online.values())]);

    socket.on('chat:message', (text) => {
      if (typeof text !== 'string' || !text.trim() || text.length > 500) return;
      const msg = { username, text: text.trim(), time: new Date().toISOString() };
      events.emit('chat:message', msg);
      io.emit('chat:message', msg);
    });

    socket.on('chat:typing', () => socket.broadcast.emit('chat:typing', { username }));

    // Private message to a specific user
    socket.on('chat:private', ({ to, text } = {}) => {
      if (typeof to !== 'string' || typeof text !== 'string' || !text.trim()) return;
      for (const [id, name] of online) {
        if (name === to.toLowerCase()) {
          io.to(id).emit('chat:private', { from: username, text: text.trim(), time: new Date().toISOString() });
        }
      }
    });

    socket.on('disconnect', () => {
      online.delete(socket.id);
      events.emit('chat:left', { username });
      socket.broadcast.emit('chat:system', { text: `${username} left the chat` });
      io.emit('chat:online', [...new Set(online.values())]);
    });
  });

  return io;
}

module.exports = initSocket;
