import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sounds } from '../lib/sounds';

const EMOJIS = ['🐺','🔪','💀','❤️','🏠','🤔','😱','🤫','👀','🙏','🎉','😈','🌙','☀️','🤣'];

export default function ChatBox({ messages, onSend, canWolf = false, playerName }) {
  const [tab, setTab] = useState('public');
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const bottomRef = useRef(null);

  const filtered = messages.filter((m) => m.channel === tab);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [filtered.length]);

  const send = () => {
    const msg = text.trim();
    if (!msg) return;
    sounds.click();
    onSend(msg, tab);
    setText('');
    setShowEmoji(false);
  };

  const sendEmoji = (emoji) => {
    sounds.click();
    onSend(emoji, tab);
    setShowEmoji(false);
  };

  return (
    <div className="glass-card flex flex-col overflow-hidden" style={{ height: '320px' }}>
      {/* Tabs */}
      <div className="flex border-b border-white/10">
        <button
          onClick={() => { setTab('public'); sounds.click(); }}
          className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${tab === 'public' ? 'text-white border-b-2 border-moon' : 'text-white/40 hover:text-white/70'}`}
        >
          💬 ສົນທະນາລວມ
        </button>
        {canWolf && (
          <button
            onClick={() => { setTab('wolf'); sounds.click(); }}
            className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${tab === 'wolf' ? 'text-red-400 border-b-2 border-red-500' : 'text-white/40 hover:text-white/70'}`}
          >
            🐺 ສົນທະນາ Wolf
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-hide">
        <AnimatePresence initial={false}>
          {filtered.length === 0 && (
            <p className="text-center text-white/20 text-xs py-8">
              {tab === 'wolf' ? 'ຊ່ອງລັບ Wolf — ຄົນນອກບໍ່ເຫັນ' : 'ຍັງບໍ່ມີຂ້ອຄວາມ'}
            </p>
          )}
          {filtered.map((msg) => {
            const isMe = msg.senderName === playerName;
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[80%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                  {!isMe && (
                    <span className={`text-xs font-semibold px-1 ${msg.channel === 'wolf' ? 'text-red-400' : 'text-moon'}`}>
                      {msg.senderName}
                    </span>
                  )}
                  <div className={`px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                    isMe
                      ? 'bg-moon text-black font-medium rounded-br-sm'
                      : msg.channel === 'wolf'
                        ? 'bg-red-900/60 text-white border border-red-500/30 rounded-bl-sm'
                        : 'bg-white/10 text-white rounded-bl-sm'
                  }`}>
                    {msg.message}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* Emoji picker */}
      <AnimatePresence>
        {showEmoji && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-white/10 px-3 py-2 flex flex-wrap gap-1.5 overflow-hidden"
          >
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => sendEmoji(e)}
                className="text-xl hover:scale-125 transition-transform active:scale-90"
              >
                {e}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input */}
      <div className="border-t border-white/10 p-2 flex gap-2">
        <button
          onClick={() => setShowEmoji((v) => !v)}
          className={`w-9 h-9 flex items-center justify-center rounded-xl transition-colors text-lg ${showEmoji ? 'bg-moon/20 text-moon' : 'bg-white/10 hover:bg-white/20 text-white/60'}`}
        >
          😊
        </button>
        <input
          className="flex-1 bg-white/10 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-moon/50 focus:ring-1 focus:ring-moon/30"
          placeholder={tab === 'wolf' ? '🐺 ພິມພ່ໃນຊ່ອງ Wolf...' : 'ພິມພ່ຂ້ອຄວາມ...'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          maxLength={200}
        />
        <button
          onClick={send}
          disabled={!text.trim()}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-moon text-black font-bold text-lg hover:bg-yellow-400 transition-colors active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          ➤
        </button>
      </div>
    </div>
  );
}
