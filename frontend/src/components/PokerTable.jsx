import { useEffect, useRef, useState } from 'react';
import SimplePeer from 'simple-peer';

export function PokerTable({
  localStream,
  peerIds = [],
  socketId,
  sendSignal,
  lastSignal,
  socket,
  players = [],
  playerId,
  currentPlayerIndex = -1,
}) {
  const [remoteStreams, setRemoteStreams] = useState({});
  const peersRef = useRef({});

  const peerNames = Object.fromEntries((players || []).map((p) => [p.id, p.name]));
  const me = players.find((p) => p.id === playerId);
  const others = players.filter((p) => p.id !== playerId);
  const orderedPlayers = me ? [me, ...others] : players;

  useEffect(() => {
    if (!localStream || !peerIds.length) return;
    peerIds.forEach((peerId) => {
      if (peersRef.current[peerId]) return;
      const weInitiate = !socketId || socketId < peerId;
      if (!weInitiate) return;
      const p = new SimplePeer({
        initiator: true,
        stream: localStream,
        trickle: true,
      });
      p.on('signal', (signal) => sendSignal(peerId, signal, 'offer'));
      p.on('stream', (remoteStream) => {
        setRemoteStreams((prev) => ({ ...prev, [peerId]: remoteStream }));
      });
      p.on('close', () => {
        setRemoteStreams((s) => {
          const next = { ...s };
          delete next[peerId];
          return next;
        });
        delete peersRef.current[peerId];
      });
      p.on('error', () => {
        try { p.destroy(); } catch (_) {}
        delete peersRef.current[peerId];
      });
      peersRef.current[peerId] = p;
    });
    return () => {
      peerIds.forEach((peerId) => {
        const p = peersRef.current[peerId];
        if (p) {
          try { p.destroy(); } catch (_) {}
          delete peersRef.current[peerId];
        }
      });
      setRemoteStreams((s) => {
        const next = { ...s };
        peerIds.forEach((id) => delete next[id]);
        return next;
      });
    };
  }, [localStream, peerIds.join(','), sendSignal, socketId]);

  useEffect(() => {
    const s = socket?.socket;
    if (!s || !localStream) return;
    const onSignal = (msg) => {
      const { from, signal, type } = msg || {};
      if (!from || !signal) return;
      let p = peersRef.current[from];
      if (!p && (type === 'offer' || !type)) {
        p = new SimplePeer({
          initiator: false,
          stream: localStream,
          trickle: true,
        });
        p.on('signal', (sig) => sendSignal(from, sig, 'answer'));
        p.on('stream', (remoteStream) => {
          setRemoteStreams((prev) => ({ ...prev, [from]: remoteStream }));
        });
        p.on('close', () => {
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[from];
            return next;
          });
          delete peersRef.current[from];
        });
        p.on('error', () => {
          try { p.destroy(); } catch (_) {}
          delete peersRef.current[from];
        });
        peersRef.current[from] = p;
      }
      if (p) {
        try { p.signal(signal); } catch (_) {}
      }
    };
    s.on('webrtc-signal', onSignal);
    return () => s.off('webrtc-signal', onSignal);
  }, [socket?.socket, localStream, sendSignal]);

  return (
    <aside className="table-players">
      <p className="table-players-label">Players</p>
      <div className="table-players-list">
        {orderedPlayers.map((player, i) => {
          const isMe = player.id === playerId;
          const stream = isMe ? localStream : remoteStreams[player.id];
          const name = player.name || (isMe ? 'You' : peerNames[player.id] || '…');
          const isTurn = i === currentPlayerIndex;
          return (
            <div key={player.id} className="table-player-card-wrap">
              <SeatSlot
                stream={stream}
                name={name}
                isMe={isMe}
                cardCount={player.cardCount}
                isTurn={isTurn}
              />
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function SeatSlot({ stream, name, isMe, cardCount, isTurn }) {
  const videoRef = useRef(null);
  const streamRef = useRef(stream);

  streamRef.current = stream;

  useEffect(() => {
    const video = videoRef.current;
    const s = streamRef.current;
    if (!video || !s) return;
    if (video.srcObject !== s) {
      video.srcObject = s;
    }
    const play = () => {
      video.play().catch(() => {});
    };
    if (s.active) {
      play();
    } else {
      const onAddTrack = () => play();
      s.addEventListener('addtrack', onAddTrack);
      play();
      return () => s.removeEventListener('addtrack', onAddTrack);
    }
  }, [stream]);

  useEffect(() => {
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject = null;
      }
    };
  }, []);

  return (
    <div className={`table-player-card ${isMe ? 'table-player-card-me' : ''} ${isTurn ? 'turn' : ''}`}>
      <div className="table-player-video">
        {stream ? (
          <video
            ref={videoRef}
            autoPlay
            muted={isMe}
            playsInline
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div className="table-player-placeholder">
            <span className="table-player-avatar">{name.charAt(0).toUpperCase()}</span>
            <span>Connecting…</span>
          </div>
        )}
      </div>
      <div className="table-player-info">
        <span className="table-player-name">{name}</span>
        {cardCount != null && (
          <span className="table-player-count">{cardCount} cards</span>
        )}
      </div>
    </div>
  );
}
