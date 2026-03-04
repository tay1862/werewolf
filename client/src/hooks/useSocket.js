import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = typeof window !== 'undefined'
  ? window.location.origin
  : 'http://localhost:3008';

let sharedSocket = null;

export function useSocket() {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!sharedSocket || sharedSocket.disconnected) {
      sharedSocket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      });
    }

    socketRef.current = sharedSocket;

    const onConnect = () => {
      setConnected(true);
      // Auto-rejoin room on reconnect
      const roomCode = localStorage.getItem('roomCode');
      const playerId = localStorage.getItem('playerId');
      if (roomCode && playerId) {
        sharedSocket.emit('rejoin-room', { code: roomCode, playerId }, (res) => {
          if (res?.success) {
            console.log('[socket] rejoined room', roomCode);
          }
        });
      }
    };
    const onDisconnect = () => setConnected(false);

    sharedSocket.on('connect', onConnect);
    sharedSocket.on('disconnect', onDisconnect);

    if (sharedSocket.connected) {
      setConnected(true);
      // Also rejoin on first mount if already connected
      const roomCode = localStorage.getItem('roomCode');
      const playerId = localStorage.getItem('playerId');
      if (roomCode && playerId) {
        sharedSocket.emit('rejoin-room', { code: roomCode, playerId });
      }
    }

    return () => {
      sharedSocket.off('connect', onConnect);
      sharedSocket.off('disconnect', onDisconnect);
    };
  }, []);

  const emit = useCallback((event, data, callback) => {
    if (socketRef.current) {
      socketRef.current.emit(event, data, callback);
    }
  }, []);

  const on = useCallback((event, handler) => {
    if (socketRef.current) {
      socketRef.current.on(event, handler);
    }
    return () => {
      if (socketRef.current) socketRef.current.off(event, handler);
    };
  }, []);

  const off = useCallback((event, handler) => {
    if (socketRef.current) socketRef.current.off(event, handler);
  }, []);

  return { socket: socketRef.current, connected, emit, on, off };
}
