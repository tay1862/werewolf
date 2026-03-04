import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useSocket } from '../hooks/useSocket';
import { sounds } from '../lib/sounds';

const PARTICLES = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  size: Math.random() * 4 + 2,
  left: Math.random() * 100,
  duration: Math.random() * 15 + 10,
  delay: Math.random() * 10,
  opacity: Math.random() * 0.4 + 0.1,
}));

export default function Home() {
  const navigate = useNavigate();
  const { connected, emit } = useSocket();
  const [tab, setTab] = useState('join');
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('playerName');
    if (saved) setPlayerName(saved);
  }, []);

  const saveAndGo = (name) => {
    localStorage.setItem('playerName', name);
  };

  const handleCreate = () => {
    if (!playerName.trim()) return toast.error('ໃສ່ຊື່ກ່ອນເດີ!');
    if (!connected) return toast.error('ກຳລັງເຊື່ອມຕໍ່...');
    setLoading(true);
    saveAndGo(playerName.trim());
    sounds.click();
    emit('create-room', { playerName: playerName.trim() }, (res) => {
      setLoading(false);
      if (res.success) {
        localStorage.setItem('playerId', res.playerId);
        localStorage.setItem('isGM', 'true');
        localStorage.setItem('roomCode', res.code);
        sounds.success();
        navigate(`/lobby/${res.code}`);
      } else {
        toast.error(res.error || 'ບໍ່ສາມາດສ້າງຫ້ອງໄດ້');
      }
    });
  };

  const handleJoin = () => {
    if (!playerName.trim()) return toast.error('ໃສ່ຊື່ກ່ອນເດີ!');
    if (!roomCode.trim()) return toast.error('ໃສ່ Room Code ກ່ອນເດີ!');
    if (!connected) return toast.error('ກຳລັງເຊື່ອມຕໍ່...');
    setLoading(true);
    saveAndGo(playerName.trim());
    sounds.click();
    emit('join-room', { code: roomCode.toUpperCase().trim(), playerName: playerName.trim() }, (res) => {
      setLoading(false);
      if (res.success) {
        localStorage.setItem('playerId', res.playerId);
        localStorage.setItem('isGM', res.isGM ? 'true' : 'false');
        localStorage.setItem('roomCode', res.code);
        sounds.success();
        navigate(`/lobby/${res.code}`);
      } else {
        sounds.error();
        toast.error(res.error || 'ບໍ່ສາມາດເຂົ້າຫ້ອງໄດ້');
      }
    });
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-4">
      {/* Animated background */}
      <div className="absolute inset-0 bg-gradient-to-b from-midnight via-[#0d1530] to-midnight" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(139,0,0,0.15)_0%,_transparent_70%)]" />

      {/* Stars / particles */}
      {PARTICLES.map((p) => (
        <div
          key={p.id}
          className="particle bg-moon/60"
          style={{
            width: p.size,
            height: p.size,
            left: `${p.left}%`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            opacity: p.opacity,
          }}
        />
      ))}

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="relative z-10 w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-10">
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
            className="text-7xl mb-4"
          >
            🐺
          </motion.div>
          <h1 className="text-4xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-moon via-yellow-300 to-moon mb-2">
            ເກມຟານບ້ານ
          </h1>
          <p className="text-white/50 text-sm font-medium tracking-widest uppercase">
            Werewolf Party Game
          </p>
          <div className="flex items-center justify-center gap-2 mt-3">
            <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-red-500'} animate-pulse`} />
            <span className="text-xs text-white/40">{connected ? 'ເຊື່ອມຕໍ່ແລ້ວ' : 'ກຳລັງເຊື່ອມຕໍ່...'}</span>
          </div>
        </div>

        {/* Card */}
        <div className="glass-card p-6 shadow-2xl shadow-black/50">
          {/* Tab switcher */}
          <div className="flex bg-white/5 rounded-xl p-1 mb-6">
            {[
              { id: 'join', label: '🚪 ເຂົ້າຫ້ອງ' },
              { id: 'create', label: '🏠 ສ້າງຫ້ອງ (GM)' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); sounds.click(); }}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                  tab === t.id
                    ? 'bg-moon text-black shadow-lg shadow-moon/30'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-2 block">
                ຊື່ຜູ້ຫຼິ້ນ
              </label>
              <input
                className="input-field text-lg"
                placeholder="ໃສ່ຊື່ຂອງເຈົ້າ..."
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (tab === 'join' ? handleJoin() : handleCreate())}
                maxLength={20}
              />
            </div>

            <AnimatePresence mode="wait">
              {tab === 'join' && (
                <motion.div
                  key="join"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <label className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-2 block">
                    Room Code
                  </label>
                  <input
                    className="input-field text-2xl text-center font-black tracking-[0.3em] uppercase"
                    placeholder="XXXXXX"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
                    maxLength={6}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={tab === 'join' ? handleJoin : handleCreate}
              disabled={loading || !connected}
              className="w-full btn-primary text-lg py-4 mt-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="inline-block w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : tab === 'join' ? (
                '🚀 ເຂົ້າຮ່ວມເກມ'
              ) : (
                '👑 ສ້າງຫ້ອງເກມ'
              )}
            </motion.button>
          </div>
        </div>

        <p className="text-center text-white/20 text-xs mt-6">
          ຫຼິ້ນກັບໝູ່ • in-person • ມີໜ້າຈໍ GM
        </p>
      </motion.div>
    </div>
  );
}
