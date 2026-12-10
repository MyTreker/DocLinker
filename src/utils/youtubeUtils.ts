export interface YtBookmark {
  id: string;
  time: number;
  label: string;
}

export interface YtQueueItem {
  id?: string;
  videoId: string;
  url?: string;
  title: string;
}

export interface YtData {
  type: 'video' | 'playlist';
  videoId: string;
  playlistId: string;
  url: string;
  title: string;
  notes: string;
  bookmarks: YtBookmark[];
  videoList?: string[];
  queue?: YtQueueItem[];
}

/**
 * Extract YouTube Video ID from any URL or raw ID string
 */
export function extractYouTubeVideoId(input: string): string | null {
  if (!input) return null;
  const str = input.trim().replace(/^["'<>\s]+|["'<>\s]+$/g, '');

  // Raw 11-character video ID match
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
    return str;
  }

  // YouTube Shorts / Live / Embed URL formats (including youtube-nocookie.com)
  const pathMatch = str.match(/youtube(?:-nocookie)?\.com\/(?:shorts|live|embed|v)\/([a-zA-Z0-9_-]{11})/i);
  if (pathMatch && pathMatch[1]) {
    return pathMatch[1];
  }

  // standard watch URL: youtube.com/watch?v=ID or youtu.be/ID
  const watchMatch = str.match(/(?:youtube(?:-nocookie)?\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
  if (watchMatch && watchMatch[1]) {
    return watchMatch[1];
  }

  return null;
}

/**
 * Extract YouTube Playlist ID from any URL or raw ID string
 */
export function extractYouTubePlaylistId(input: string): string | null {
  if (!input) return null;
  const str = input.trim();

  // Raw playlist ID match (starts with PL, OL, RD, etc.)
  if (/^[a-zA-Z0-9_-]{12,48}$/.test(str) && !str.includes('/') && !str.includes('?')) {
    return str;
  }

  const listMatch = str.match(/[?&]list=([^#&?]+)/i);
  if (listMatch && listMatch[1]) {
    return listMatch[1];
  }

  return null;
}

/**
 * Parse timestamp parameter from YouTube link (e.g. ?t=120 or &t=2m30s)
 */
export function extractYouTubeTimestamp(url: string): number {
  if (!url) return 0;
  const tMatch = url.match(/[?&]t=([0-9a-z]+)/i);
  if (!tMatch || !tMatch[1]) return 0;

  const tVal = tMatch[1];

  // Numerical seconds
  if (/^\d+$/.test(tVal)) {
    return parseInt(tVal, 10);
  }

  // Format 1h2m30s
  let total = 0;
  const hMatch = tVal.match(/(\d+)h/i);
  const mMatch = tVal.match(/(\d+)m/i);
  const sMatch = tVal.match(/(\d+)s/i);

  if (hMatch) total += parseInt(hMatch[1], 10) * 3600;
  if (mMatch) total += parseInt(mMatch[1], 10) * 60;
  if (sMatch) total += parseInt(sMatch[1], 10);

  return total;
}

/**
 * Parse .yt unified YouTube file content (Supports raw URL string or structured JSON)
 */
export function parseYtContent(rawContent: string, defaultName = 'YouTube Note'): YtData {
  if (!rawContent || !rawContent.trim()) {
    return {
      type: 'video',
      videoId: '',
      playlistId: '',
      url: '',
      title: defaultName,
      notes: '',
      bookmarks: [],
      videoList: [],
      queue: []
    };
  }

  const trimmed = rawContent.trim();

  // Try parsing structured JSON format
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const rawQueue = Array.isArray(parsed.videos)
        ? parsed.videos
        : Array.isArray(parsed.queue)
          ? parsed.queue
          : [];
      const queue: YtQueueItem[] = rawQueue
        .map((q: any, idx: number) => {
          const vid = extractYouTubeVideoId(q?.videoId || q?.url || '') || q?.videoId || '';
          return vid
            ? {
                id: typeof q?.id === 'string' && q.id ? q.id : undefined,
                videoId: vid,
                url: typeof q?.url === 'string' && q.url ? q.url : `https://www.youtube.com/watch?v=${vid}`,
                title: q?.title || `Video #${idx + 1}`
              }
            : null;
        })
        .filter(Boolean) as YtQueueItem[];

      const url = parsed.url || parsed.link || queue[0]?.url || '';
      const videoId = parsed.videoId || extractYouTubeVideoId(url) || queue[0]?.videoId || '';
      const playlistId = parsed.playlistId || extractYouTubePlaylistId(url) || '';
      const type = parsed.type || (playlistId && !videoId ? 'playlist' : 'video');

      return {
        type,
        videoId,
        playlistId,
        url: url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : ''),
        title: parsed.title || queue[0]?.title || defaultName,
        notes: parsed.notes || '',
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        videoList: Array.isArray(parsed.videoList) ? parsed.videoList : queue.map((q) => q.videoId),
        queue
      };
    } catch (e) {}
  }

  // Fallback: Raw URL string or markdown-like .yt format
  const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
  let url = '';
  let title = defaultName;
  const bookmarks: YtBookmark[] = [];
  const queue: YtQueueItem[] = [];
  let section: 'root' | 'queue' | 'other' = 'root';

  for (const line of lines) {
    if (/^##\s+(?:queue|videos)\b/i.test(line)) {
      section = 'queue';
      continue;
    }
    if (line.startsWith('## ')) {
      section = 'other';
      continue;
    }

    if (section === 'queue') {
      const cleanLine = line.replace(/^[-*]\s+/, '').trim();
      const pipeIdx = cleanLine.indexOf('|');
      const rawItemUrl = (pipeIdx >= 0 ? cleanLine.slice(0, pipeIdx) : cleanLine).trim();
      const rawItemTitle = pipeIdx >= 0 ? cleanLine.slice(pipeIdx + 1).trim() : '';
      const vid = extractYouTubeVideoId(rawItemUrl);
      if (vid) {
        queue.push({
          videoId: vid,
          title: rawItemTitle || `Video #${queue.length + 1}`
        });
        if (!url) {
          url = `https://www.youtube.com/watch?v=${vid}`;
        }
      }
      continue;
    }

    if (line.startsWith('http://') || line.startsWith('https://') || (!line.startsWith('-') && (line.includes('youtube.com') || line.includes('youtu.be')))) {
      if (!url) {
        url = line;
      }
    } else if (line.startsWith('#')) {
      title = line.replace(/^#+\s*/, '');
    } else {
      // Parse timestamp bookmark format e.g. "01:45 Key moment"
      const tsMatch = line.match(/^(\d{1,2}:\d{2}(?::\d{2})?|\d+s?)\s*[-:]?\s*(.*)$/i);
      if (tsMatch) {
        const timeStr = tsMatch[1];
        const label = tsMatch[2] || `Bookmark at ${timeStr}`;
        let secs = 0;
        if (timeStr.includes(':')) {
          const parts = timeStr.split(':').map(Number);
          if (parts.length === 2) secs = parts[0] * 60 + parts[1];
          if (parts.length === 3) secs = parts[0] * 3600 + parts[1] * 60 + parts[2];
        } else {
          secs = parseInt(timeStr.replace('s', ''), 10) || 0;
        }
        bookmarks.push({
          id: `bm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          time: secs,
          label
        });
      }
    }
  }

  const videoId = extractYouTubeVideoId(url) || extractYouTubeVideoId(trimmed) || '';
  const playlistId = extractYouTubePlaylistId(url) || extractYouTubePlaylistId(trimmed) || '';
  const isPlaylist = Boolean(playlistId && (url.includes('list=') || url.includes('playlist')));

  return {
    type: isPlaylist ? 'playlist' : 'video',
    videoId,
    playlistId,
    url: url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : playlistId ? `https://www.youtube.com/playlist?list=${playlistId}` : ''),
    title: queue[0]?.title && title === defaultName ? queue[0].title : title,
    notes: '',
    bookmarks,
    videoList: queue.map((q) => q.videoId),
    queue
  };
}
