import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static('public'));

// --- ICE server config endpoint (for client) ---
app.get('/config', (_req, res) => {
  const stunUrls = (process.env.STUN_URLS && process.env.STUN_URLS.split(',')) || [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
    'stun:stun2.l.google.com:19302',
    'stun:stun3.l.google.com:19302',
    'stun:stun4.l.google.com:19302'
  ];

  const iceServers = [{ urls: stunUrls }];

  // Optional TURN
  if (process.env.TURN_URLS && process.env.TURN_USERNAME && process.env.TURN_PASSWORD) {
    const turnUrls = process.env.TURN_URLS.split(',').map(u => u.trim()).filter(Boolean);
    iceServers.push({
      urls: turnUrls,
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_PASSWORD
    });
  }

  res.json({ iceServers });
});

// --- Matchmaking state ---
const waitingQueue = [];        // array of socket ids waiting
const partners = new Map();     // socket.id -> partnerId

const cleanupPair = (id) => {
  const partnerId = partners.get(id);
  if (partnerId) {
    partners.delete(id);
    partners.delete(partnerId);
  }
};

const dequeue = (id) => {
  const idx = waitingQueue.indexOf(id);
  if (idx !== -1) waitingQueue.splice(idx, 1);
};

const pairSockets = (aId, bId) => {
  partners.set(aId, bId);
  partners.set(bId, aId);
  const roomId = crypto.randomBytes(8).toString('hex');
  // Randomly choose initiator
  const initiatorIsA = Math.random() < 0.5;
  io.to(aId).emit('matched', { roomId, initiator: initiatorIsA });
  io.to(bId).emit('matched', { roomId, initiator: !initiatorIsA });
};

const tryMatch = (socket) => {
  // Remove from queue if already there
  dequeue(socket.id);
  // If someone is waiting, pair with them
  const partnerId = waitingQueue.shift();
  if (partnerId && io.sockets.sockets.get(partnerId)) {
    pairSockets(socket.id, partnerId);
  } else {
    // Otherwise, enqueue
    waitingQueue.push(socket.id);
    socket.emit('waiting');
  }
};

io.on('connection', (socket) => {
  // Client asks to find a random partner
  socket.on('find', () => {
    tryMatch(socket);
  });

  // Relay WebRTC SDP offers/answers
  socket.on('signal', (payload) => {
    const targetId = partners.get(socket.id);
    if (targetId) {
      io.to(targetId).emit('signal', payload);
    }
  });

  // Relay ICE candidates
  socket.on('ice-candidate', (candidate) => {
    const targetId = partners.get(socket.id);
    if (targetId) {
      io.to(targetId).emit('ice-candidate', candidate);
    }
  });

  // Text chat
  socket.on('message', (text) => {
    const targetId = partners.get(socket.id);
    if (targetId) {
      io.to(targetId).emit('message', text);
    }
  });

  // "Next" button logic
  socket.on('next', () => {
    const partnerId = partners.get(socket.id);
    if (partnerId) {
      io.to(partnerId).emit('partner-left');
    }
    cleanupPair(socket.id);
    tryMatch(socket);
    if (partnerId && io.sockets.sockets.get(partnerId)) {
      // Requeue partner
      tryMatch(io.sockets.sockets.get(partnerId));
    }
  });

  socket.on('report', (reason) => {
    console.log(`[REPORT] ${socket.id} reports partner ${partners.get(socket.id)}: ${reason}`);
    // In production: persist, rate-limit, ban, etc.
  });

  socket.on('disconnect', () => {
    dequeue(socket.id);
    const partnerId = partners.get(socket.id);
    cleanupPair(socket.id);
    if (partnerId && io.sockets.sockets.get(partnerId)) {
      io.to(partnerId).emit('partner-left');
      // Put partner back into queue
      tryMatch(io.sockets.sockets.get(partnerId));
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
