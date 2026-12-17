import axios from 'axios';
import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';
import { ParseResult } from './types';
import { assertSafeUrlSyntax, guardedAxiosOptions } from '../core/netGuard';

const TEXT_LIMIT = 8000;

/** Fetch a public web page as text. Refuses private/loopback targets (SSRF guard). */
export async function fetchPublicHtml(url: string): Promise<string> {
  assertSafeUrlSyntax(url);
  const response = await axios.get<string>(url, {
    timeout: 15000,
    responseType: 'text',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CustomAIBot/1.0)' },
    maxContentLength: 5 * 1024 * 1024,
    ...guardedAxiosOptions()
  });
  return response.data;
}

export async function parseWebPage(url: string): Promise<ParseResult> {
  const html = await fetchPublicHtml(url);
  const dom = new JSDOM(html, { url });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  let text = article?.textContent?.trim() || '';

  if (!text) {
    text = dom.window.document.body?.textContent?.replace(/\s+/g, ' ').trim() || '';
  }

  const clipped = text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT)}...\n\n[tekst przycięty, oryginał: ~${text.length} znaków]` : text;

  return {
    text: clipped,
    source: 'web',
    length: clipped.length,
    meta: { title: article?.title || '', url }
  };
}
