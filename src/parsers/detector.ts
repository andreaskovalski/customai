import { ParseResult, OGResult } from './types';
import { parseYoutube } from './youtubeParser';
import { parseWebPage } from './webParser';
import { parseOpenGraph } from './ogParser';

const YOUTUBE_RE = /https?:\/\/(www\.)?(youtube\.com|youtu\.be)\S*/i;
const URL_RE = /https?:\/\/\S+/i;
const READ_INTENT_RE = /\b(przeczytaj|podsumuj|streszcz|summarize|read|tldr|tl;dr)\b/i;

function findFirstUrl(text: string): string | null {
  const m = text.match(URL_RE);
  return m ? m[0].replace(/[.,;!?)]+$/, '') : null;
}

function formatOGAsText(og: OGResult): string {
  const parts: string[] = [];
  if (og.title) parts.push(`Tytuł: ${og.title}`);
  if (og.siteName) parts.push(`Serwis: ${og.siteName}`);
  if (og.description) parts.push(`Opis: ${og.description}`);
  parts.push(`URL: ${og.url}`);
  return parts.join('\n');
}

export async function detectAndParse(text: string): Promise<ParseResult> {
  const youtubeMatch = text.match(YOUTUBE_RE);
  if (youtubeMatch) {
    const url = youtubeMatch[0].replace(/[.,;!?)]+$/, '');
    const result = await parseYoutube(url);
    if (result.error || !result.text) {
      return { text: '', source: 'youtube', length: 0, error: result.error };
    }
    return result;
  }

  const url = findFirstUrl(text);
  if (url) {
    const wantsFullRead = READ_INTENT_RE.test(text);
    if (wantsFullRead) {
      return await parseWebPage(url);
    }

    const og: OGResult = await parseOpenGraph(url);
    if (!og.error && (og.title || og.description)) {
      const ogText = formatOGAsText(og);
      return {
        text: ogText,
        source: 'web',
        length: ogText.length,
        meta: { preview: true, url }
      };
    }

    // OG failed — fall through to direct
  }

  return { text, source: 'direct', length: text.length };
}
