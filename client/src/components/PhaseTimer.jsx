import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { sounds } from '../lib/sounds';

export default function PhaseTimer({ phase, timeLeft, duration }) {
  const prevTimeLeft = useRef(timeLeft);

  useEffect(() => {
    if (timeLeft > 0 && timeLeft <= 10 && timeLeft !== prevTimeLeft.current) {
      sounds.timerTick();
    }
    prevTimeLeft.current = timeLeft;
  }, [timeLeft]);

  if (!timeLeft || timeLeft <= 0) return null;

  const pct = duration > 0 ? (timeLeft / duration) * 100 : 100;
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const timeStr = mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;

  const barColor = pct > 50 ? '#22c55e' : pct > 20 ? '#f59e0b' : '#ef4444';
  const isUrgent = timeLeft <= 10;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`glass-card px-4 py-3 flex items-center gap-3 ${isUrgent ? 'border-red-500/50' : ''}`}
    >
      <span className="text-xl">{phase === 'night' ? '🌙' : '☀️'}</span>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-white/50 uppercase tracking-wider">
            {phase === 'night' ? 'ກາງຄືນ' : phase === 'vote' ? 'ໂຫວດ' : 'ກາງວັນ'}
          </span>
          <motion.span
            key={timeLeft}
            animate={isUrgent ? { scale: [1, 1.2, 1] } : {}}
            transition={{ duration: 0.3 }}
            className={`font-black text-lg tabular-nums ${isUrgent ? 'text-red-400' : 'text-white'}`}
          >
            {timeStr}
          </motion.span>
        </div>
        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.5 }}
            className="h-full rounded-full"
            style={{ backgroundColor: barColor }}
          />
        </div>
      </div>
    </motion.div>
  );
}
