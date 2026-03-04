const { v4: uuidv4 } = require('uuid');

const rooms = {};

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getPublicRoom(room) {
  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    timer: room.timer,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isGM: p.isGM,
      alive: p.alive,
      connected: p.connected,
    })),
    votes: room.votes,
    chat: room.chat.slice(-50),
    wolfChat: undefined,
    gameStarted: room.gameStarted,
    gameEnded: room.gameEnded,
    winner: room.winner,
    recap: room.recap,
  };
}

function getGMRoom(room) {
  return {
    ...getPublicRoom(room),
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isGM: p.isGM,
      alive: p.alive,
      connected: p.connected,
      role: p.role,
      team: p.team,
    })),
  };
}

module.exports = function registerGameHandlers(io, db) {
  io.on('connection', (socket) => {
    socket.on('create-room', ({ playerName }, callback) => {
      let code;
      do { code = generateRoomCode(); } while (rooms[code]);

      const player = { id: socket.id, name: playerName, isGM: true, alive: true, connected: true, role: null, team: null };
      rooms[code] = {
        code,
        gmId: socket.id,
        players: [player],
        phase: 'lobby',
        round: 0,
        timer: null,
        gameStarted: false,
        gameEnded: false,
        winner: null,
        votes: {},
        voteHistory: [],
        chat: [],
        wolfChat: [],
        roleConfig: [],
        recap: [],
        phaseTimerInterval: null,
        phaseTimeLeft: 0,
      };

      socket.join(code);
      socket.data.roomCode = code;
      socket.data.playerId = socket.id;

      callback({ success: true, code, isGM: true, playerId: socket.id });
      io.to(code).emit('room-update', getPublicRoom(rooms[code]));
    });

    socket.on('join-room', ({ code, playerName }, callback) => {
      const room = rooms[code.toUpperCase()];
      if (!room) return callback({ success: false, error: 'ไม่พบห้องนี้' });
      if (room.gameStarted) return callback({ success: false, error: 'เกมเริ่มไปแล้ว' });

      const existing = room.players.find((p) => p.id === socket.id);
      if (existing) {
        existing.connected = true;
        socket.join(code.toUpperCase());
        socket.data.roomCode = code.toUpperCase();
        return callback({ success: true, code: code.toUpperCase(), isGM: existing.isGM, playerId: socket.id });
      }

      const player = { id: socket.id, name: playerName, isGM: false, alive: true, connected: true, role: null, team: null };
      room.players.push(player);
      socket.join(code.toUpperCase());
      socket.data.roomCode = code.toUpperCase();
      socket.data.playerId = socket.id;

      callback({ success: true, code: code.toUpperCase(), isGM: false, playerId: socket.id });
      io.to(code.toUpperCase()).emit('room-update', getPublicRoom(room));
    });

    socket.on('start-game', ({ code, roleConfig }, callback) => {
      const room = rooms[code];
      if (!room) return callback?.({ success: false, error: 'ไม่พบห้อง' });
      if (room.gmId !== socket.id) return callback?.({ success: false, error: 'เฉพาะ GM เท่านั้น' });

      const playerCount = room.players.filter((p) => !p.isGM).length;
      const totalRoles = roleConfig.reduce((sum, r) => sum + r.count, 0);
      if (totalRoles !== playerCount) {
        return callback?.({ success: false, error: `จำนวน role (${totalRoles}) ไม่ตรงกับผู้เล่น (${playerCount})` });
      }

      const allRoles = [];
      for (const rc of roleConfig) {
        const roleData = db.prepare('SELECT * FROM roles WHERE name = ? AND is_active = 1').get(rc.name);
        if (!roleData) return callback?.({ success: false, error: `Role ${rc.name} ไม่พบ` });
        for (let i = 0; i < rc.count; i++) allRoles.push(roleData);
      }

      const shuffledRoles = shuffle(allRoles);
      const nonGMPlayers = room.players.filter((p) => !p.isGM);
      nonGMPlayers.forEach((p, i) => {
        p.role = shuffledRoles[i];
        p.team = shuffledRoles[i].team;
      });

      room.gameStarted = true;
      room.phase = 'reveal';
      room.round = 0;
      room.roleConfig = roleConfig;

      room.players.forEach((p) => {
        if (!p.isGM && p.role) {
          io.to(p.id).emit('your-role', { role: p.role });
        }
      });

      callback?.({ success: true });
      io.to(code).emit('room-update', getPublicRoom(room));
      io.to(code).emit('phase-change', { phase: 'reveal', message: 'แจกไพ่แล้ว! แต่ละคนดู role ของตัวเองได้เลย' });

      const gmSocket = io.sockets.sockets.get(room.gmId);
      if (gmSocket) gmSocket.emit('gm-update', getGMRoom(room));
    });

    socket.on('set-phase', ({ code, phase, duration }, callback) => {
      const room = rooms[code];
      if (!room) return;
      if (room.gmId !== socket.id) return;

      if (room.phaseTimerInterval) {
        clearInterval(room.phaseTimerInterval);
        room.phaseTimerInterval = null;
      }

      room.phase = phase;
      if (phase === 'night') room.round += 1;

      const phaseMessages = {
        day: `กลางวัน - รอบที่ ${room.round}: ถกเถียงและโหวตเนรณ`,
        night: `กลางคืน - รอบที่ ${room.round}: ปิดตา หมาป่าลงมือ...`,
        reveal: 'เปิดเผย role!',
        vote: 'เวลาโหวต! เลือกคนที่จะเนรณออกจากหมู่บ้าน',
      };

      const dur = duration || (phase === 'night' ? 60 : 120);
      room.phaseTimeLeft = dur;
      room.votes = {};

      if (dur > 0) {
        room.phaseTimerInterval = setInterval(() => {
          room.phaseTimeLeft -= 1;
          io.to(code).emit('timer-tick', { timeLeft: room.phaseTimeLeft });
          if (room.phaseTimeLeft <= 0) {
            clearInterval(room.phaseTimerInterval);
            room.phaseTimerInterval = null;
            if (phase === 'vote') {
              resolveVote(io, room, code, db);
            }
          }
        }, 1000);
      }

      io.to(code).emit('phase-change', { phase, message: phaseMessages[phase] || phase, duration: dur });
      io.to(code).emit('room-update', getPublicRoom(room));
      const gmSocket = io.sockets.sockets.get(room.gmId);
      if (gmSocket) gmSocket.emit('gm-update', getGMRoom(room));
      callback?.({ success: true });
    });

    socket.on('kill-player', ({ code, playerId }, callback) => {
      const room = rooms[code];
      if (!room) return;
      if (room.gmId !== socket.id) return;

      const player = room.players.find((p) => p.id === playerId);
      if (!player) return callback?.({ success: false, error: 'ไม่พบผู้เล่น' });

      player.alive = false;

      const recapEntry = {
        round: room.round,
        phase: room.phase,
        action: 'killed',
        playerId: player.id,
        playerName: player.name,
        role: player.role,
      };
      room.recap.push(recapEntry);

      io.to(code).emit('player-killed', {
        playerId: player.id,
        playerName: player.name,
        role: player.role,
      });
      io.to(code).emit('room-update', getPublicRoom(room));
      const gmSocket = io.sockets.sockets.get(room.gmId);
      if (gmSocket) gmSocket.emit('gm-update', getGMRoom(room));
      callback?.({ success: true });
    });

    socket.on('revive-player', ({ code, playerId }, callback) => {
      const room = rooms[code];
      if (!room || room.gmId !== socket.id) return;
      const player = room.players.find((p) => p.id === playerId);
      if (!player) return callback?.({ success: false });
      player.alive = true;
      io.to(code).emit('room-update', getPublicRoom(room));
      const gmSocket = io.sockets.sockets.get(room.gmId);
      if (gmSocket) gmSocket.emit('gm-update', getGMRoom(room));
      callback?.({ success: true });
    });

    socket.on('broadcast', ({ code, message }, callback) => {
      const room = rooms[code];
      if (!room) return;
      if (room.gmId !== socket.id) return;
      io.to(code).emit('gm-broadcast', { message, timestamp: Date.now() });
      callback?.({ success: true });
    });

    socket.on('cast-vote', ({ code, targetId }, callback) => {
      const room = rooms[code];
      if (!room) return;

      const voter = room.players.find((p) => p.id === socket.id);
      if (!voter || !voter.alive) return callback?.({ success: false, error: 'ไม่สามารถโหวตได้' });

      room.votes[socket.id] = targetId;

      const aliveCount = room.players.filter((p) => p.alive && !p.isGM).length;
      const voteCount = Object.keys(room.votes).length;

      io.to(code).emit('vote-update', {
        votes: room.votes,
        players: room.players.filter((p) => !p.isGM).map((p) => ({ id: p.id, name: p.name, alive: p.alive })),
        total: aliveCount,
        cast: voteCount,
      });

      callback?.({ success: true });
    });

    socket.on('end-vote', ({ code }, callback) => {
      const room = rooms[code];
      if (!room || room.gmId !== socket.id) return;
      if (room.phaseTimerInterval) {
        clearInterval(room.phaseTimerInterval);
        room.phaseTimerInterval = null;
      }
      resolveVote(io, room, code, db);
      callback?.({ success: true });
    });

    socket.on('send-chat', ({ code, message, channel }, callback) => {
      const room = rooms[code];
      if (!room) return;

      const sender = room.players.find((p) => p.id === socket.id);
      if (!sender) return;

      const isWolfChannel = channel === 'wolf';
      if (isWolfChannel) {
        const isWolf = sender.team === 'werewolf' || sender.isGM;
        if (!isWolf) return callback?.({ success: false, error: 'เฉพาะ Werewolf เท่านั้น' });
      }

      const msg = {
        id: uuidv4(),
        senderId: socket.id,
        senderName: sender.name,
        message,
        channel: isWolfChannel ? 'wolf' : 'public',
        timestamp: Date.now(),
      };

      if (isWolfChannel) {
        room.wolfChat.push(msg);
        const wolfPlayers = room.players.filter((p) => p.team === 'werewolf');
        wolfPlayers.forEach((p) => io.to(p.id).emit('chat-message', msg));
        const gmSocket = io.sockets.sockets.get(room.gmId);
        if (gmSocket) gmSocket.emit('chat-message', msg);
      } else {
        room.chat.push(msg);
        io.to(code).emit('chat-message', msg);
      }

      callback?.({ success: true });
    });

    socket.on('end-game', ({ code, winner }, callback) => {
      const room = rooms[code];
      if (!room || room.gmId !== socket.id) return;

      if (room.phaseTimerInterval) {
        clearInterval(room.phaseTimerInterval);
        room.phaseTimerInterval = null;
      }

      room.gameEnded = true;
      room.winner = winner;

      io.to(code).emit('game-ended', {
        winner,
        recap: room.recap,
        players: room.players.map((p) => ({
          id: p.id,
          name: p.name,
          role: p.role,
          team: p.team,
          alive: p.alive,
        })),
      });

      callback?.({ success: true });
    });

    socket.on('get-gm-data', ({ code }, callback) => {
      const room = rooms[code];
      if (!room) return callback?.({ success: false });
      if (room.gmId !== socket.id) return callback?.({ success: false });
      callback?.({ success: true, data: getGMRoom(room) });
    });

    socket.on('get-room', ({ code }, callback) => {
      const room = rooms[code];
      if (!room) return callback?.({ success: false, error: 'ไม่พบห้อง' });
      callback?.({ success: true, data: getPublicRoom(room) });
    });

    socket.on('disconnect', () => {
      const code = socket.data.roomCode;
      if (!code || !rooms[code]) return;
      const room = rooms[code];
      const player = room.players.find((p) => p.id === socket.id);
      if (player) {
        player.connected = false;
        io.to(code).emit('room-update', getPublicRoom(room));
      }
    });
  });
};

function resolveVote(io, room, code, db) {
  const voteCounts = {};
  for (const [, targetId] of Object.entries(room.votes)) {
    voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
  }

  let maxVotes = 0;
  let exiled = null;
  for (const [playerId, count] of Object.entries(voteCounts)) {
    if (count > maxVotes) {
      maxVotes = count;
      exiled = playerId;
    }
  }

  const voteHistoryEntry = { round: room.round, votes: { ...room.votes }, exiled };
  room.voteHistory.push(voteHistoryEntry);

  if (exiled) {
    const player = room.players.find((p) => p.id === exiled);
    if (player) {
      player.alive = false;
      room.recap.push({
        round: room.round,
        phase: 'vote',
        action: 'exiled',
        playerId: player.id,
        playerName: player.name,
        role: player.role,
      });

      io.to(code).emit('player-exiled', {
        playerId: player.id,
        playerName: player.name,
        role: player.role,
        voteCount: maxVotes,
      });
    }
  } else {
    io.to(code).emit('vote-tied', { message: 'โหวตเสมอ! ไม่มีใครถูกเนรณ' });
  }

  room.votes = {};
  io.to(code).emit('vote-resolved', { exiled, voteCounts });
  io.to(code).emit('room-update', getPublicRoom(room));
  const gmSocket = io.sockets.sockets.get(room.gmId);
  if (gmSocket) gmSocket.emit('gm-update', getGMRoom(room));
}
