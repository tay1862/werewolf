const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const db = require('./db');
const rolesRouter = require('./routes/roles');
const adminRouter = require('./routes/admin');
const registerGameHandlers = require('./socket/gameHandler');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 30000,
  pingInterval: 10000,
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const CARDS_DIR = path.join(__dirname, '..', 'cards');
const PROJECT_ROOT = path.join(__dirname, '..');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(CARDS_DIR)) fs.mkdirSync(CARDS_DIR, { recursive: true });

app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/cards', express.static(CARDS_DIR));
app.use('/cards', express.static(PROJECT_ROOT, { index: false }));

app.use('/api/roles', rolesRouter);
app.use('/api/admin', adminRouter);

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (req, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

registerGameHandlers(io, db);

const PORT = process.env.PORT || 3008;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🐺 ເກມຟານບ້ານ server running on port ${PORT}`);
});
