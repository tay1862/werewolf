import React from 'react';
import { motion } from 'framer-motion';
import { sounds } from '../lib/sounds';

const TEAM_COLOR = { village: 'text-blue-400', werewolf: 'text-red-400', neutral: 'text-purple-400' };
const TEAM_LABEL = { village: '�️ ຝ່າຍຊາວບ້ານ', werewolf: '🐺 ຝ່າຍໝາປ່າ', neutral: '😈 ຝ່າຍກາງ' };
const WINNER_BG = {
  village: 'from-blue-900/60 to-blue-800/40 border-blue-500/40',
  werewolf: 'from-red-900/60 to-red-800/40 border-red-500/40',
  neutral: 'from-purple-900/60 to-purple-800/40 border-purple-500/40',
};
const WINNER_EMOJI = { village: '�️', werewolf: '🐺', neutral: '😈' };

export default function GameRecap({ winner, players, recap, onClose }) {
  React.useEffect(() => {
    sounds.win();
  }, []);

  const grouped = {};
  (recap || []).forEach((r) => {
    if (!grouped[r.round]) grouped[r.round] = [];
    grouped[r.round].push(r);
  });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ scale: 0.8, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.3 }}
        className="w-full max-w-lg glass-card p-6 my-4"
      >
        {/* Winner banner */}
        <div className={`rounded-2xl bg-gradient-to-br ${WINNER_BG[winner] || WINNER_BG.village} border p-6 text-center mb-6`}>
          <motion.div
            animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }}
            transition={{ repeat: 3, duration: 0.5 }}
            className="text-6xl mb-3"
          >
            {WINNER_EMOJI[winner] || '🎉'}
          </motion.div>
          <h2 className="text-3xl font-black text-white mb-1">
            {TEAM_LABEL[winner] || 'ບໍ່ຣະບຸ'} ຊະນະ!
          </h2>
          <p className={`font-semibold ${TEAM_COLOR[winner] || 'text-white'}`}>
            ເກມຈົບແລ້ວ
          </p>
        </div>

        {/* Players */}
        <h3 className="font-bold text-white/70 text-sm uppercase tracking-wider mb-3">ຜູ້ຫຼິ້ນທັງໝົດ</h3>
        <div className="grid grid-cols-2 gap-2 mb-6">
          {players.map((p) => (
            <div key={p.id} className={`flex items-center gap-2 rounded-xl p-2.5 border ${p.alive ? 'bg-green-900/20 border-green-500/20' : 'bg-red-900/20 border-red-500/20'}`}>
              <span className="text-lg">{p.alive ? '💚' : '💀'}</span>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{p.name}</p>
                {p.role && (
                  <p className={`text-xs ${TEAM_COLOR[p.team] || 'text-white/50'}`}>{p.role.display_name}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Recap timeline */}
        {Object.keys(grouped).length > 0 && (
          <>
            <h3 className="font-bold text-white/70 text-sm uppercase tracking-wider mb-3">ປະວັດສາດ Timeline</h3>
            <div className="space-y-3 mb-6">
              {Object.entries(grouped).map(([round, events]) => (
                <div key={round} className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <p className="text-xs font-bold text-moon mb-2">ຮົບທີ {round}</p>
                  {events.map((e, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-white/70">
                      <span>{e.action === 'killed' ? '🔪' : e.action === 'exiled' ? '⚖️' : '💀'}</span>
                      <span>
                        <span className="font-semibold text-white">{e.playerName}</span>
                        {' '}
                        {e.action === 'killed' ? 'ຖືກຂ້າຕອນກາງຄືນ' : 'ຖືກໂຫວດໄລ່ອອກ'}
                        {e.role && (
                          <span className={` ml-1 text-xs ${TEAM_COLOR[e.role.team]}`}>
                            ({e.role.display_name})
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        <button onClick={onClose} className="w-full btn-primary py-3 text-lg">
          🏠 ກັບໜ້າຫຼັກ
        </button>
      </motion.div>
    </motion.div>
  );
}
