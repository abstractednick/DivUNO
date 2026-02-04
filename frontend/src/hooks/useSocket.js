import { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';

export function useSocket(url, handlers = {}) {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const base = url || (typeof window !== 'undefined' ? window.location.origin : '');
    const socket = io(base, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: 20000,
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('joined-table', (data) => handlersRef.current.onJoined?.(data));
    socket.on('player-joined', (data) => handlersRef.current.onPlayerJoined?.(data));
    socket.on('player-left', (data) => handlersRef.current.onPlayerLeft?.(data));
    socket.on('game-started', () => handlersRef.current.onGameStarted?.());
    socket.on('game-state', (data) => handlersRef.current.onGameState?.(data));
    socket.on('hand', (data) => handlersRef.current.onHand?.(data));
    socket.on('game-over', (data) => handlersRef.current.onGameOver?.(data));
    socket.on('game-cancelled', (data) => handlersRef.current.onGameCancelled?.(data));
    socket.on('lobby-error', (data) => handlersRef.current.onLobbyError?.(data?.message));
    socket.on('play-error', (data) => handlersRef.current.onPlayError?.(data));
    socket.on('webrtc-signal', (data) => handlersRef.current.onWebRTCSignal?.(data));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [url]);

  const joinLobby = useCallback((playerName, tableIdOrCode, options = {}) => {
    if (!socketRef.current) return;
    const payload = { playerName };
    if (options.createNew) {
      payload.createNew = true;
    } else if (tableIdOrCode) {
      const s = String(tableIdOrCode).trim();
      if (s.length === 6 && !s.includes('-')) payload.roomCode = s.toUpperCase();
      else payload.tableId = s;
    }
    socketRef.current.emit('join-lobby', payload);
  }, []);

  const sendSignal = useCallback((to, signal, type) => {
    if (socketRef.current) socketRef.current.emit('webrtc-signal', { to, signal, type });
  }, []);

  const playCard = useCallback((cardIndex, wildColor) => {
    if (socketRef.current) socketRef.current.emit('play-card', { cardIndex, wildColor });
  }, []);

  const drawCard = useCallback(() => {
    if (socketRef.current) socketRef.current.emit('draw-card');
  }, []);

  const sayUno = useCallback(() => {
    if (socketRef.current) socketRef.current.emit('say-uno');
  }, []);

  return {
    socket: socketRef.current,
    connected,
    joinLobby,
    sendSignal,
    playCard,
    drawCard,
    sayUno,
  };
}
