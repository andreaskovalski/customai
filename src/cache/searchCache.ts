import NodeCache from 'node-cache';
import md5 from 'md5';
import { searchBrave } from '../core/search';

interface SearchOptions {
  apiKey?: string;
  timeout?: number;
  country?: string;
  count?: number;
}

const cache = new NodeCache({ stdTTL: 86400, checkperiod: 3600 });

export async function cachedBraveSearch(query: string, options: SearchOptions = {}): Promise<string> {
  const key = md5(query.trim().toLowerCase());
  const cached = cache.get<string>(key);
  if (cached !== undefined) return cached;

  const result = await searchBrave(query, options);
  cache.set(key, result);
  return result;
}
