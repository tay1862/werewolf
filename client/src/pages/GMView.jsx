import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useSocket } from '../hooks/useSocket';
import { sounds, startAmbient, stopAmbient } from '../lib/sounds';
import PhaseTimer from '../components/PhaseTimer';
import GameRecap from '../components/GameRecap';

const TEAM_COLOR = { village: 'text-blue-400', werewolf: 'text-red-400', neutral: 'text-purple-400' };
const TEAM_LABEL = { village: '🏘️ Village', werewolf: '🐺 Werewolf', neutral: '😈 Neutral' };

export default function GMView() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { connected, emit, on } = useSocket();

  const [room, setRoom] = useState(null);
  const [phase, setPhase] = useState('lobby');
  const [timeLeft, setTimeLeft] = useState(0);
  const [phaseDuration, setPhaseDuration] = useState(0);
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [recap, setRecap] = useState(null);
  const [activeTab, setActiveTab] = useState('players');
  const [customDuration, setCustomDuration] = useState(60);
  const [winnerPick, setWinnerPick] = useState('');

  useEffect(() => {
    if (!connected) return;
    emit('get-gm-data', { code }, (res) => {
      if (!res.success) { toast.error('ຕ້ອງເປັນ GM'); navigate(`/game/${code}`); }
      else { setRoom(res.data); setPhase(res.data.phase); }
    });
  }, [connected]);

  useEffect(() => {
    const unsubs = [
      on('gm-update', (data) => { setRoom(data); setPhase(data.phase); }),
      on('room-update', (data) => setRoom((prev) => prev ? { ...prev, ...data, players: data.players } : data)),
      on('timer-tick', ({ timeLeft: t }) => setTimeLeft(t)),
      on('phase-change', ({ phase: p, duration }) => {
        setPhase(p);
        setPhaseDuration(duration || 0);
        setTimeLeft(duration || 0);
        if (p === 'night') { sounds.nightStart(); startAmbient('night'); }
        else if (p === 'day') { sounds.dayStart(); startAmbient('day'); }
        else { stopAmbient(); }
      }),
      on('game-ended', (data) => { stopAmbient(); setRecap(data); }),
    ];
    return () => { unsubs.forEach((u) => u()); stopAmbient(); };
  }, [on]);

  const setPhaseCmd = (p) => {
    emit('set-phase', { code, phase: p, duration: customDuration }, (res) => {
      if (!res?.success) toast.error('ບໍ່ສາມາດເປີ່ຍນ Phase ໄດ້');
      else sounds.click();
    });
  };

  const killPlayer = (playerId) => {
    emit('kill-player', { code, playerId }, (res) => {
      if (!res?.success) toast.error(res?.error || 'ບໍ່ສາມາດທຳໄດ້');
      else { sounds.death(); toast.success('ມາກ່າດໃຫ້ຕາຍແລ້ວ'); }
    });
  };

  const revivePlayer = (playerId) => {
    emit('revive-player', { code, playerId }, (res) => {
      if (!res?.success) toast.error('ບໍ່ສາມາດທຳໄດ້');
      else { sounds.success(); toast.success('ຟື້ນຄືນຊີວິດແລ້ວ'); }
    });
  };

  const endVote = () => {
    emit('end-vote', { code }, (res) => {
      if (!res?.success) toast.error('ບໍ່ສາມາດທຳໄດ້');
      else sounds.dramatic();
    });
  };

  const sendBroadcast = () => {
    if (!broadcastMsg.trim()) return;
    emit('broadcast', { code, message: broadcastMsg }, (res) => {
      if (res?.success) { toast.success('ສ່ງ Broadcast ແລ້ວ'); setBroadcastMsg(''); sounds.alert(); }
    });
  };

  const endGame = () => {
    if (!winnerPick) return toast.error('ເລືອກຝ່າຍທີ່ຊະນະກ່ອນ');
    emit('end-game', { code, winner: winnerPick }, (res) => {
      if (!res?.success) toast.error('ບໍ່ສາມາດຈົບເກມໄດ້');
      else sounds.win();
    });
  };

  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl animate-bounce mb-4">👑</div>
          <p className="text-white/60">ໂຫລດ GM Dashboard...</p>
        </div>
      </div>
    );
  }

  const nonGM = room.players.filter((p) => !p.isGM);
  const alive = nonGM.filter((p) => p.alive);
  const dead = nonGM.filter((p) => !p.alive);
  const aliveWolves = alive.filter((p) => p.team === 'werewolf').length;
  const aliveVillage = alive.filter((p) => p.team !== 'werewolf').length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#1a0a2e] to-midnight pb-8">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-[#1a0a2e]/90 backdrop-blur-sm border-b border-white/10 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-black text-lg text-moon flex items-center gap-2">
              👑 GM Dashboard
            </h1>
            <p className="text-white/40 text-xs">#{code}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(`/game/${code}`)}
              className="text-xs btn-ghost py-1.5 px-3"
            >
              🎴 Player View
            </button>
            <div className={`text-xs px-2 py-1 rounded-lg font-semibold ${
              phase === 'night' ? 'bg-indigo-900/50 text-indigo-300' :
              phase === 'vote' ? 'bg-red-900/50 text-red-300' :
              'bg-amber-900/50 text-amber-300'
            }`}>
              {phase === 'night' ? '🌙' : phase === 'vote' ? '🗳️' : '☀️'} {phase === 'night' ? 'ກາງຄືນ' : phase === 'vote' ? 'ໂຫວດ' : phase === 'day' ? 'ກາງວັນ' : phase}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        {/* Timer */}
        {timeLeft > 0 && (
          <PhaseTimer phase={phase} timeLeft={timeLeft} duration={phaseDuration} />
        )}

        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-3">
          <div className="glass-card p-3 text-center">
            <p className="text-2xl font-black text-green-400">{alive.length}</p>
            <p className="text-xs text-white/40">ມີຊີວິດ</p>
          </div>
          <div className="glass-card p-3 text-center">
            <p className="text-2xl font-black text-blue-400">{aliveVillage}</p>
            <p className="text-xs text-white/40">🏘️ Village</p>
          </div>
          <div className="glass-card p-3 text-center">
            <p className="text-2xl font-black text-red-400">{aliveWolves}</p>
            <p className="text-xs text-white/40">🐺 Wolf</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex bg-white/5 rounded-xl p-1">
          {[
            { id: 'players', label: '👥 ຜູ້ຫຼິ້ນ' },
            { id: 'phase', label: '⏱️ Phase' },
            { id: 'broadcast', label: '📢 Broadcast' },
            { id: 'end', label: '🏁 ຈົບເກມ' },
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

        <AnimatePresence mode="wait">
          {/* Players tab */}
          {activeTab === 'players' && (
            <motion.div key="players" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
              <h3 className="text-xs font-bold text-white/50 uppercase tracking-wider px-1">
                ທຸກ Role ({nonGM.length} ຄົນ)
              </h3>
              {nonGM.map((p) => (
                <div key={p.id} className={`glass-card px-4 py-3 flex items-center gap-3 ${!p.alive ? 'opacity-50' : ''}`}>
                  <div className={`w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 ${!p.alive ? 'grayscale' : ''}`}>
                    {p.role?.image_filename ? (
                      <img
                        src={`/cards/${p.role.image_filename}`}
                        onError={(e) => { e.target.src = '/cards/villager.png'; }}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-white/10 flex items-center justify-center text-lg">?</div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm flex items-center gap-1">
                      {!p.alive && '💀 '}
                      {p.name}
                    </p>
                    {p.role ? (
                      <p className={`text-xs ${TEAM_COLOR[p.team] || 'text-white/50'}`}>
                        {p.role.display_name} · {TEAM_LABEL[p.team]}
                      </p>
                    ) : (
                      <p className="text-xs text-white/30">ຍັງບໍ່ໄດ້ Role</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {p.alive ? (
                      <button
                        onClick={() => killPlayer(p.id)}
                        className="text-xs bg-red-900/50 hover:bg-red-800 text-red-300 px-2 py-1 rounded-lg transition-colors active:scale-90"
                      >
                        💀 ຕາຍ
                      </button>
                    ) : (
                      <button
                        onClick={() => revivePlayer(p.id)}
                        className="text-xs bg-green-900/50 hover:bg-green-800 text-green-300 px-2 py-1 rounded-lg transition-colors active:scale-90"
                      >
                        💚 ຟື້ນ
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {/* Phase control */}
          {activeTab === 'phase' && (
            <motion.div key="phase" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              <div className="glass-card p-4">
                <h3 className="font-bold text-white/70 mb-3 text-sm">⏱️ ຕັ້ງເວລາ (ວິນາທີ)</h3>
                <div className="flex gap-2 mb-4">
                  {[30, 60, 90, 120, 180].map((d) => (
                    <button
                      key={d}
                      onClick={() => { setCustomDuration(d); sounds.click(); }}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                        customDuration === d ? 'bg-moon text-black' : 'bg-white/10 text-white/60 hover:bg-white/20'
                      }`}
                    >
                      {d}s
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'night', label: '🌙 ກາງຄືນ', color: 'bg-indigo-900/50 hover:bg-indigo-800 text-indigo-200 border-indigo-500/30' },
                    { id: 'day', label: '☀️ ກາງວັນ', color: 'bg-amber-900/50 hover:bg-amber-800 text-amber-200 border-amber-500/30' },
                    { id: 'vote', label: '🗳️ ໂຫວດ', color: 'bg-red-900/50 hover:bg-red-800 text-red-200 border-red-500/30' },
                    { id: 'reveal', label: '🎴 Reveal', color: 'bg-purple-900/50 hover:bg-purple-800 text-purple-200 border-purple-500/30' },
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      onClick={() => setPhaseCmd(btn.id)}
                      className={`${btn.color} border rounded-xl py-3 font-bold text-sm transition-all active:scale-95`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              {phase === 'vote' && (
                <div className="glass-card p-4">
                  <h3 className="font-bold text-white/70 mb-3 text-sm">📊 ຜລໂຫວດປັຈຈຸບັນ</h3>
                  {room.votes && Object.keys(room.votes).length > 0 ? (
                    <div className="space-y-2">
                      {nonGM.filter((p) => p.alive).map((p) => {
                        const voteCount = Object.values(room.votes).filter((v) => v === p.id).length;
                        const total = Object.keys(room.votes).length;
                        const pct = total > 0 ? (voteCount / total) * 100 : 0;
                        return (
                          <div key={p.id} className="flex items-center gap-2">
                            <span className="text-sm w-24 truncate">{p.name}</span>
                            <div className="flex-1 bg-white/10 rounded-full h-2 overflow-hidden">
                              <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs text-white/50 w-8 text-right">{voteCount}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-white/30 text-sm">ຍັງບໍ່ມີໂຫວດ</p>
                  )}
                  <button onClick={endVote} className="w-full btn-danger mt-3 py-2.5 text-sm">
                    ⚖️ ປິດໂຫວດແລະປະກາດຜົນ
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {/* Broadcast */}
          {activeTab === 'broadcast' && (
            <motion.div key="broadcast" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="glass-card p-4 space-y-3">
                <h3 className="font-bold text-white/70 text-sm">📢 ສ່ງຂ້ອຄວາມໄຫ້ທຸກຄົນ</h3>
                <textarea
                  className="input-field resize-none"
                  rows={3}
                  placeholder="ພິມພ່ປະກາດ ເຊ່ນ 'ໃຜຕາຍຄືນນີ້?' ຫຼື 'ເລີ່ມໂຫວດໄດ້'"
                  value={broadcastMsg}
                  onChange={(e) => setBroadcastMsg(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2">
                  {[
                    '🌙 ປິດຕາທຸກຄົນ ກາງຄືນເລີ່ມແລ້ວ',
                    '☀️ ຕື່ນໄດ້ແລ້ວ! ກາງວັນມາຖຶງ',
                    '🗳️ ເວລາໂຫວດ! ເລືອກຄົນທີ່ຈະໄລ່ອອກ',
                    '🔪 ມີຄົນຕາຍຄືນນີ້...',
                  ].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => { setBroadcastMsg(preset); sounds.click(); }}
                      className="text-xs bg-white/10 hover:bg-white/20 text-white/70 hover:text-white px-3 py-2 rounded-xl text-left transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <button
                  onClick={sendBroadcast}
                  disabled={!broadcastMsg.trim()}
                  className="w-full btn-primary py-3 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  📢 ສ່ງ Broadcast
                </button>
              </div>
            </motion.div>
          )}

          {/* End game */}
          {activeTab === 'end' && (
            <motion.div key="end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="glass-card p-4 space-y-4">
                <h3 className="font-bold text-white/70 text-sm">🏁 ຈົບເກມ</h3>
                <p className="text-white/40 text-sm">ເລືອກຝ່າຍທີ່ຊະນະ ແລ້ວກົດຈົບເກມ</p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'village', label: '🏘️ Village', color: 'border-blue-500' },
                    { id: 'werewolf', label: '🐺 Wolf', color: 'border-red-500' },
                    { id: 'neutral', label: '😈 Neutral', color: 'border-purple-500' },
                  ].map((w) => (
                    <button
                      key={w.id}
                      onClick={() => { setWinnerPick(w.id); sounds.click(); }}
                      className={`py-4 rounded-2xl border-2 font-bold text-sm transition-all ${
                        winnerPick === w.id
                          ? `${w.color} bg-white/10 scale-105`
                          : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={endGame}
                  disabled={!winnerPick}
                  className="w-full btn-danger py-3 text-lg disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  🏁 ປະກາດຜົນແລະຈົບເກມ
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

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
