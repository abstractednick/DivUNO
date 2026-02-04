import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { PermissionScreen } from './screens/PermissionScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { useSocket } from './hooks/useSocket';
import { useMedia } from './hooks/useMedia';
import { useFullscreenOnRotate } from './hooks/useFullscreenOnRotate';
import { getStoredName, setStoredName, getStoredTableId, setStoredTableId, clearStoredTableId } from './utils/storage';

const TableScreen = lazy(() => import('./screens/TableScreen').then((m) => ({ default: m.TableScreen })));

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

export default function App() {
  const [step, setStep] = useState('permission');
  const [stream, setStream] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [tableId, setTableId] = useState(null);

  useEffect(() => {
    const name = getStoredName();
    const tid = getStoredTableId();
    if (name) setPlayerName(name);
    if (tid) setTableId(tid);
  }, []);
  const [playerId, setPlayerId] = useState(null);
  const [roomState, setRoomState] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [hand, setHand] = useState([]);
  const [peers, setPeers] = useState([]);
  const [lastSignal, setLastSignal] = useState(null);
  const [gameOverResult, setGameOverResult] = useState(null);
  const [lobbyError, setLobbyError] = useState('');

  const { stream: mediaStream, error: mediaError, requestMedia } = useMedia();
  const { isLandscapeMode, fullscreen, showPrompt, requestFullscreen } = useFullscreenOnRotate();

  const onJoined = useCallback((data) => {
    setLobbyError('');
    setTableId(data.tableId);
    setPlayerId(data.playerId);
    setPlayerName(data.playerName);
    setPeers(data.peers || []);
    setRoomState(data.state);
    setGameState(data.gameState || null);
    setHand(data.hand || []);
    setStep(data.gameState ? 'table' : 'lobby');
    setStoredName(data.playerName);
    setStoredTableId(data.tableId);
  }, []);

  const socket = useSocket(SOCKET_URL, {
    onJoined,
    onPlayerJoined: (data) => {
      setPeers(data.peers || []);
      setRoomState(data.state);
    },
    onPlayerLeft: (data) => {
      setRoomState(data.state);
      setPeers((data.state?.players?.map((p) => p.id) ?? []).filter((id) => id !== playerId));
    },
    onGameStarted: () => {
      setStep('table');
    },
    onGameState: (data) => {
      setGameState(data);
    },
    onHand: (data) => {
      setHand(Array.isArray(data) ? data : []);
    },
    onGameOver: (data) => {
      if (data?.nextTableId != null) setGameOverResult({ winnerId: data.winnerId, nextTableId: data.nextTableId });
      else setGameOverResult({ winnerId: data?.winnerId, nextTableId: null });
    },
    onGameCancelled: (data) => {
      setGameState(null);
      setHand([]);
      setRoomState(data?.state ?? null);
      setPeers((data?.state?.players?.map((p) => p.id) ?? []).filter((id) => id !== playerId));
      setStep('lobby');
    },
    onLobbyError: (msg) => {
      setLobbyError(msg || 'Something went wrong');
    },
    onWebRTCSignal: (data) => {
      setLastSignal(data);
    },
  });

  useEffect(() => {
    if (mediaStream) setStream(mediaStream);
  }, [mediaStream]);

  useEffect(() => {
    if (!gameOverResult?.nextTableId) return;
    const t = setTimeout(() => {
      socket.joinLobby(playerName, gameOverResult.nextTableId);
      setTableId(gameOverResult.nextTableId);
      setStoredTableId(gameOverResult.nextTableId);
      setGameState(null);
      setHand([]);
      setRoomState(null);
      setPeers([]);
      setStep('lobby');
      setGameOverResult(null);
    }, 2800);
    return () => clearTimeout(t);
  }, [gameOverResult]);

  const handlePermissionGranted = () => setStep('name');
  const handleJoinRandom = (name) => {
    const n = (name || '').trim() || 'Player';
    setPlayerName(n);
    setStoredName(n);
    socket.joinLobby(n);
  };
  const handleCreateRoom = (name) => {
    const n = (name || '').trim() || 'Player';
    setPlayerName(n);
    setStoredName(n);
    socket.joinLobby(n, null, { createNew: true });
  };
  const handleJoinWithCode = (name, roomCode) => {
    const n = (name || '').trim() || 'Player';
    setPlayerName(n);
    setStoredName(n);
    socket.joinLobby(n, (roomCode || '').trim().toUpperCase());
  };

  return (
    <>
      <div className="landscape-overlay" role="alert" aria-live="polite">
        <div className="landscape-overlay-inner">
          <span className="landscape-icon" aria-hidden>↻</span>
          <p>Please rotate your device to landscape to play</p>
        </div>
      </div>
      {isLandscapeMode && showPrompt && !fullscreen && (
        <button
          type="button"
          className="fullscreen-prompt"
          onClick={requestFullscreen}
          aria-label="Enter fullscreen"
        >
          Tap to go fullscreen
        </button>
      )}
      {step === 'permission' && (
        <PermissionScreen
        onGranted={handlePermissionGranted}
        onRequest={requestMedia}
        error={mediaError}
      />
      )}
      {step === 'name' && (
        <NameScreen
        onJoinRandom={handleJoinRandom}
        onCreateRoom={handleCreateRoom}
        onJoinWithCode={handleJoinWithCode}
        loading={!socket.connected}
        initialName={playerName}
        lobbyError={lobbyError}
        onClearLobbyError={() => setLobbyError('')}
      />
      )}
      {step === 'lobby' && (
        <LobbyScreen
        tableId={tableId}
        roomState={roomState}
        playerName={playerName}
      />
      )}
      {step === 'table' && (
    <Suspense fallback={
      <div className="screen loading-table">
        <div className="spinner" aria-hidden />
        <p className="muted">Loading table…</p>
      </div>
    }>
      <TableScreen
        socket={socket}
        stream={stream}
        tableId={tableId}
        playerId={playerId}
        playerName={playerName}
        peers={peers}
        roomState={roomState}
        gameState={gameState}
        hand={hand}
        lastSignal={lastSignal}
        gameOverResult={gameOverResult}
      />
    </Suspense>
      )}
    </>
  );
}

function NameScreen({ onJoinRandom, onCreateRoom, onJoinWithCode, loading, initialName = '', lobbyError = '', onClearLobbyError }) {
  const [name, setName] = useState(initialName);
  const [roomCode, setRoomCode] = useState('');
  const [networkUrl, setNetworkUrl] = useState('');

  useEffect(() => {
    if (initialName) setName(initialName);
  }, [initialName]);
  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    if (isLocalhost) {
      fetch('/api/network-url')
        .then((r) => r.json())
        .then((d) => {
          let url = d.url;
          if (url && typeof window !== 'undefined' && window.location.protocol === 'https:') {
            url = url.replace(/^http:\/\//, 'https://');
          }
          setNetworkUrl(url);
        })
        .catch(() => {});
    } else {
      setNetworkUrl(origin);
    }
  }, []);

  const shareUrl = networkUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  const canJoin = name.trim().length > 0 && !loading;

  const handleJoinRandom = (e) => {
    e.preventDefault();
    onClearLobbyError?.();
    onJoinRandom(name);
  };
  const handleCreateRoom = (e) => {
    e.preventDefault();
    onClearLobbyError?.();
    onCreateRoom(name);
  };
  const handleJoinWithCode = (e) => {
    e.preventDefault();
    onClearLobbyError?.();
    if (!roomCode.trim()) return;
    onJoinWithCode(name, roomCode);
  };

  return (
    <div className="screen name-screen">
      <div className="panel home-panel">
        <h1>DivUNO</h1>
        <p className="muted">Enter your name, then choose how to play</p>
        {shareUrl && (
          <p className="network-hint" title="Share this URL with others on the same Wi‑Fi">
            Others on your network: <strong>{shareUrl}</strong>
          </p>
        )}
        {lobbyError && <p className="panel error">{lobbyError}</p>}
        <div className="home-form">
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => { setName(e.target.value); onClearLobbyError?.(); }}
            maxLength={32}
            autoFocus
            disabled={loading}
            className="home-name-input"
          />
          <div className="home-actions">
            <button
              type="button"
              className="primary home-btn"
              disabled={!canJoin}
              onClick={handleJoinRandom}
            >
              Join random
            </button>
            <button
              type="button"
              className="primary home-btn home-btn-create"
              disabled={!canJoin}
              onClick={handleCreateRoom}
            >
              Create room
            </button>
          </div>
          <p className="home-divider">Or join with a room code</p>
          <div className="home-join-code">
            <input
              type="text"
              placeholder="Room code (e.g. ABC123)"
              value={roomCode}
              onChange={(e) => { setRoomCode(e.target.value.toUpperCase().slice(0, 6)); onClearLobbyError?.(); }}
              maxLength={6}
              disabled={loading}
              className="home-code-input"
            />
            <button
              type="button"
              className="primary home-btn"
              disabled={!canJoin || !roomCode.trim()}
              onClick={handleJoinWithCode}
            >
              Join room
            </button>
          </div>
          <button
            type="button"
            className="start-fresh-btn"
            onClick={() => { clearStoredTableId(); window.location.reload(); }}
          >
            Start fresh (clear saved table)
          </button>
        </div>
      </div>
    </div>
  );
}
