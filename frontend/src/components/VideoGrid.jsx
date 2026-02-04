import { useEffect, useRef, useState } from 'react';
import SimplePeer from 'simple-peer';

export function VideoGrid({ localStream, peerIds, socketId, sendSignal, lastSignal, peerNames = {} }) {
  const [remoteStreams, setRemoteStreams] = useState({});
  const peersRef = useRef({});

  // Create outbound peers (we are initiator)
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
      p.on('signal', (signal) => {
        sendSignal(peerId, signal, 'offer');
      });
      p.on('stream', (stream) => {
        setRemoteStreams((s) => ({ ...s, [peerId]: stream }));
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

  // Handle incoming signals (offer from another peer, or answer/trickle)
  useEffect(() => {
    if (!lastSignal || !localStream) return;
    const { from, signal, type } = lastSignal;
    if (!from || !signal) return;

    let p = peersRef.current[from];
    if (!p && (type === 'offer' || !type)) {
      p = new SimplePeer({
        initiator: false,
        stream: localStream,
        trickle: true,
      });
      p.on('signal', (sig) => {
        sendSignal(from, sig, 'answer');
      });
      p.on('stream', (stream) => {
        setRemoteStreams((s) => ({ ...s, [from]: stream }));
      });
      p.on('close', () => {
        setRemoteStreams((s) => {
          const next = { ...s };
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
      try {
        p.signal(signal);
      } catch (_) {}
    }
  }, [lastSignal, localStream, sendSignal]);

  return (
    <div className="video-grid">
      <div className="video-cell self">
        {localStream && (
          <video
            ref={(el) => {
              if (el && localStream) el.srcObject = localStream;
            }}
            autoPlay
            muted
            playsInline
          />
        )}
        <span className="video-label">You</span>
      </div>
      {peerIds.map((peerId) => (
        <RemoteVideo key={peerId} peerId={peerId} name={peerNames[peerId]} stream={remoteStreams[peerId]} />
      ))}
    </div>
  );
}

function RemoteVideo({ peerId, name, stream }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && stream) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <div className="video-cell">
      {stream ? (
        <video ref={ref} autoPlay playsInline />
      ) : (
        <div className="video-placeholder">Connecting…</div>
      )}
      <span className="video-label">{name || peerId.slice(0, 8)}</span>
    </div>
  );
}
