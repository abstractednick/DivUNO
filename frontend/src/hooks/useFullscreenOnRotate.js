import { useState, useEffect, useCallback } from 'react';

function isLandscape() {
  if (typeof window === 'undefined') return false;
  const o = window.screen?.orientation?.type;
  if (o) return o.includes('landscape');
  return window.innerWidth > window.innerHeight;
}

function isFullscreen() {
  if (typeof document === 'undefined') return false;
  return !!(document.fullscreenElement ?? document.webkitFullscreenElement ?? document.mozFullScreenElement ?? document.msFullscreenElement);
}

export function useFullscreenOnRotate() {
  const [isLandscapeMode, setIsLandscapeMode] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const requestFullscreen = useCallback(() => {
    const el = document.documentElement;
    const req = el.requestFullscreen ?? el.webkitRequestFullscreen ?? el.mozRequestFullScreen ?? el.msRequestFullscreen;
    if (!req) return;
    req.call(el).then(() => {
      setFullscreen(true);
      setShowPrompt(false);
    }).catch(() => {
      setShowPrompt(true);
    });
  }, []);

  useEffect(() => {
    const check = () => {
      const landscape = isLandscape();
      setIsLandscapeMode(landscape);
      const fs = isFullscreen();
      setFullscreen(fs);
      if (!landscape) {
        setShowPrompt(false);
        return;
      }
      if (!fs) {
        const el = document.documentElement;
        const req = el.requestFullscreen ?? el.webkitRequestFullscreen ?? el.mozRequestFullScreen ?? el.msRequestFullscreen;
        if (req) {
          req.call(el).then(() => setFullscreen(true)).catch(() => setShowPrompt(true));
        } else {
          setShowPrompt(true);
        }
      }
    };

    const onFullscreenChange = () => {
      const fs = isFullscreen();
      setFullscreen(fs);
      if (!fs && isLandscape()) setShowPrompt(true);
      else if (fs) setShowPrompt(false);
    };

    check();
    window.addEventListener('orientationchange', check);
    window.addEventListener('resize', check);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    return () => {
      window.removeEventListener('orientationchange', check);
      window.removeEventListener('resize', check);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isLandscapeMode || fullscreen) return;
    const t = setTimeout(() => setShowPrompt(true), 600);
    return () => clearTimeout(t);
  }, [isLandscapeMode, fullscreen]);

  return { isLandscapeMode, fullscreen, showPrompt, requestFullscreen };
}
