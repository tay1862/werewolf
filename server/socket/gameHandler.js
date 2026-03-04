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

function findPlayerBySocket(room, socketId) {
  return room.players.find((p) => p.socketId === socketId);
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

function emitToPlayer(io, player, event, data) {
  if (player.socketId) {
    io.to(player.socketId).emit(event, data);
  }
}

function emitGMUpdate(io, room) {
  const gm = room.players.find((p) => p.isGM);
  if (gm && gm.socketId) {
    io.to(gm.socketId).emit('gm-update', getGMRoom(room));
  }
}

module.exports = function registerGameHandlers(io, db) {
  io.on('connection', (socket) => {

    // --- Auto-rejoin on reconnect ---
    socket.on('rejoin-room', ({ code, playerId }, callback) => {
      const room = rooms[code];
      if (!room) return callback?.({ success: false });
      const player = room.players.find((p) => p.id === playerId);
      if (!player) return callback?.({ success: false });

      // Update socket mapping
      player.socketId = socket.id;
      player.connected = true;
      socket.join(code);
      socket.data.roomCode = code;
      socket.data.playerId = playerId;

      // If this is the GM, update gmSocketId
      if (player.isGM) {
        room.gmSocketId = socket.id;
      }

      callback?.({ success: true, isGM: player.isGM });
      io.to(code).emit('room-update', getPublicRoom(room));

      // If game already started and player has a role, re-send it
      if (room.gameStarted && player.role && !player.isGM) {
        socket.emit('your-role', { role: player.role });
      }
      // Re-send current phase info
      if (room.gameStarted) {
        socket.emit('phase-change', { phase: room.phase, message: '', duration: room.phaseTimeLeft || 0 });
      }
    });

    socket.on('create-room', ({ playerName }, callback) => {
      let code;
      do { code = generateRoomCode(); } while (rooms[code]);

      const playerId = uuidv4();
      const player = { id: playerId, socketId: socket.id, name: playerName, isGM: true, alive: true, connected: true, role: null, team: null };
      rooms[code] = {
        code,
        gmSocketId: socket.id,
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
      socket.data.playerId = playerId;

      callback({ success: true, code, isGM: true, playerId });
      io.to(code).emit('room-update', getPublicRoom(rooms[code]));
    });

    socket.on('join-room', ({ code, playerName }, callback) => {
      const roomCode = code.toUpperCase();
      const room = rooms[roomCode];
      if (!room) return callback({ success: false, error: 'ບໍ່ພົບຫ້ອງນີ້' });
      if (room.gameStarted) {
        // Allow reconnect by name if game started
        const existing = room.players.find((p) => p.name === playerName && !p.isGM);
        if (existing) {
          existing.socketId = socket.id;
          existing.connected = true;
          socket.join(roomCode);
          socket.data.roomCode = roomCode;
          socket.data.playerId = existing.id;
          io.to(roomCode).emit('room-update', getPublicRoom(room));
          callback({ success: true, code: roomCode, isGM: false, playerId: existing.id });
          // Re-send role
          if (existing.role) {
            socket.emit('your-role', { role: existing.role });
          }
          return;
        }
        return callback({ success: false, error: 'ເກມເລີ່ມໄປແລ້ວ' });
      }

      // Check if same name already exists (reconnect in lobby)
      const existing = room.players.find((p) => p.name === playerName);
      if (existing) {
        existing.socketId = socket.id;
        existing.connected = true;
        socket.join(roomCode);
        socket.data.roomCode = roomCode;
        socket.data.playerId = existing.id;
        io.to(roomCode).emit('room-update', getPublicRoom(room));
        return callback({ success: true, code: roomCode, isGM: existing.isGM, playerId: existing.id });
      }

      const playerId = uuidv4();
      const player = { id: playerId, socketId: socket.id, name: playerName, isGM: false, alive: true, connected: true, role: null, team: null };
      room.players.push(player);
      socket.join(roomCode);
      socket.data.roomCode = roomCode;
      socket.data.playerId = playerId;

      callback({ success: true, code: roomCode, isGM: false, playerId });
      io.to(roomCode).emit('room-update', getPublicRoom(room));
    });

    // --- Get my role (client requests after navigating to Game page) ---
    socket.on('get-my-role', ({ code }, callback) => {
      const room = rooms[code];
      if (!room) return callback?.({ success: false });
      const player = findPlayerBySocket(room, socket.id);
      if (!player) {
        // Try matching by playerId from socket.data
        const p2 = room.players.find((p) => p.id === socket.data.playerId);
        if (p2 && p2.role) return callback?.({ success: true, role: p2.role });
        return callback?.({ success: false });
      }
      if (player.isGM || !player.role) return callback?.({ success: false });
      callback?.({ success: true, role: player.role });
    });

    socket.on('start-game', ({ code, roleConfig }, callback) => {
      const room = rooms[code];
      if (!room) return callback?.({ success: false, error: 'ບໍ່ພົບຫ້ອງ' });
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return callback?.({ success: false, error: 'ເຉພາະ GM ເທົ່ານັ້ນ' });

      const playerCount = room.players.filter((p) => !p.isGM).length;
      const totalRoles = roleConfig.reduce((sum, r) => sum + r.count, 0);
      if (totalRoles !== playerCount) {
        return callback?.({ success: false, error: `ຈຳນວນ Role (${totalRoles}) ບໍ່ຕົງກັບຜູ້ຫຼິ້ນ (${playerCount})` });
      }

      const allRoles = [];
      for (const rc of roleConfig) {
        const roleData = db.prepare('SELECT * FROM roles WHERE name = ? AND is_active = 1').get(rc.name);
        if (!roleData) return callback?.({ success: false, error: `Role ${rc.name} ບໍ່ພົບ` });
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

      // Emit phase-change FIRST so clients navigate, then they request role via get-my-role
      callback?.({ success: true });
      io.to(code).emit('room-update', getPublicRoom(room));
      io.to(code).emit('phase-change', { phase: 'reveal', message: 'ແຈກໄພ່ແລ້ວ! ແຕ່ລະຄົນເບິ່ງ Role ຂອງຕົນເອງໄດ້ເລີຍ' });

      // Also emit your-role to currently connected players (in case they don't navigate)
      room.players.forEach((p) => {
        if (!p.isGM && p.role && p.socketId) {
          io.to(p.socketId).emit('your-role', { role: p.role });
        }
      });

      emitGMUpdate(io, room);
    });

    socket.on('set-phase', ({ code, phase, duration }, callback) => {
      const room = rooms[code];
      if (!room) return;
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return;

      if (room.phaseTimerInterval) {
        clearInterval(room.phaseTimerInterval);
        room.phaseTimerInterval = null;
      }

      room.phase = phase;
      if (phase === 'night') room.round += 1;

      const phaseMessages = {
        day: `ກາງວັນ - ຮົບທີ ${room.round}: ຖົກເຖີຍງແລະໂຫວດໄລ່ອອກ`,
        night: `ກາງຄືນ - ຮົບທີ ${room.round}: ປິດຕາ ໝາປ່າລົງມື...`,
        reveal: 'ເປີດເຜີຍ Role!',
        vote: 'ເວລາໂຫວດ! ເລືອກຄົນທີ່ຈະໄລ່ອອກຈາກໝູ່ບ້ານ',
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
      emitGMUpdate(io, room);
      callback?.({ success: true });
    });

    socket.on('kill-player', ({ code, playerId }, callback) => {
      const room = rooms[code];
      if (!room) return;
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return;

      const player = room.players.find((p) => p.id === playerId);
      if (!player) return callback?.({ success: false, error: 'ບໍ່ພົບຜູ້ຫຼິ້ນ' });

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
      emitGMUpdate(io, room);
      callback?.({ success: true });
    });

    socket.on('revive-player', ({ code, playerId }, callback) => {
      const room = rooms[code];
      if (!room) return;
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return;
      const player = room.players.find((p) => p.id === playerId);
      if (!player) return callback?.({ success: false });
      player.alive = true;
      io.to(code).emit('room-update', getPublicRoom(room));
      emitGMUpdate(io, room);
      callback?.({ success: true });
    });

    socket.on('broadcast', ({ code, message }, callback) => {
      const room = rooms[code];
      if (!room) return;
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return;
      io.to(code).emit('gm-broadcast', { message, timestamp: Date.now() });
      callback?.({ success: true });
    });

    socket.on('cast-vote', ({ code, targetId }, callback) => {
      const room = rooms[code];
      if (!room) return;

      const voter = findPlayerBySocket(room, socket.id);
      if (!voter || !voter.alive) return callback?.({ success: false, error: 'ບໍ່ສາມາດໂຫວດໄດ້' });

      room.votes[voter.id] = targetId;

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
      if (!room) return;
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return;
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

      const sender = findPlayerBySocket(room, socket.id);
      if (!sender) return;

      const isWolfChannel = channel === 'wolf';
      if (isWolfChannel) {
        const isWolf = sender.team === 'werewolf' || sender.isGM;
        if (!isWolf) return callback?.({ success: false, error: 'ເຉພາະ Werewolf ເທົ່ານັ້ນ' });
      }

      const msg = {
        id: uuidv4(),
        senderId: sender.id,
        senderName: sender.name,
        message,
        channel: isWolfChannel ? 'wolf' : 'public',
        timestamp: Date.now(),
      };

      if (isWolfChannel) {
        room.wolfChat.push(msg);
        const wolfPlayers = room.players.filter((p) => p.team === 'werewolf');
        wolfPlayers.forEach((p) => emitToPlayer(io, p, 'chat-message', msg));
        const gm = room.players.find((p) => p.isGM);
        if (gm) emitToPlayer(io, gm, 'chat-message', msg);
      } else {
        room.chat.push(msg);
        io.to(code).emit('chat-message', msg);
      }

      callback?.({ success: true });
    });

    socket.on('end-game', ({ code, winner }, callback) => {
      const room = rooms[code];
      if (!room) return;
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return;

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
      const gmPlayer = findPlayerBySocket(room, socket.id);
      if (!gmPlayer || !gmPlayer.isGM) return callback?.({ success: false });
      callback?.({ success: true, data: getGMRoom(room) });
    });

    socket.on('get-room', ({ code }, callback) => {
      const room = rooms[code];
      if (!room) return callback?.({ success: false, error: 'ບໍ່ພົບຫ້ອງ' });

      // Make sure this socket is tracked in the room
      const player = findPlayerBySocket(room, socket.id);
      if (!player && socket.data.playerId) {
        const p2 = room.players.find((p) => p.id === socket.data.playerId);
        if (p2) {
          p2.socketId = socket.id;
          p2.connected = true;
          socket.join(code);
        }
      }

      callback?.({ success: true, data: getPublicRoom(room) });
    });

    socket.on('disconnect', () => {
      const code = socket.data.roomCode;
      if (!code || !rooms[code]) return;
      const room = rooms[code];
      const player = findPlayerBySocket(room, socket.id);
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
    io.to(code).emit('vote-tied', { message: 'ໂຫວດສະເໝີ! ບໍ່ມີໃຜຖືກໄລ່ອອກ' });
  }

  room.votes = {};
  io.to(code).emit('vote-resolved', { exiled, voteCounts });
  io.to(code).emit('room-update', getPublicRoom(room));
  const gm = room.players.find((p) => p.isGM);
  if (gm && gm.socketId) {
    io.to(gm.socketId).emit('gm-update', getGMRoom(room));
  }
}
