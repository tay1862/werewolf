import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sounds } from '../lib/sounds';

export default function VotingPanel({ players, votes, myId, onVote, disabled }) {
  const alivePlayers = players.filter((p) => p.alive && !p.isGM);

  const voteCounts = {};
  Object.values(votes || {}).forEach((targetId) => {
    voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
  });

  const totalVotes = Object.keys(votes || {}).length;
  const myVote = votes?.[myId];
  const maxVotes = Math.max(1, ...Object.values(voteCounts));

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-white flex items-center gap-2">
          🗳️ ໂຫວດໄລ່ອອກ
        </h3>
        <span className="text-xs text-white/50 bg-white/10 px-2 py-1 rounded-lg">
          {totalVotes} / {alivePlayers.length} ໂຫວດແລ້ວ
        </span>
      </div>

      <div className="space-y-2">
        {alivePlayers.map((player) => {
          const count = voteCounts[player.id] || 0;
          const pct = (count / Math.max(alivePlayers.length, 1)) * 100;
          const isTarget = myVote === player.id;
          const isMe = player.id === myId;

          return (
            <motion.button
              key={player.id}
              whileTap={{ scale: 0.97 }}
              disabled={disabled || isMe}
              onClick={() => {
                if (!isMe && !disabled) {
                  sounds.vote();
                  onVote(player.id);
                }
              }}
              className={`w-full relative overflow-hidden rounded-xl border transition-all duration-200 text-left ${
                isTarget
                  ? 'border-red-500/60 bg-red-900/30'
                  : isMe
                  ? 'border-white/10 bg-white/5 cursor-not-allowed'
                  : 'border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20'
              }`}
            >
              {/* Vote bar background */}
              <motion.div
                className="absolute inset-y-0 left-0 bg-red-500/10 rounded-xl"
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              />

              <div className="relative flex items-center gap-3 px-3 py-2.5">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  isTarget ? 'bg-red-500/30 text-red-300' : 'bg-white/10 text-white/60'
                }`}>
                  {player.name[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">
                    {player.name}
                    {isMe && <span className="text-white/40 text-xs ml-1">(ເຈົ້າ)</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {count > 0 && (
                    <span className="text-xs font-bold text-red-400 bg-red-500/20 px-2 py-0.5 rounded-full">
                      {count} ສຽງ
                    </span>
                  )}
                  {isTarget && <span className="text-red-400 text-sm">✓</span>}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {myVote && (
        <p className="text-center text-xs text-white/40 mt-3">
          ເຈົ້າໂຫວດ: <span className="text-red-400 font-semibold">{alivePlayers.find((p) => p.id === myVote)?.name}</span>
          {' '}· ແຕະຊື່ອື່ນເພື່ອປ່ຽນໂຫວດ
        </p>
      )}
    </div>
  );
}
