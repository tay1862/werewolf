import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useSocket } from '../hooks/useSocket';
import { sounds } from '../lib/sounds';

const TEAM_COLOR = { village: 'text-blue-400', werewolf: 'text-red-400', neutral: 'text-purple-400' };
const TEAM_LABEL = { village: '🏘️ Village', werewolf: '🐺 Werewolf', neutral: '😈 Neutral' };

export default function Lobby() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { connected, emit, on, off } = useSocket();

  const isGM = localStorage.getItem('isGM') === 'true';
  const playerName = localStorage.getItem('playerName') || '?';

  const [room, setRoom] = useState(null);
  const [roles, setRoles] = useState([]);
  const [roleConfig, setRoleConfig] = useState({});
  const [starting, setStarting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/roles').then((r) => r.json()).then((data) => setRoles(data));
  }, []);

  useEffect(() => {
    if (!connected) return;
    emit('get-room', { code }, (res) => {
      if (res.success) setRoom(res.data);
      else { toast.error('ບໍ່ພົບຫ້ອງ'); navigate('/'); }
    });
  }, [connected, code]);

  useEffect(() => {
    const unsub1 = on('room-update', (data) => setRoom(data));
    const unsub2 = on('phase-change', (data) => {
      if (data.phase === 'reveal') {
        sounds.dramatic();
        navigate(`/game/${code}`);
      }
    });
    return () => { unsub1(); unsub2(); };
  }, [on, code, navigate]);

  const totalRoles = Object.values(roleConfig).reduce((s, v) => s + v, 0);
  const playerCount = room ? room.players.filter((p) => !p.isGM).length : 0;

  const handleStart = () => {
    if (totalRoles !== playerCount) {
      return toast.error(`ຈຳນວນ Role (${totalRoles}) ≠ ຜູ້ຫຼິ້ນ (${playerCount})`);
    }
    if (playerCount < 3) return toast.error('ຕ້ອງມີຜູ້ຫຼິ້ນອຍ່າງນ້ອຍ 3 ຄົນ');

    const config = Object.entries(roleConfig)
      .filter(([, count]) => count > 0)
      .map(([name, count]) => ({ name, count }));

    setStarting(true);
    sounds.click();
    emit('start-game', { code, roleConfig: config }, (res) => {
      setStarting(false);
      if (!res.success) { sounds.error(); toast.error(res.error); }
    });
  };

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    sounds.click();
    setTimeout(() => setCopied(false), 2000);
  };

  const groupedRoles = roles.reduce((acc, r) => {
    if (!acc[r.team]) acc[r.team] = [];
    acc[r.team].push(r);
    return acc;
  }, {});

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

  return (
    <div className="min-h-screen bg-gradient-to-b from-midnight via-[#0d1530] to-midnight p-4 pb-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-6">
          <h1 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-moon to-yellow-300">
            ເກມຟານບ້ານ
          </h1>
          <p className="text-white/40 text-sm mt-1">ຫ້ອງລໍຖ້າ</p>
        </motion.div>

        {/* Room Code */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card p-6 text-center mb-4"
        >
          <p className="text-white/50 text-sm uppercase tracking-widest mb-3">Room Code</p>
          <button onClick={copyCode} className="group relative">
            <div className="text-5xl font-black tracking-[0.3em] text-moon font-mono animate-pulse-glow">
              {code}
            </div>
            <p className="text-white/30 text-xs mt-2 group-hover:text-white/60 transition-colors">
              {copied ? '✅ copied!' : '📋 ແຕະເພື່ອ copy'}
            </p>
          </button>
          <p className="text-white/40 text-xs mt-3">ແຊຮ່ Code ນີ້ໃຫ້ໝູ່ເປີດເວັບແລ້ວກົດ "ເຂົ້າຫ້ອງ"</p>
        </motion.div>

        {/* Players */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.2 } }} className="glass-card p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-white/80">👥 ຜູ້ຫຼິ້ນ ({playerCount} ຄົນ)</h2>
            {isGM && <span className="text-xs text-moon bg-moon/10 px-2 py-1 rounded-lg">ເຈົ້າເປັນ GM 👑</span>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {room.players.map((p, i) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0, transition: { delay: i * 0.05 } }}
                className={`flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2 ${!p.connected ? 'opacity-40' : ''}`}
              >
                <div className={`w-2 h-2 rounded-full ${p.connected ? 'bg-green-400' : 'bg-red-500'}`} />
                <span className="text-sm font-medium truncate">{p.name}</span>
                {p.isGM && <span className="text-xs text-moon ml-auto">GM</span>}
              </motion.div>
            ))}
            {playerCount === 0 && (
              <p className="col-span-2 text-white/30 text-sm text-center py-4">ລໍຜູ້ຫຼິ້ນເຂົ້າຮ່ວມ...</p>
            )}
          </div>
        </motion.div>

        {/* Role Config - GM only */}
        {isGM && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.3 } }} className="glass-card p-4 mb-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-white/80">� ຕັ້ງຄ່າ Role</h2>
              <div className={`text-sm font-bold px-3 py-1 rounded-lg ${totalRoles === playerCount ? 'text-green-400 bg-green-400/10' : 'text-red-400 bg-red-400/10'}`}>
                {totalRoles} / {playerCount} ຄົນ
              </div>
            </div>

            {['werewolf', 'village', 'neutral'].map((team) => (
              <div key={team} className="mb-4">
                <p className={`text-xs font-bold uppercase tracking-wider mb-2 ${TEAM_COLOR[team]}`}>
                  {TEAM_LABEL[team]}
                </p>
                <div className="space-y-2">
                  {(groupedRoles[team] || []).map((role) => (
                    <div key={role.name} className="flex items-center gap-3 bg-white/5 rounded-xl p-2">
                      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-white/10">
                        <img
                          src={`/cards/${role.image_filename}`}
                          onError={(e) => { e.target.src = '/cards/villager.png'; }}
                          alt={role.display_name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm">{role.display_name}</p>
                        <p className="text-white/40 text-xs truncate">{role.ability}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => { setRoleConfig((c) => ({ ...c, [role.name]: Math.max(0, (c[role.name] || 0) - 1) })); sounds.click(); }}
                          className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center text-lg font-bold transition-colors active:scale-90"
                        >
                          −
                        </button>
                        <span className={`w-6 text-center font-black text-lg ${(roleConfig[role.name] || 0) > 0 ? 'text-moon' : 'text-white/30'}`}>
                          {roleConfig[role.name] || 0}
                        </span>
                        <button
                          onClick={() => { setRoleConfig((c) => ({ ...c, [role.name]: (c[role.name] || 0) + 1 })); sounds.click(); }}
                          className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center text-lg font-bold transition-colors active:scale-90"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleStart}
              disabled={starting || totalRoles !== playerCount || playerCount < 3}
              className="w-full btn-primary text-lg py-4 mt-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {starting ? (
                <span className="inline-block w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : '🎮 ເລີ່ມເກມ!'}
            </motion.button>

            {totalRoles !== playerCount && playerCount > 0 && (
              <p className="text-center text-red-400 text-xs mt-2">
                ຈຳນວນ Role ຕ້ອງເທົ່າກັບຈຳນວນຜູ້ຫຼິ້ນ ({playerCount} ຄົນ)
              </p>
            )}
          </motion.div>
        )}

        {!isGM && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6 text-center">
            <div className="text-4xl animate-bounce mb-3">⏳</div>
            <p className="text-white/60">ລໍ GM ເລີ່ມເກມ...</p>
            <p className="text-white/30 text-sm mt-2">GM ກຳລັງຕັ້ງຄ່າ Role ຢູ່</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
