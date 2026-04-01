import axios from 'axios';
import { CORE_MESSAGES } from '../config/prompts';

interface SearchOptions {
  apiKey?: string;
  timeout?: number;
  country?: string;
  count?: number;
}

interface BraveResult {
  title: string;
  url: string;
  description?: string;
}

interface BraveResponse {
  web?: {
    results?: BraveResult[];
  };
}

export async function searchBrave(query: string, options: SearchOptions = {}): Promise<string> {
  const apiKey = options.apiKey || process.env.BRAVE_API_KEY;
  const timeout = Number(options.timeout || 20000);
  const country = (options.country || 'PL').toUpperCase();

  if (!apiKey) throw new Error('BRAVE_API_KEY not set');

  const response = await axios.get<BraveResponse>('https://api.search.brave.com/res/v1/web/search', {
    params: {
      q: query,
      count: options.count || 5,
      country
    },
    headers: {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip',
      'X-Subscription-Token': apiKey
    },
    timeout
  });

  const results = response.data.web?.results || [];
  if (!results.length) return CORE_MESSAGES.SEARCH_NO_RESULTS;

  return results
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.description || ''}`)
    .join('\n\n');
}
