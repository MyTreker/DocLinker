import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  Video as Youtube,
  ExternalLink,
  Plus,
  Trash2,
  Check,
  Edit3,
  Share2,
  ListVideo,
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  PanelRightClose,
  PanelRightOpen,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import type { FileItem } from '../types';
import { isTauriRuntime } from '../utils/craftViewers';
import {
  parseYtContent,
  extractYouTubeVideoId,
  extractYouTubePlaylistId,
  type YtData
} from '../utils/youtubeUtils';

interface YtViewerProps {
  file: FileItem;
  onContentChange?: (newContent: string) => void;
}

interface PlaylistItem {
  id: string;
  videoId: string;
  title: string;
}

function formatSecs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

async function fetchYouTubeTitle(videoId: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
      { signal: controller.signal }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.title === 'string' && data.title.trim() ? data.title.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const YtViewer: React.FC<YtViewerProps> = ({ file, onContentChange }) => {
  const [ytData, setYtData] = useState<YtData>(() =>
    parseYtContent(file.content || file.url || '', file.name)
  );
  const [inputUrl, setInputUrl] = useState<string>(
    ytData.url ||
      (ytData.videoId
        ? `https://www.youtube.com/watch?v=${ytData.videoId}`
        : ytData.playlistId
          ? `https://www.youtube.com/playlist?list=${ytData.playlistId}`
          : '')
  );

  const [isEditingUrl, setIsEditingUrl] = useState<boolean>(!ytData.videoId && !ytData.playlistId);
  const [showQueueDrawer, setShowQueueDrawer] = useState<boolean>(true);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [useNoCookie, setUseNoCookie] = useState<boolean>(true);

  // Live Player State (via YouTube postMessage IFrame API)
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [embedError, setEmbedError] = useState<string | null>(null);

  // Playlist Queue state (first link is always item #1)
  const [videoQueue, setVideoQueue] = useState<PlaylistItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [shouldAutoplay, setShouldAutoplay] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newQueueUrl, setNewQueueUrl] = useState<string>('');
  const [newQueueTitle, setNewQueueTitle] = useState<string>('');
  const [addQueueError, setAddQueueError] = useState<string | null>(null);
  const [isAddingPlaylist, setIsAddingPlaylist] = useState<boolean>(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editingLocation, setEditingLocation] = useState<'header' | 'list' | null>(null);
  const [editingTitleValue, setEditingTitleValue] = useState<string>('');

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const queueListRef = useRef<HTMLDivElement | null>(null);
  const lastLoadedFileIdRef = useRef<string | null>(null);
  const lastPersistedContentRef = useRef<string | null>(null);
  const videoQueueRef = useRef<PlaylistItem[]>([]);
  const ytDataRef = useRef<YtData>(ytData);
  const activeIndexRef = useRef<number>(0);
  videoQueueRef.current = videoQueue;
  ytDataRef.current = ytData;
  activeIndexRef.current = activeIndex;

  useEffect(() => {
    if (lastLoadedFileIdRef.current === file.id && file.content === lastPersistedContentRef.current) {
      return;
    }
    const parsed = parseYtContent(file.content || file.url || '', file.name);
    setYtData(parsed);
    setInputUrl(
      parsed.url ||
        (parsed.videoId
          ? `https://www.youtube.com/watch?v=${parsed.videoId}`
          : parsed.playlistId
            ? `https://www.youtube.com/playlist?list=${parsed.playlistId}`
            : '')
    );
    setEmbedError(null);

    const parsedQueue: PlaylistItem[] = [];
    const seenIds = new Set<string>();

    // Populate saved queue items first if primary matches queue[0], otherwise ensure primary/first link is #1
    if (parsed.queue && parsed.queue.length > 0) {
      if (parsed.videoId && parsed.queue[0].videoId !== parsed.videoId) {
        seenIds.add(parsed.videoId);
        parsedQueue.push({
          id: `main-${parsed.videoId}`,
          videoId: parsed.videoId,
          title: parsed.title || file.name.replace(/\.yt$/i, '').replace(/_/g, ' ') || 'Main Video'
        });
      }
      parsed.queue.forEach((qItem, idx) => {
        if (qItem.videoId && !seenIds.has(qItem.videoId)) {
          seenIds.add(qItem.videoId);
          parsedQueue.push({
            id: qItem.id || (idx === 0 && qItem.videoId === parsed.videoId ? `main-${qItem.videoId}` : `item-${idx}-${qItem.videoId}`),
            videoId: qItem.videoId,
            title: qItem.title || `Video #${parsedQueue.length + 1}`
          });
        }
      });
    } else if (parsed.videoId) {
      seenIds.add(parsed.videoId);
      parsedQueue.push({
        id: `main-${parsed.videoId}`,
        videoId: parsed.videoId,
        title: parsed.title || file.name.replace(/\.yt$/i, '').replace(/_/g, ' ') || 'Main Video'
      });
    }

    if (parsed.videoList && parsed.videoList.length > 0) {
      parsed.videoList.forEach((itemStr, idx) => {
        const vid = extractYouTubeVideoId(itemStr) || itemStr;
        if (vid && !seenIds.has(vid)) {
          seenIds.add(vid);
          parsedQueue.push({
            id: `item-${idx}-${vid}`,
            videoId: vid,
            title: `Video #${parsedQueue.length + 1}`
          });
        }
      });
    }

    setVideoQueue(parsedQueue);
    const hasLink = Boolean(parsed.videoId || parsed.playlistId || parsedQueue.length > 0);
    if (lastLoadedFileIdRef.current !== file.id) {
      lastLoadedFileIdRef.current = file.id;
      setActiveIndex(0);
      setShouldAutoplay(false);
      setIsEditingUrl(!hasLink);
    } else {
      if (hasLink) setIsEditingUrl(false);
      setActiveIndex((prev) => (parsedQueue.length === 0 ? 0 : Math.min(prev, parsedQueue.length - 1)));
    }

    // If a playlist .yt file has no expanded videos yet (0 or only 1 seed video), auto-fetch all playlist items
    if (parsed.playlistId && parsedQueue.length <= 1 && !(parsed.queue && parsed.queue.length > 1) && isTauriRuntime()) {
      let cancelled = false;
      const targetFileId = file.id;
      invoke<Array<{ videoId: string; title: string }>>('fetch_youtube_playlist', {
        playlistId: parsed.playlistId
      })
        .then((entries) => {
          if (cancelled || lastLoadedFileIdRef.current !== targetFileId || !entries?.length) return;
          const now = Date.now();
          const expanded: PlaylistItem[] = [];
          const expandedIds = new Set<string>();

          // Preserve seed item if it wasn't just a generic placeholder, or let playlist entries fill in its title
          const entryByVid = new Map(entries.map((e) => [e.videoId, e]));
          if (parsedQueue[0]) {
            const matchedEntry = entryByVid.get(parsedQueue[0].videoId);
            expandedIds.add(parsedQueue[0].videoId);
            expanded.push({
              ...parsedQueue[0],
              title: matchedEntry?.title || parsedQueue[0].title
            });
          }

          entries.forEach((entry, idx) => {
            if (entry.videoId && !expandedIds.has(entry.videoId)) {
              expandedIds.add(entry.videoId);
              expanded.push({
                id: expanded.length === 0 ? `main-${entry.videoId}` : `pl-${now}-${idx}-${entry.videoId}`,
                videoId: entry.videoId,
                title: entry.title || `Video #${expanded.length + 1}`
              });
            }
          });

          if (expanded.length === 0) return;
          const updatedData: YtData = {
            ...parsed,
            videoId: expanded[0].videoId,
            url: `https://www.youtube.com/watch?v=${expanded[0].videoId}`,
            title: parsed.title || expanded[0].title
          };
          setVideoQueue(expanded);
          setYtData(updatedData);
          setActiveIndex(0);
          setIsEditingUrl(false);
          persistYtData(updatedData, expanded);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [file.id, file.content, file.url, file.name]);

  // Listen to YouTube IFrame postMessage events for live playback time, auto-advance & errors
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (typeof e.origin !== 'string' || !e.origin.includes('youtube')) return;
      try {
        const msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (msg?.event === 'infoDelivery' && msg.info) {
          if (typeof msg.info.currentTime === 'number') setCurrentTime(msg.info.currentTime);
          if (typeof msg.info.duration === 'number') setDuration(msg.info.duration);
          if (typeof msg.info.playerState === 'number') {
            setIsPlaying(msg.info.playerState === 1);
            // 0 = ENDED -> play next queued video in order
            if (msg.info.playerState === 0) {
              const currIdx = activeIndexRef.current;
              const queueLen = videoQueueRef.current.length;
              if (currIdx + 1 < queueLen) {
                setShouldAutoplay(true);
                setActiveIndex(currIdx + 1);
                setCurrentTime(0);
              }
            }
          }
        } else if (msg?.event === 'onError') {
          setEmbedError('This video cannot be embedded (owner restriction or network issue).');
        }
      } catch {}
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const sendPlayerCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  }, []);

  const persistYtData = useCallback(
    (data: YtData, queue: PlaylistItem[]) => {
      if (!onContentChange) return;
      const firstQueueVid = queue[0]?.videoId || data.videoId || '';
      const videoUrl =
        (firstQueueVid ? `https://www.youtube.com/watch?v=${firstQueueVid}` : '') ||
        data.url ||
        (data.playlistId ? `https://www.youtube.com/playlist?list=${data.playlistId}` : '');

      const payload = {
        type: data.playlistId && !firstQueueVid ? 'playlist' : 'video',
        url: videoUrl,
        videoId: firstQueueVid,
        playlistId: data.playlistId || '',
        title: queue[0]?.title || data.title || file.name.replace(/\.yt$/i, '').replace(/_/g, ' ') || 'YouTube Note',
        videos: queue.map((q) => ({
          id: q.id,
          videoId: q.videoId,
          url: `https://www.youtube.com/watch?v=${q.videoId}`,
          title: q.title
        }))
      };

      const contentStr = JSON.stringify(payload, null, 2);
      lastPersistedContentRef.current = contentStr;
      onContentChange(contentStr);
    },
    [onContentChange, file.name]
  );

  const activeItem =
    videoQueue.length > 0 && videoQueue[activeIndex] ? videoQueue[activeIndex] : null;
  const activeVid = activeItem ? activeItem.videoId : ytData.videoId;
  const currentPlaylistId = ytData.playlistId;

  const embedUrl = useMemo(() => {
    const domain = useNoCookie ? 'www.youtube-nocookie.com' : 'www.youtube.com';
    const originParam =
      typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    const autoplayParam = shouldAutoplay ? '&autoplay=1' : '';

    if (activeVid) {
      if (currentPlaylistId && videoQueue.length <= 1) {
        return `https://${domain}/embed/${activeVid}?list=${currentPlaylistId}&enablejsapi=1${originParam}${autoplayParam}&rel=0`;
      }
      return `https://${domain}/embed/${activeVid}?enablejsapi=1${originParam}${autoplayParam}&rel=0`;
    }
    if (currentPlaylistId) {
      return `https://${domain}/embed/videoseries?list=${currentPlaylistId}&enablejsapi=1${originParam}${autoplayParam}&rel=0`;
    }
    return '';
  }, [activeVid, currentPlaylistId, useNoCookie, shouldAutoplay, videoQueue.length]);

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const vid = extractYouTubeVideoId(inputUrl);
    const pid = extractYouTubePlaylistId(inputUrl);
    if (!vid && !pid) return;

    const newTitle =
      file.name.replace(/\.yt$/i, '').replace(/_/g, ' ') ||
      (vid ? `YouTube (${vid})` : `Playlist (${pid})`);

    const updatedData: YtData = {
      ...ytData,
      videoId: vid || '',
      playlistId: pid || '',
      url: inputUrl.trim(),
      title: newTitle
    };

    const nextQueue: PlaylistItem[] = vid
      ? [
          { id: `main-${vid}`, videoId: vid, title: newTitle },
          ...videoQueue.filter((q) => q.videoId !== vid)
        ]
      : videoQueue;

    setYtData(updatedData);
    setVideoQueue(nextQueue);
    setActiveIndex(0);
    setIsEditingUrl(false);
    setEmbedError(null);
    persistYtData(updatedData, nextQueue);

    if (pid && isTauriRuntime()) {
      invoke<Array<{ videoId: string; title: string }>>('fetch_youtube_playlist', {
        playlistId: pid
      })
        .then((entries) => {
          if (!entries?.length) return;
          const now = Date.now();
          const expanded: PlaylistItem[] = [];
          const seen = new Set<string>();
          if (vid) {
            const matched = entries.find((entry) => entry.videoId === vid);
            seen.add(vid);
            expanded.push({
              id: `main-${vid}`,
              videoId: vid,
              title: matched?.title || newTitle
            });
          }
          entries.forEach((entry, idx) => {
            if (entry.videoId && !seen.has(entry.videoId)) {
              seen.add(entry.videoId);
              expanded.push({
                id: expanded.length === 0 ? `main-${entry.videoId}` : `pl-${now}-${idx}-${entry.videoId}`,
                videoId: entry.videoId,
                title: entry.title || `Video #${expanded.length + 1}`
              });
            }
          });
          if (expanded.length === 0) return;
          const mergedData: YtData = {
            ...updatedData,
            videoId: expanded[0].videoId,
            url: `https://www.youtube.com/watch?v=${expanded[0].videoId}`,
            title: expanded[0].title
          };
          setYtData(mergedData);
          setVideoQueue(expanded);
          setActiveIndex(0);
          persistYtData(mergedData, expanded);
        })
        .catch(() => {});
    }
  };

  const handleSeek = useCallback(
    (seconds: number) => {
      sendPlayerCommand('seekTo', [seconds, true]);
      sendPlayerCommand('playVideo');
      setCurrentTime(seconds);
    },
    [sendPlayerCommand]
  );

  const selectQueueIndex = useCallback((idx: number) => {
    setShouldAutoplay(true);
    setActiveIndex(idx);
    setCurrentTime(0);
    setEmbedError(null);
  }, []);

  const handleAddToQueue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAddingPlaylist) return;

    const rawInput = newQueueUrl.trim();
    const vid = extractYouTubeVideoId(rawInput);
    const pid = extractYouTubePlaylistId(rawInput);
    const isPlaylistUrl = Boolean(
      pid && (rawInput.includes('/playlist') || !vid || (!pid.startsWith('RD') && rawInput.includes('list=')))
    );

    if (isPlaylistUrl && pid) {
      if (!isTauriRuntime()) {
        setAddQueueError('Playlist import requires the desktop app.');
        return;
      }
      setIsAddingPlaylist(true);
      setAddQueueError(null);
      try {
        const entries = await invoke<Array<{ videoId: string; title: string }>>('fetch_youtube_playlist', {
          playlistId: pid
        });
        if (entries && entries.length > 0) {
          const baseQueue = videoQueueRef.current;
          const existingIds = new Set(baseQueue.map((q) => q.videoId));
          const now = Date.now();
          const newItems: PlaylistItem[] = [];
          entries.forEach((entry, idx) => {
            if (entry.videoId && !existingIds.has(entry.videoId)) {
              existingIds.add(entry.videoId);
              newItems.push({
                id: `pl-${now}-${idx}-${entry.videoId}`,
                videoId: entry.videoId,
                title: entry.title || `Video #${baseQueue.length + newItems.length + 1}`
              });
            }
          });

          if (newItems.length > 0) {
            const nextQueue = [...baseQueue, ...newItems];
            const latestData = ytDataRef.current;
            const nextData: YtData =
              baseQueue.length === 0 && !latestData.videoId
                ? {
                    ...latestData,
                    videoId: nextQueue[0].videoId,
                    url: `https://www.youtube.com/watch?v=${nextQueue[0].videoId}`,
                    title: nextQueue[0].title
                  }
                : latestData;

            setVideoQueue(nextQueue);
            if (nextData !== latestData) {
              setYtData(nextData);
              setActiveIndex(0);
              setIsEditingUrl(false);
            }
            setSearchQuery('');
            setEditingVideoId(null);
            setEditingLocation(null);
            setNewQueueUrl('');
            setNewQueueTitle('');
            persistYtData(nextData, nextQueue);
            requestAnimationFrame(() => {
              queueListRef.current?.scrollTo({ top: queueListRef.current.scrollHeight, behavior: 'smooth' });
            });
          } else {
            setNewQueueUrl('');
            setNewQueueTitle('');
          }
          return;
        }
      } catch (err) {
        if (!vid) {
          setAddQueueError(typeof err === 'string' ? err : 'Could not fetch playlist videos.');
          return;
        }
      } finally {
        setIsAddingPlaylist(false);
      }
    }

    if (!vid) {
      setAddQueueError('Enter a valid YouTube video or playlist URL.');
      return;
    }
    setAddQueueError(null);

    // Avoid duplicate video IDs: if already queued, just jump to it
    const existingIdx = videoQueue.findIndex((q) => q.videoId === vid);
    if (existingIdx !== -1) {
      selectQueueIndex(existingIdx);
      setNewQueueUrl('');
      setNewQueueTitle('');
      return;
    }

    const customTitle = newQueueTitle.trim();
    const fallbackTitle = customTitle || `Video #${videoQueue.length + 1} (${vid})`;
    const newItem: PlaylistItem = {
      id: `q-${Date.now()}-${vid}`,
      videoId: vid,
      title: fallbackTitle
    };
    const nextQueue = [...videoQueue, newItem];
    const nextData: YtData =
      videoQueue.length === 0 && !ytData.videoId
        ? {
            ...ytData,
            videoId: vid,
            url: ytData.url || `https://www.youtube.com/watch?v=${vid}`,
            title: fallbackTitle
          }
        : ytData;

    setVideoQueue(nextQueue);
    if (nextData !== ytData) {
      setYtData(nextData);
      setActiveIndex(0);
      setIsEditingUrl(false);
    }
    setSearchQuery('');
    setEditingVideoId(null);
    setEditingLocation(null);
    setNewQueueUrl('');
    setNewQueueTitle('');
    persistYtData(nextData, nextQueue);
    requestAnimationFrame(() => {
      queueListRef.current?.scrollTo({ top: queueListRef.current.scrollHeight, behavior: 'smooth' });
    });

    if (!customTitle) {
      const fetchedTitle = await fetchYouTubeTitle(vid);
      if (fetchedTitle) {
        setVideoQueue((prev) => {
          const updated = prev.map((q) => (q.videoId === vid ? { ...q, title: fetchedTitle } : q));
          const latestData = ytDataRef.current;
          const updatedData =
            updated[0]?.videoId === vid ? { ...latestData, title: fetchedTitle } : latestData;
          if (updatedData !== latestData) setYtData(updatedData);
          persistYtData(updatedData, updated);
          return updated;
        });
      }
    }
  };

  const handleMoveQueueItem = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= videoQueue.length) return;
    const nextQueue = [...videoQueue];
    const [moved] = nextQueue.splice(idx, 1);
    nextQueue.splice(targetIdx, 0, moved);

    let nextActive = activeIndex;
    if (activeIndex === idx) nextActive = targetIdx;
    else if (activeIndex === targetIdx) nextActive = idx;

    setVideoQueue(nextQueue);
    setActiveIndex(nextActive);
    persistYtData(ytData, nextQueue);
  };

  const handleRemoveFromQueue = (idxToRemove: number) => {
    const nextQueue = videoQueue.filter((_, i) => i !== idxToRemove);
    setVideoQueue(nextQueue);
    if (idxToRemove < activeIndex) {
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (activeIndex >= nextQueue.length) {
      setActiveIndex(Math.max(0, nextQueue.length - 1));
    }
    persistYtData(ytData, nextQueue);
  };

  const startRenameItem = useCallback((item: PlaylistItem, location: 'header' | 'list') => {
    setEditingVideoId(item.videoId);
    setEditingLocation(location);
    setEditingTitleValue(item.title);
  }, []);

  const commitRenameItem = useCallback(() => {
    if (!editingVideoId) return;
    const trimmedTitle = editingTitleValue.trim();
    const targetVideoId = editingVideoId;
    setEditingVideoId(null);
    setEditingLocation(null);
    if (!trimmedTitle) return;

    const idx = videoQueue.findIndex((q) => q.videoId === targetVideoId);
    if (idx === -1) return;

    const nextQueue = videoQueue.map((q) => (q.videoId === targetVideoId ? { ...q, title: trimmedTitle } : q));
    const nextData = idx === 0 ? { ...ytData, title: trimmedTitle } : ytData;
    setVideoQueue(nextQueue);
    if (idx === 0) setYtData(nextData);
    persistYtData(nextData, nextQueue);
  }, [editingVideoId, editingTitleValue, videoQueue, ytData, persistYtData]);

  const cancelRenameItem = useCallback(() => {
    setEditingVideoId(null);
    setEditingLocation(null);
    setEditingTitleValue('');
  }, []);

  const watchUrl = activeVid
    ? `https://www.youtube.com/watch?v=${activeVid}${currentTime > 2 ? `&t=${Math.floor(currentTime)}s` : ''}`
    : currentPlaylistId
      ? `https://www.youtube.com/playlist?list=${currentPlaylistId}`
      : '';

  const openInBrowser = async () => {
    if (!watchUrl) return;
    if (isTauriRuntime()) {
      try {
        await invoke('open_external_url', { url: watchUrl });
        return;
      } catch {}
    }
    window.open(watchUrl, '_blank', 'noopener,noreferrer');
  };

  const copyShareLink = () => {
    if (!watchUrl) return;
    navigator.clipboard.writeText(watchUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const filteredQueue = useMemo(() => {
    if (!searchQuery.trim()) return videoQueue;
    const q = searchQuery.toLowerCase();
    return videoQueue.filter((v) => v.title.toLowerCase().includes(q) || v.videoId.toLowerCase().includes(q));
  }, [videoQueue, searchQuery]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-main)',
        color: 'var(--text-main)',
        overflow: 'hidden'
      }}
    >
      {/* Minimal Top Bar */}
      <header
        style={{
          padding: '8px 16px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(239, 68, 68, 0.16)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Youtube size={16} />
          </div>
          <div style={{ minWidth: 0 }}>
            {activeItem && editingLocation === 'header' && editingVideoId === activeItem.videoId ? (
              <input
                type="text"
                value={editingTitleValue}
                onChange={(e) => setEditingTitleValue(e.target.value)}
                onBlur={commitRenameItem}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRenameItem();
                  if (e.key === 'Escape') cancelRenameItem();
                }}
                autoFocus
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 6,
                  border: '1px solid var(--primary)',
                  background: 'var(--bg-main)',
                  color: 'var(--text-main)',
                  outline: 'none',
                  minWidth: 180,
                  maxWidth: 340
                }}
              />
            ) : (
              <div
                onClick={() => activeItem && startRenameItem(activeItem, 'header')}
                title={activeItem ? 'Click to rename title' : undefined}
                style={{
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  cursor: activeItem ? 'pointer' : 'default'
                }}
              >
                {activeItem?.title || ytData.title || file.name.replace(/\.yt$/i, '')}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.69rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
              {activeVid && <span>{activeVid}</span>}
              {duration > 0 && <span>· {formatSecs(currentTime)} / {formatSecs(duration)}</span>}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {videoQueue.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'var(--bg-surface-elevated)', padding: 2, borderRadius: 999, border: '1px solid var(--border-color)' }}>
              <button
                type="button"
                className="btn-icon"
                disabled={activeIndex <= 0}
                onClick={() => selectQueueIndex(Math.max(0, activeIndex - 1))}
                style={{ width: 24, height: 24 }}
                title="Previous Video"
              >
                <ChevronLeft size={14} />
              </button>
              <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', padding: '0 4px' }}>
                {activeIndex + 1}/{videoQueue.length}
              </span>
              <button
                type="button"
                className="btn-icon"
                disabled={activeIndex >= videoQueue.length - 1}
                onClick={() => selectQueueIndex(Math.min(videoQueue.length - 1, activeIndex + 1))}
                style={{ width: 24, height: 24 }}
                title="Next Video"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          <button
            type="button"
            className="jnb-btn"
            onClick={() => {
              setUseNoCookie((p) => !p);
              setEmbedError(null);
            }}
            title={useNoCookie ? 'Using youtube-nocookie.com (Click for standard)' : 'Using youtube.com (Click for privacy)'}
            style={useNoCookie ? { color: '#4ade80', borderColor: 'rgba(74,222,128,0.35)' } : undefined}
          >
            <ShieldCheck size={13} />
            <span>{useNoCookie ? 'Privacy' : 'Standard'}</span>
          </button>

          {watchUrl && (
            <>
              <button type="button" className="jnb-btn icon-only" onClick={copyShareLink} title="Copy Timestamped Link">
                {copiedLink ? <Check size={13} style={{ color: '#4ade80' }} /> : <Share2 size={13} />}
              </button>
              <button type="button" className="jnb-btn" onClick={openInBrowser} title="Open in External Browser">
                <ExternalLink size={13} />
                <span>Browser</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="jnb-btn icon-only"
            onClick={() => setShowQueueDrawer((p) => !p)}
            title={showQueueDrawer ? 'Cinema Mode (Hide Videos)' : 'Show Videos'}
          >
            {showQueueDrawer ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        {/* Left: Video Player + Live Transport Strip */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: '#05070b' }}>
          <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {isEditingUrl ? (
              <form
                onSubmit={handleSaveUrl}
                style={{
                  width: '100%',
                  maxWidth: 460,
                  margin: 24,
                  padding: 22,
                  borderRadius: 14,
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  <Youtube size={16} style={{ color: '#ef4444' }} />
                  <span>Load YouTube Video or Playlist</span>
                </div>
                <input
                  type="text"
                  value={inputUrl}
                  onChange={(e) => setInputUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or playlist URL"
                  autoFocus
                  style={{
                    padding: '9px 12px',
                    borderRadius: 9,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    color: 'var(--text-main)',
                    fontSize: '0.84rem',
                    outline: 'none'
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  {(ytData.videoId || ytData.playlistId) && (
                    <button type="button" className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.78rem' }} onClick={() => setIsEditingUrl(false)}>
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="btn-primary" style={{ padding: '6px 14px', fontSize: '0.78rem' }}>
                    Load Video
                  </button>
                </div>
              </form>
            ) : embedUrl ? (
              <>
                <iframe
                  ref={iframeRef}
                  src={embedUrl}
                  title={ytData.title || 'YouTube Player'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  onLoad={() => {
                    try {
                      iframeRef.current?.contentWindow?.postMessage(
                        JSON.stringify({ event: 'listening', id: 1 }),
                        '*'
                      );
                    } catch {}
                  }}
                  style={{ width: '100%', height: '100%', border: 'none' }}
                />
                {embedError && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 16,
                      left: 16,
                      right: 16,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.94)',
                      border: '1px solid rgba(239, 68, 68, 0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      fontSize: '0.78rem'
                    }}
                  >
                    <span style={{ color: '#fca5a5' }}>{embedError}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="jnb-btn" onClick={() => { setUseNoCookie((p) => !p); setEmbedError(null); }}>
                        Switch Embed Mode
                      </button>
                      <button type="button" className="jnb-btn primary" onClick={openInBrowser}>
                        Open in Browser
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--text-dim)' }}>
                <Youtube size={44} style={{ opacity: 0.35, marginBottom: 8 }} />
                <p style={{ fontSize: '0.85rem', marginBottom: 10 }}>No YouTube link configured.</p>
                <button type="button" className="btn-primary" onClick={() => setIsEditingUrl(true)}>
                  Set YouTube Link
                </button>
              </div>
            )}
          </div>

          {/* Live Player Control Bar */}
          {embedUrl && !isEditingUrl && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '6px 14px',
                background: 'var(--bg-surface)',
                borderTop: '1px solid var(--border-color)',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="jnb-btn icon-only"
                  onClick={() => sendPlayerCommand(isPlaying ? 'pauseVideo' : 'playVideo')}
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <button
                  type="button"
                  className="jnb-btn icon-only"
                  onClick={() => handleSeek(Math.max(0, currentTime - 10))}
                  title="Back 10s"
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  className="jnb-btn icon-only"
                  onClick={() => handleSeek(currentTime + 10)}
                  title="Forward 10s"
                >
                  <RotateCw size={13} />
                </button>
                <span style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginLeft: 6 }}>
                  {formatSecs(currentTime)}{duration > 0 ? ` / ${formatSecs(duration)}` : ''}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    className={`jnb-btn${playbackRate === rate ? ' active' : ''}`}
                    style={{ height: 22, padding: '0 7px', fontSize: '0.69rem', fontFamily: 'var(--font-mono)' }}
                    onClick={() => {
                      setPlaybackRate(rate);
                      sendPlayerCommand('setPlaybackRate', [rate]);
                    }}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Clean Queue Drawer */}
        {showQueueDrawer && (
          <aside
            style={{
              width: 310,
              flexShrink: 0,
              background: 'var(--bg-surface)',
              borderLeft: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-main)' }}>
                <ListVideo size={14} style={{ color: 'var(--primary)' }} />
                Videos ({videoQueue.length})
              </span>
            </div>

            <div style={{ padding: '6px 10px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Search size={12} style={{ color: 'var(--text-dim)' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter videos..."
                style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', color: 'var(--text-main)', fontSize: '0.76rem' }}
              />
            </div>

            <div ref={queueListRef} style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredQueue.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '24px 10px', fontSize: '0.78rem' }}>
                  No videos.
                </div>
              ) : (
                filteredQueue.map((item) => {
                  const realIdx = videoQueue.findIndex((q) => q.id === item.id);
                  const isActive = realIdx === activeIndex;
                  const isEditingThis = editingLocation === 'list' && editingVideoId === item.videoId;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!isEditingThis) selectQueueIndex(realIdx);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: 6,
                        borderRadius: 9,
                        background: isActive ? 'rgba(99, 102, 241, 0.14)' : 'var(--bg-main)',
                        border: `1px solid ${isActive ? 'var(--primary)' : 'var(--border-color)'}`,
                        cursor: isEditingThis ? 'default' : 'pointer'
                      }}
                    >
                      <span
                        style={{
                          width: 18,
                          textAlign: 'center',
                          fontSize: '0.68rem',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                          color: isActive ? 'var(--primary)' : 'var(--text-dim)',
                          flexShrink: 0
                        }}
                      >
                        {isActive ? '▶' : realIdx + 1}
                      </span>
                      <img
                        src={`https://img.youtube.com/vi/${item.videoId}/mqdefault.jpg`}
                        alt={item.title}
                        style={{ width: 60, height: 34, objectFit: 'cover', borderRadius: 5, flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {isEditingThis ? (
                          <input
                            type="text"
                            value={editingTitleValue}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setEditingTitleValue(e.target.value)}
                            onBlur={commitRenameItem}
                            onFocus={(e) => e.currentTarget.select()}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRenameItem();
                              if (e.key === 'Escape') cancelRenameItem();
                            }}
                            autoFocus
                            style={{
                              width: '100%',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              padding: '2px 5px',
                              borderRadius: 5,
                              border: '1px solid var(--primary)',
                              background: 'var(--bg-surface)',
                              color: 'var(--text-main)',
                              outline: 'none'
                            }}
                          />
                        ) : (
                          <div style={{ fontSize: '0.77rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.title}
                          </div>
                        )}
                        <div style={{ fontSize: '0.66rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                          {item.videoId}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            if (isEditingThis) e.preventDefault();
                          }}
                          onClick={() => (isEditingThis ? commitRenameItem() : startRenameItem(item, 'list'))}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: isEditingThis ? 'var(--primary)' : 'var(--text-dim)',
                            cursor: 'pointer',
                            padding: 2
                          }}
                          title={isEditingThis ? 'Save Title' : 'Rename Title'}
                        >
                          {isEditingThis ? <Check size={12} /> : <Edit3 size={11} />}
                        </button>
                        {videoQueue.length > 1 && (
                          <>
                            <button
                              type="button"
                              disabled={realIdx === 0}
                              onClick={() => handleMoveQueueItem(realIdx, -1)}
                              style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: realIdx === 0 ? 'default' : 'pointer', opacity: realIdx === 0 ? 0.3 : 0.85, padding: 2 }}
                              title="Move Up"
                            >
                              <ArrowUp size={11} />
                            </button>
                            <button
                              type="button"
                              disabled={realIdx === videoQueue.length - 1}
                              onClick={() => handleMoveQueueItem(realIdx, 1)}
                              style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: realIdx === videoQueue.length - 1 ? 'default' : 'pointer', opacity: realIdx === videoQueue.length - 1 ? 0.3 : 0.85, padding: 2 }}
                              title="Move Down"
                            >
                              <ArrowDown size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveFromQueue(realIdx)}
                              style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: 2 }}
                              title="Remove Video"
                            >
                              <Trash2 size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleAddToQueue}
              style={{ padding: 10, borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}
            >
              <input
                type="text"
                value={newQueueUrl}
                onChange={(e) => {
                  setNewQueueUrl(e.target.value);
                  if (addQueueError) setAddQueueError(null);
                }}
                placeholder="Paste YouTube video or playlist URL..."
                style={{
                  padding: '6px 9px',
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-main)',
                  color: 'var(--text-main)',
                  fontSize: '0.76rem',
                  outline: 'none'
                }}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  value={newQueueTitle}
                  onChange={(e) => setNewQueueTitle(e.target.value)}
                  placeholder="Optional title..."
                  style={{
                    flex: 1,
                    padding: '6px 9px',
                    borderRadius: 8,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-main)',
                    fontSize: '0.76rem',
                    outline: 'none'
                  }}
                />
                <button
                  type="submit"
                  disabled={isAddingPlaylist}
                  className="btn-primary"
                  style={{ padding: '6px 10px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: 4, opacity: isAddingPlaylist ? 0.7 : 1 }}
                >
                  <Plus size={13} /> {isAddingPlaylist ? 'Loading...' : 'Add'}
                </button>
              </div>
              {addQueueError && (
                <div style={{ fontSize: '0.7rem', color: '#f87171', paddingLeft: 2 }}>
                  {addQueueError}
                </div>
              )}
            </form>
          </aside>
        )}
      </div>
    </div>
  );
};
