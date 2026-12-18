/**
 * Persistent YouTube IFrame Player API controller mounted at the application root.
 * Keeps YouTube Music playlist audio uninterrupted as Wall Monitor pages cycle.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { extractPlaylistId } from '../lib/youtube';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  nextVideo: () => void;
  previousVideo: () => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (vol: number) => void;
  setShuffle: (shuffle: boolean) => void;
  loadPlaylist: (opts: { list: string; listType: 'playlist'; index?: number }) => void;
  cuePlaylist: (opts: { list: string; listType: 'playlist'; index?: number }) => void;
  getVideoData: () => { title?: string; video_id?: string };
  getPlaylistIndex: () => number;
  getPlaylist: () => string[] | null;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    elementId: string,
    options: {
      height: string | number;
      width: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface UseYouTubePlayerReturn {
  containerId: string;
  playlistId: string | null;
  isReady: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  isMuted: boolean;
  isShuffled: boolean;
  volume: number;
  trackTitle: string;
  playlistIndex: number;
  playlistLength: number;
  error: string | null;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  setVolume: (vol: number) => void;
}

const YT_CONTAINER_ID = 'norad66-yt-player-mount';

/**
 * Loads the YouTube IFrame API script once and binds a hidden persistent player instance.
 */
export function useYouTubePlayer(playlistInput: string): UseYouTubePlayerReturn {
  const playlistId = extractPlaylistId(playlistInput);
  const playerRef = useRef<YTPlayer | null>(null);
  const loadedPlaylistRef = useRef<string | null>(null);

  const [apiReady, setApiReady] = useState<boolean>(
    () => typeof window !== 'undefined' && Boolean(window.YT?.Player),
  );
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [volume, setVolumeState] = useState(72);
  const [trackTitle, setTrackTitle] = useState('NO TAPE REEL LOADED');
  const [playlistIndex, setPlaylistIndex] = useState(0);
  const [playlistLength, setPlaylistLength] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Inject YouTube IFrame API script once.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.YT?.Player) {
      setApiReady(true);
      return;
    }

    const prevHandler = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevHandler?.();
      setApiReady(true);
    };

    if (!document.querySelector('script[data-yt-iframe-api="true"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset.ytIframeApi = 'true';
      document.head.appendChild(script);
    }
  }, []);

  const syncTrackMetadata = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      const data = p.getVideoData?.();
      const list = p.getPlaylist?.();
      const idx = p.getPlaylistIndex?.();
      if (data?.title) {
        setTrackTitle(data.title);
      }
      if (Array.isArray(list)) {
        setPlaylistLength(list.length);
      }
      if (typeof idx === 'number' && idx >= 0) {
        setPlaylistIndex(idx);
      }
    } catch {
      // Metadata methods can throw before the first video cues; safe to ignore.
    }
  }, []);

  // Create persistent player instance once API is ready.
  useEffect(() => {
    if (!apiReady || !window.YT?.Player || playerRef.current) return;

    const mountEl = document.getElementById(YT_CONTAINER_ID);
    if (!mountEl) return;

    const player = new window.YT.Player(YT_CONTAINER_ID, {
      height: 160,
      width: 280,
      playerVars: {
        autoplay: 0,
        controls: 0,
        enablejsapi: 1,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          setIsReady(true);
          player.setVolume(72);
        },
        onStateChange: (event) => {
          const code = event.data;
          // 1=PLAYING, 2=PAUSED, 3=BUFFERING, 5=CUED, 0=ENDED
          setIsPlaying(code === 1);
          setIsBuffering(code === 3);
          if (code === 1 || code === 2 || code === 5) {
            setError(null);
            syncTrackMetadata();
          }
        },
        onError: (event) => {
          setIsPlaying(false);
          setIsBuffering(false);
          if (event.data === 101 || event.data === 150) {
            setError('Track owner disabled embedded playback — skipping or try another playlist.');
          } else if (event.data === 100 || event.data === 2) {
            setError('Playlist ID not found or set to private.');
          } else {
            setError(`YouTube player error (${event.data}).`);
          }
        },
      },
    });

    playerRef.current = player;
    return () => {
      try {
        player.destroy();
      } catch {
        // Ignore cleanup errors.
      }
      playerRef.current = null;
    };
  }, [apiReady, syncTrackMetadata]);

  // Cue newly configured playlist IDs without auto-playing unless user clicks Play.
  useEffect(() => {
    const player = playerRef.current;
    if (!isReady || !player) return;

    if (!playlistId) {
      loadedPlaylistRef.current = null;
      setIsPlaying(false);
      setTrackTitle('NO TAPE REEL LOADED');
      setPlaylistLength(0);
      setPlaylistIndex(0);
      setError(null);
      return;
    }

    if (loadedPlaylistRef.current !== playlistId) {
      loadedPlaylistRef.current = playlistId;
      setError(null);
      setTrackTitle('TAPE REEL CUED — PRESS PLAY');
      try {
        player.cuePlaylist({ list: playlistId, listType: 'playlist', index: 0 });
      } catch {
        setError('Unable to cue YouTube playlist.');
      }
    }
  }, [isReady, playlistId]);

  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p || !playlistId) return;
    if (isPlaying) {
      p.pauseVideo();
    } else {
      p.playVideo();
    }
  }, [isPlaying, playlistId]);

  const next = useCallback(() => {
    const p = playerRef.current;
    if (!p || !playlistId) return;
    p.nextVideo();
  }, [playlistId]);

  const prev = useCallback(() => {
    const p = playerRef.current;
    if (!p || !playlistId) return;
    p.previousVideo();
  }, [playlistId]);

  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (isMuted) {
      p.unMute();
      setIsMuted(false);
    } else {
      p.mute();
      setIsMuted(true);
    }
  }, [isMuted]);

  const toggleShuffle = useCallback(() => {
    const p = playerRef.current;
    const nextVal = !isShuffled;
    setIsShuffled(nextVal);
    if (p) {
      try {
        p.setShuffle(nextVal);
      } catch {
        // Ignore if playlist not yet loaded.
      }
    }
  }, [isShuffled]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(vol)));
    setVolumeState(clamped);
    const p = playerRef.current;
    if (p) {
      p.setVolume(clamped);
    }
  }, []);

  return {
    containerId: YT_CONTAINER_ID,
    playlistId,
    isReady,
    isPlaying,
    isBuffering,
    isMuted,
    isShuffled,
    volume,
    trackTitle,
    playlistIndex,
    playlistLength,
    error,
    togglePlay,
    next,
    prev,
    toggleMute,
    toggleShuffle,
    setVolume,
  };
}
