import { OGResult } from './types';
import { fetchPublicHtml } from './webParser';

export async function parseOpenGraph(url: string): Promise<OGResult> {
  const ogs: any = require('open-graph-scraper');
  const fn = ogs.default || ogs;

  try {
    const html = await fetchPublicHtml(url);
    const { result, error } = await fn({ html, url, timeout: 10000 });
    if (error) {
      return { url, error: typeof error === 'string' ? error : 'OG fetch error' };
    }
    const imageUrl = Array.isArray(result?.ogImage)
      ? (result.ogImage[0]?.url ?? undefined)
      : (result?.ogImage?.url ?? undefined);
    return {
      title: result?.ogTitle || undefined,
      description: result?.ogDescription || undefined,
      image: imageUrl,
      siteName: result?.ogSiteName || undefined,
      url: result?.requestUrl || url
    };
  } catch (err) {
    return { url, error: err instanceof Error ? err.message : 'OG fetch failed' };
  }
}
