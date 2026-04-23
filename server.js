// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Simple in-memory room store: { roomId: { passwordHash, createdAt } }
// NOTE: This is ephemeral and resets when server restarts.
const rooms = Object.create(null);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Create a new room with a required password
app.post('/create', async (req, res) => {
  const { password } = req.body || {};
  if (!password || typeof password !== 'string' || password.trim().length < 3) {
    return res.status(400).json({ error: 'Password required (min 3 chars).' });
  }

  const roomId = uuidv4();
  const salt = bcrypt.genSaltSync(10);
  const passwordHash = bcrypt.hashSync(password, salt);

  rooms[roomId] = {
    passwordHash,
    createdAt: Date.now()
  };

  // Optionally prune old rooms if desired (not implemented here)
  res.json({ roomId });
});

// Minimal endpoint to check room exists (without revealing password)
app.get('/room/:roomId', (req, res) => {
  const { roomId } = req.params;
  if (rooms[roomId]) return res.json({ exists: true });
  return res.status(404).json({ exists: false });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  // join-room event: { roomId, password, name }
  socket.on('join-room', (payload) => {
    try {
      const { roomId, password, name } = payload || {};
      if (!roomId || !password) {
        socket.emit('join-error', { message: 'Room ID and password required.' });
        return;
      }
      const room = rooms[roomId];
      if (!room) {
        socket.emit('join-error', { message: 'Room not found or expired.' });
        return;
      }
      const ok = bcrypt.compareSync(password, room.passwordHash);
      if (!ok) {
        socket.emit('join-error', { message: 'Incorrect password.' });
        return;
      }

      // Allow join
      socket.join(roomId);
      socket.roomId = roomId;
      socket.displayName = (typeof name === 'string' && name.trim().length > 0) ? name.trim() : 'Anonymous';

      // Notify only the room (not persisted)
      socket.to(roomId).emit('system-message', {
        text: `${socket.displayName} joined.`,
        ts: Date.now()
      });

      // Ack
      socket.emit('joined', { roomId });

      // Optionally keep track of current clients count
      const clients = io.sockets.adapter.rooms.get(roomId) || new Set();
      io.to(roomId).emit('presence', { count: clients.size });
    } catch (err) {
      socket.emit('join-error', { message: 'Server error on join.' });
    }
  });

  // handle messages { text }
  socket.on('message', (msg) => {
    const roomId = socket.roomId;
    if (!roomId) return socket.emit('error', { message: 'Not in a room.' });
    const out = {
      from: socket.displayName || 'Anonymous',
      text: String((msg && msg.text) || '').slice(0, 2000),
      ts: Date.now()
    };
    // Broadcast to room only
    io.to(roomId).emit('message', out);
  });

  // typing indicator
  socket.on('typing', (isTyping) => {
    const roomId = socket.roomId;
    if (!roomId) return;
    socket.to(roomId).emit('typing', {
      from: socket.displayName,
      typing: !!isTyping
    });
  });

  socket.on('disconnect', () => {
    const roomId = socket.roomId;
    if (roomId) {
      socket.to(roomId).emit('system-message', {
        text: `${socket.displayName || 'Someone'} left.`,
        ts: Date.now()
      });
      const clients = io.sockets.adapter.rooms.get(roomId) || new Set();
      io.to(roomId).emit('presence', { count: clients.size });
      // Optionally: prune room when no clients remain
      if (!clients.size && rooms[roomId]) {
        // keep the room for a short time if you want, or remove immediately
        // For stronger privacy, remove it immediately:
        delete rooms[roomId];
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Private chat server running on http://localhost:${PORT}`);
});
