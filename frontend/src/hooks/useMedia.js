import { useState, useCallback } from 'react';

function getMediaErrorMessage() {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
    const isSecure = typeof location !== 'undefined' && (
      location.protocol === 'https:' ||
      location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1'
    );
    if (!isSecure) {
      return 'Camera and microphone require a secure connection. Open this site over HTTPS, or use http://localhost:3000 on the host computer. Other players can use the host’s link after the host enables HTTPS.';
    }
    return 'Your browser does not support camera or microphone access. Try Chrome, Firefox, or Safari.';
  }
  return null;
}

export function useMedia() {
  const [stream, setStream] = useState(null);
  const [error, setError] = useState(() => getMediaErrorMessage());

  const requestMedia = useCallback(async () => {
    setError(null);
    const notSupported = getMediaErrorMessage();
    if (notSupported) {
      setError(notSupported);
      return null;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setStream(s);
      return s;
    } catch (e) {
      setError(e.message || 'Could not access camera or microphone');
      return null;
    }
  }, []);

  return { stream, error, requestMedia };
}
