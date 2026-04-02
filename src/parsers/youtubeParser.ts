import { ParseResult } from './types';

const LANG_PRIORITY = ['pl', 'ru', 'en'];

function extractVideoId(url: string): string | null {
  const patterns = [
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /\/shorts\/([A-Za-z0-9_-]{11})/,
    /\/embed\/([A-Za-z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

export async function parseYoutube(url: string): Promise<ParseResult> {
  const { YoutubeTranscript } = require('youtube-transcript');

  const videoId = extractVideoId(url);
  if (!videoId) {
    return { text: '', source: 'youtube', length: 0, error: 'Nie można wyodrębnić ID wideo z URL.' };
  }

  for (const lang of LANG_PRIORITY) {
    try {
      const segments: Array<{ text: string }> = await YoutubeTranscript.fetchTranscript(videoId, { lang });
      const text = segments.map((s) => s.text).join(' ').trim();
      if (text) {
        return {
          text,
          source: 'youtube',
          length: text.length,
          meta: { language: lang, videoId }
        };
      }
    } catch {
      // try next language
    }
  }

  return { text: '', source: 'youtube', length: 0, error: 'Brak transkryptu dla tego wideo.' };
}
