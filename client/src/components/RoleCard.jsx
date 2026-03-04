import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { sounds } from '../lib/sounds';

const TEAM_COLOR = {
  village: 'from-blue-900/80 to-blue-800/60 border-blue-500/40',
  werewolf: 'from-red-900/80 to-red-800/60 border-red-500/40',
  neutral: 'from-purple-900/80 to-purple-800/60 border-purple-500/40',
};
const TEAM_BADGE = {
  village: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  werewolf: 'bg-red-500/20 text-red-300 border-red-500/30',
  neutral: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
};
const TEAM_LABEL = { village: '�️ ຝ່າຍຊາວບ້ານ', werewolf: '🐺 ຝ່າຍໝາປ່າ', neutral: '😈 ຝ່າຍກາງ' };

export default function RoleCard({ role, revealed = false, onReveal }) {
  const [flipped, setFlipped] = useState(revealed);
  const [animating, setAnimating] = useState(false);

  const handleFlip = () => {
    if (flipped || animating) return;
    setAnimating(true);
    sounds.cardFlip();
    setTimeout(() => {
      setFlipped(true);
      setAnimating(false);
      sounds.dramatic();
      onReveal?.();
    }, 400);
  };

  const teamGrad = role ? TEAM_COLOR[role.team] : TEAM_COLOR.village;

  return (
    <div className="card-3d w-full max-w-sm mx-auto" style={{ height: '480px' }}>
      <div className={`card-inner w-full h-full ${flipped ? 'flipped' : ''}`}>
        {/* FRONT — card back design */}
        <div
          className="card-front w-full h-full rounded-3xl cursor-pointer select-none"
          onClick={handleFlip}
        >
          <div className="w-full h-full rounded-3xl bg-gradient-to-br from-[#1a0a2e] to-[#0d0a1a] border-2 border-moon/30 flex flex-col items-center justify-center shadow-2xl shadow-black/80 overflow-hidden relative">
            <div className="absolute inset-0 opacity-20"
              style={{ backgroundImage: 'repeating-linear-gradient(45deg, #c8a951 0, #c8a951 1px, transparent 0, transparent 50%)', backgroundSize: '12px 12px' }}
            />
            <motion.div
              animate={{ rotate: [0, 5, -5, 0], scale: [1, 1.05, 1] }}
              transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
              className="text-8xl mb-6 drop-shadow-lg"
            >
              🐺
            </motion.div>
            <p className="text-moon font-black text-xl tracking-widest">ເກມຟານບ້ານ</p>
            <p className="text-white/30 text-sm mt-2">ແຕະເພື່ອເປີດກາດ</p>
            <div className="absolute bottom-6 flex gap-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="w-1.5 h-1.5 rounded-full bg-moon/40" />
              ))}
            </div>
          </div>
        </div>

        {/* BACK — role reveal */}
        <div className="card-back w-full h-full rounded-3xl overflow-hidden shadow-2xl shadow-black/80">
          {role && (
            <div className={`w-full h-full bg-gradient-to-br ${teamGrad} border-2 flex flex-col`}>
              {/* Role image */}
              <div className="relative flex-1 overflow-hidden">
                <img
                  src={`/cards/${role.image_filename}`}
                  onError={(e) => { e.target.src = '/cards/villager.png'; }}
                  alt={role.display_name}
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                {/* Team badge */}
                <div className={`absolute top-4 right-4 px-3 py-1 rounded-full border text-xs font-bold ${TEAM_BADGE[role.team]}`}>
                  {TEAM_LABEL[role.team]}
                </div>
              </div>

              {/* Role info */}
              <div className="p-5 bg-black/60 backdrop-blur-sm">
                <h2 className="text-2xl font-black text-white mb-1">{role.display_name}</h2>
                <p className="text-white/60 text-sm mb-3">{role.description}</p>
                <div className="bg-white/10 rounded-xl p-3 border border-white/10">
                  <p className="text-xs font-bold text-moon uppercase tracking-wider mb-1">⚡ ຄວາມສາມາດ</p>
                  <p className="text-white/80 text-sm leading-relaxed">{role.ability}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
