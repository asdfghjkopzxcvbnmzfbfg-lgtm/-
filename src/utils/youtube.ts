export interface ExtractedYouTubeVideo {
  videoId: string;
  startSeconds?: number;
}

function parseYouTubeStartTime(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) {
    const sec = Number(trimmed);
    return sec > 0 ? sec : undefined;
  }
  let total = 0;
  const hMatch = /(\d+)h/.exec(trimmed);
  const mMatch = /(\d+)m/.exec(trimmed);
  const sMatch = /(\d+)s/.exec(trimmed);
  if (hMatch) total += Number(hMatch[1]) * 3600;
  if (mMatch) total += Number(mMatch[1]) * 60;
  if (sMatch) total += Number(sMatch[1]);
  return total > 0 ? total : undefined;
}

const YOUTUBE_URL_REGEX =
  /(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube\.com\/(?:watch\?[^\s<>"']+|shorts\/[A-Za-z0-9_-]{11}[^\s<>"']*|live\/[A-Za-z0-9_-]{11}[^\s<>"']*|embed\/[A-Za-z0-9_-]{11}[^\s<>"']*|v\/[A-Za-z0-9_-]{11}[^\s<>"']*)|youtu\.be\/[A-Za-z0-9_-]{11}[^\s<>"']*)/gi;

function parseSingleYouTubeUrl(rawUrl: string): ExtractedYouTubeVideo | null {
  const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  let urlObj: URL;
  try {
    urlObj = new URL(normalized);
  } catch {
    return null;
  }

  const host = urlObj.hostname.toLowerCase().replace(/^www\./, '');
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    const seg = urlObj.pathname.split('/').filter(Boolean)[0];
    if (seg && /^[A-Za-z0-9_-]{11}$/.test(seg)) {
      videoId = seg;
    }
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const vParam = urlObj.searchParams.get('v');
    if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) {
      videoId = vParam;
    } else {
      const parts = urlObj.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'v') &&
        /^[A-Za-z0-9_-]{11}$/.test(parts[1])
      ) {
        videoId = parts[1];
      }
    }
  }

  if (!videoId) return null;

  const startSeconds =
    parseYouTubeStartTime(urlObj.searchParams.get('t')) ||
    parseYouTubeStartTime(urlObj.searchParams.get('start'));

  return { videoId, startSeconds };
}

export function extractYouTubeVideos(text: string): {
  videos: ExtractedYouTubeVideo[];
  cleanedText: string;
} {
  if (!text) return { videos: [], cleanedText: '' };

  const videos: ExtractedYouTubeVideo[] = [];
  const seenIds = new Set<string>();

  const stripped = text.replace(YOUTUBE_URL_REGEX, (match) => {
    const parsed = parseSingleYouTubeUrl(match);
    if (!parsed) return match;
    if (!seenIds.has(parsed.videoId)) {
      seenIds.add(parsed.videoId);
      videos.push(parsed);
    }
    return ' ';
  });

  const cleanedText = stripped
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { videos, cleanedText };
}
