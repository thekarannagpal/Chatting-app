import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { initDb, saveMessage, getMessages } from './db.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS and JSON parsing middleware
app.use(cors({
  origin: '*', // In development, allow connections from any origin
  methods: ['GET', 'POST']
}));
app.use(express.json());

// Create HTTP server and initialize Socket.io
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// REST APIs
// 1. Fetch chat history
app.get('/api/messages', async (req, res) => {
  try {
    const messages = await getMessages(100);
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
});

// 2. Send messages via REST
app.post('/api/messages', async (req, res) => {
  const { username, text } = req.body;
  if (!username || !text) {
    return res.status(400).json({ error: 'Username and message text are required' });
  }

  try {
    const savedMessage = await saveMessage(username, text);
    // Broadcast the new message to all connected Socket.io clients
    io.emit('message', savedMessage);
    res.status(201).json(savedMessage);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to process message' });
  }
});

// Track online users: maps socket.id -> username
const onlineUsers = new Map();

io.on('connection', (socket) => {
  console.log(`Socket client connected: ${socket.id}`);

  // User joins with a username
  socket.on('join', (username) => {
    if (!username) return;
    
    // Register username
    onlineUsers.set(socket.id, username);
    console.log(`User joined: ${username} (Socket: ${socket.id})`);
    
    // Broadcast the updated online users list
    io.emit('online_users', Array.from(new Set(onlineUsers.values())));
  });

  // Handle instant messaging via Socket.io
  socket.on('message', async (data) => {
    const { username, text } = data;
    if (!username || !text) return;

    try {
      const savedMessage = await saveMessage(username, text);
      // Broadcast message to all connected clients
      io.emit('message', savedMessage);
    } catch (error) {
      console.error('Error handling socket message:', error);
      socket.emit('error', { message: 'Failed to deliver message' });
    }
  });

  // Handle typing indicator status
  socket.on('typing', (data) => {
    const { username, isTyping } = data;
    if (!username) return;
    
    // Broadcast typing status to everyone except the sender
    socket.broadcast.emit('typing', { username, isTyping });
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const username = onlineUsers.get(socket.id);
    if (username) {
      onlineUsers.delete(socket.id);
      console.log(`User disconnected: ${username} (Socket: ${socket.id})`);
      // Broadcast updated online users list
      io.emit('online_users', Array.from(new Set(onlineUsers.values())));
      // Reset typing status on clients for the disconnected user
      io.emit('typing', { username, isTyping: false });
    }
  });
});

// Initialize database first, then start server
async function startServer() {
  await initDb();
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Chat server is running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start chat server:', error);
});
