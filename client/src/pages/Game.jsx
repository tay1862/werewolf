import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useSocket } from '../hooks/useSocket';
import { sounds, startAmbient, stopAmbient } from '../lib/sounds';
import RoleCard from '../components/RoleCard';
import ChatBox from '../components/ChatBox';
import VotingPanel from '../components/VotingPanel';
import PhaseTimer from '../components/PhaseTimer';
import GameRecap from '../components/GameRecap';

export default function Game() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { connected, emit, on } = useSocket();

  const myId = localStorage.getItem('playerId');
  const isGM = localStorage.getItem('isGM') === 'true';
  const playerName = localStorage.getItem('playerName') || '?';

  const [room, setRoom] = useState(null);
  const [myRole, setMyRole] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [messages, setMessages] = useState([]);
  const [phase, setPhase] = useState('reveal');
  const [phaseMsg, setPhaseMsg] = useState('');
  const [timeLeft, setTimeLeft] = useState(0);
  const [phaseDuration, setPhaseDuration] = useState(0);
  const [activeTab, setActiveTab] = useState('game');
  const [broadcast, setBroadcast] = useState(null);
  const [recap, setRecap] = useState(null);
  const [exiledInfo, setExiledInfo] = useState(null);
  const [killedInfo, setKilledInfo] = useState(null);
  const broadcastTimer = useRef(null);

  const me = room?.players?.find((p) => p.id === myId);
  const isWolf = myRole?.team === 'werewolf';
  const isAlive = me?.alive ?? true;

  useEffect(() => {
    if (!connected) return;
    emit('get-room', { code }, (res) => {
      if (!res.success) { toast.error('ບໍ່ພົບຫ້ອງ'); navigate('/'); }
      else setRoom(res.data);
    });
    // Request role after mount (handles the case where your-role was emitted before we navigated here)
    emit('get-my-role', { code }, (res) => {
      if (res?.success && res.role) {
        setMyRole(res.role);
      }
    });
  }, [connected]);

  useEffect(() => {
    const unsubs = [
      on('room-update', (data) => setRoom(data)),

      on('your-role', ({ role }) => {
        setMyRole(role);
        sounds.dramatic();
      }),

      on('phase-change', ({ phase: p, message, duration }) => {
        setPhase(p);
        setPhaseMsg(message);
        setPhaseDuration(duration || 0);
        setTimeLeft(duration || 0);
        if (p === 'night') { sounds.nightStart(); startAmbient('night'); }
        else if (p === 'day') { sounds.dayStart(); startAmbient('day'); }
        else if (p === 'vote') { sounds.alert(); stopAmbient(); }
        else { stopAmbient(); }
        toast(message, { icon: p === 'night' ? '🌙' : p === 'day' ? '☀️' : '🗳️', duration: 3000 });
      }),

      on('timer-tick', ({ timeLeft: t }) => setTimeLeft(t)),

      on('chat-message', (msg) => {
        setMessages((prev) => [...prev, msg]);
        if (msg.senderName !== playerName) sounds.click();
      }),

      on('gm-broadcast', ({ message }) => {
        setBroadcast(message);
        sounds.alert();
        if (broadcastTimer.current) clearTimeout(broadcastTimer.current);
        broadcastTimer.current = setTimeout(() => setBroadcast(null), 6000);
      }),

      on('player-killed', ({ playerName: name, role }) => {
        setKilledInfo({ name, role });
        sounds.death();
        setTimeout(() => setKilledInfo(null), 5000);
      }),

      on('player-exiled', ({ playerName: name, role, voteCount }) => {
        setExiledInfo({ name, role, voteCount });
        sounds.dramatic();
        setTimeout(() => setExiledInfo(null), 5000);
      }),

      on('vote-tied', ({ message }) => {
        toast(message, { icon: '⚖️' });
      }),

      on('game-ended', (data) => {
        stopAmbient();
        setRecap(data);
      }),
    ];

    return () => { unsubs.forEach((u) => u()); stopAmbient(); };
  }, [on, playerName]);

  const handleSendChat = (message, channel) => {
    emit('send-chat', { code, message, channel }, (res) => {
      if (!res?.success) toast.error(res?.error || 'ສ່ງບໍ່ໄດ້');
    });
  };

  const handleVote = (targetId) => {
    emit('cast-vote', { code, targetId });
  };

  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl animate-bounce mb-4">🐺</div>
          <p className="text-white/60">ກຳລັງໂຫລດ...</p>
        </div>
      </div>
    );
  }

  const phaseBg = phase === 'night'
    ? 'from-indigo-950 via-midnight to-midnight'
    : phase === 'vote'
    ? 'from-red-950 via-midnight to-midnight'
    : 'from-amber-950 via-midnight to-midnight';

  return (
    <div className={`min-h-screen bg-gradient-to-b ${phaseBg} transition-all duration-1000 pb-8`}>
      {/* GM Broadcast */}
      <AnimatePresence>
        {broadcast && (
          <motion.div
            initial={{ y: -80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -80, opacity: 0 }}
            className="fixed top-0 left-0 right-0 z-50 bg-moon text-black px-4 py-3 text-center font-bold shadow-lg"
          >
            📢 {broadcast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Killed / Exiled notification */}
      <AnimatePresence>
        {killedInfo && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none"
          >
            <div className="bg-black/90 border-2 border-red-500 rounded-2xl p-8 text-center max-w-sm mx-4">
              <div className="text-6xl mb-3">💀</div>
              <p className="text-2xl font-black text-white mb-1">{killedInfo.name}</p>
              <p className="text-red-400">ຖືກຂ້າຕອນກາງຄືນ!</p>
              {killedInfo.role && <p className="text-white/50 text-sm mt-2">Role: {killedInfo.role.display_name}</p>}
            </div>
          </motion.div>
        )}
        {exiledInfo && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none"
          >
            <div className="bg-black/90 border-2 border-amber-500 rounded-2xl p-8 text-center max-w-sm mx-4">
              <div className="text-6xl mb-3">⚖️</div>
              <p className="text-2xl font-black text-white mb-1">{exiledInfo.name}</p>
              <p className="text-amber-400">ຖືກໂຫວດໄລ່ອອກໄປ! ({exiledInfo.voteCount} ສຽງ)</p>
              {exiledInfo.role && <p className="text-white/50 text-sm mt-2">Role: {exiledInfo.role.display_name}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-lg mx-auto px-4 pt-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="font-black text-lg text-moon">ເກມຟານບ້ານ</h1>
            <p className="text-white/40 text-xs">#{code} · {playerName}</p>
          </div>
          <div className="flex items-center gap-2">
            {isGM && (
              <button
                onClick={() => navigate(`/game/${code}/gm`)}
                className="text-xs bg-moon/20 text-moon px-3 py-1.5 rounded-lg font-semibold hover:bg-moon/30 transition-colors"
              >
                👑 GM
              </button>
            )}
            <div className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg ${
              phase === 'night' ? 'bg-indigo-900/50 text-indigo-300' :
              phase === 'vote' ? 'bg-red-900/50 text-red-300' :
              'bg-amber-900/50 text-amber-300'
            }`}>
              {phase === 'night' ? '🌙' : phase === 'vote' ? '🗳️' : '☀️'} <span className="font-semibold ml-1">{phase === 'night' ? 'ກາງຄືນ' : phase === 'vote' ? 'ໂຫວດ' : phase === 'day' ? 'ກາງວັນ' : 'Reveal'}</span>
            </div>
          </div>
        </div>

        {/* Timer */}
        {timeLeft > 0 && (
          <div className="mb-4">
            <PhaseTimer phase={phase} timeLeft={timeLeft} duration={phaseDuration} />
          </div>
        )}

        {/* Phase message */}
        {phaseMsg && (
          <motion.div
            key={phaseMsg}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center text-white/60 text-sm mb-4 bg-white/5 rounded-xl px-4 py-2"
          >
            {phaseMsg}
          </motion.div>
        )}

        {/* Dead banner */}
        {!isAlive && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-red-900/40 border border-red-500/40 rounded-2xl px-4 py-3 mb-4 text-center"
          >
            <p className="text-red-300 font-bold">💀 ເຈົ້າຕາຍແລ້ວ</p>
            <p className="text-red-400/60 text-xs mt-1">ຍັງດູເກມຕໍ່ໄດ້ ແຕ່ໂຫວດບໍ່ໄດ້</p>
          </motion.div>
        )}

        {/* Tab nav */}
        <div className="flex bg-white/5 rounded-xl p-1 mb-4">
          {[
            { id: 'game', label: '� Role' },
            { id: 'players', label: '👥 ຜູ້ຫຼິ້ນ' },
            { id: 'vote', label: '🗳️ ໂຫວດ' },
            { id: 'chat', label: '💬 ສົນທະນາ' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => { setActiveTab(t.id); sounds.click(); }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                activeTab === t.id ? 'bg-moon text-black' : 'text-white/50 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <AnimatePresence mode="wait">
          {activeTab === 'game' && (
            <motion.div key="game" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {myRole ? (
                <RoleCard role={myRole} revealed={revealed} onReveal={() => setRevealed(true)} />
              ) : (
                <div className="glass-card p-10 text-center">
                  <div className="text-5xl animate-spin mb-4">�</div>
                  <p className="text-white/50">ລໍຮັບ Role Card...</p>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'players' && (
            <motion.div key="players" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="glass-card p-4">
                <h3 className="font-bold text-white/70 mb-3 text-sm uppercase tracking-wider">ຜູ້ຫຼິ້ນ</h3>
                <div className="space-y-2">
                  {room.players.filter((p) => !p.isGM).map((p) => (
                    <div key={p.id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 border ${
                      p.alive ? 'bg-white/5 border-white/10' : 'bg-red-900/20 border-red-500/20 opacity-60'
                    }`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                        p.alive ? 'bg-white/10' : 'bg-red-900/40'
                      }`}>
                        {p.alive ? p.name[0]?.toUpperCase() : '💀'}
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-sm">{p.name}</p>
                        <p className="text-xs text-white/30">{p.alive ? 'ມີຊີວິດ' : 'ຕາຍແລ້ວ'}</p>
                      </div>
                      {p.id === myId && <span className="text-xs text-moon bg-moon/10 px-2 py-0.5 rounded-full">ເຈົ້າ</span>}
                      {!p.connected && <span className="text-xs text-red-400">offline</span>}
                    </div>
                  ))}
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 flex justify-between text-xs text-white/40">
                  <span>💚 {room.players.filter((p) => !p.isGM && p.alive).length} ມີຊີວິດ</span>
                  <span>💀 {room.players.filter((p) => !p.isGM && !p.alive).length} ຕາຍແລ້ວ</span>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'vote' && (
            <motion.div key="vote" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <VotingPanel
                players={room.players}
                votes={room.votes}
                myId={myId}
                onVote={handleVote}
                disabled={!isAlive || phase !== 'vote'}
              />
              {phase !== 'vote' && (
                <p className="text-center text-white/30 text-xs mt-3">
                  ໂຫວດໄດ້ເທົ່ານັ້ນ ໃນຊ່ວງ Vote Phase
                </p>
              )}
            </motion.div>
          )}

          {activeTab === 'chat' && (
            <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <ChatBox
                messages={messages}
                onSend={handleSendChat}
                canWolf={isWolf || isGM}
                playerName={playerName}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Game Recap overlay */}
      {recap && (
        <GameRecap
          winner={recap.winner}
          players={recap.players}
          recap={recap.recap}
          onClose={() => navigate('/')}
        />
      )}
    </div>
  );
}
