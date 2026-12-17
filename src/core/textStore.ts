import fs from 'fs';
import path from 'path';

export type TextStoreSource = 'photo' | 'pdf' | 'doc' | 'text';

export interface TextStoreEntry {
  id: string;
  fileName: string;
  text: string;
  source: TextStoreSource;
  createdAt: number;
}

interface TextStoreData {
  entries: Record<string, TextStoreEntry>;
}

export interface TextStore {
  save(entry: Omit<TextStoreEntry, 'createdAt'>): TextStoreEntry;
  get(id: string): TextStoreEntry | undefined;
  getAll(): TextStoreEntry[];
  clear(): void;
  count(): number;
}

const EMPTY_STORE: TextStoreData = { entries: {} };

export function createTextStore(storePath: string = 'textstore.json'): TextStore {
  const filePath = path.resolve(process.cwd(), storePath);

  function load(): TextStoreData {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as TextStoreData;
    } catch {
      return { ...EMPTY_STORE, entries: {} };
    }
  }

  function persist(data: TextStoreData): void {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  function save(entry: Omit<TextStoreEntry, 'createdAt'>): TextStoreEntry {
    const data = load();
    const full: TextStoreEntry = { ...entry, createdAt: Date.now() };
    data.entries[entry.id] = full;
    persist(data);
    return full;
  }

  function get(id: string): TextStoreEntry | undefined {
    return load().entries[id];
  }

  function getAll(): TextStoreEntry[] {
    return Object.values(load().entries).sort((a, b) => b.createdAt - a.createdAt);
  }

  function clear(): void {
    persist({ ...EMPTY_STORE, entries: {} });
  }

  function count(): number {
    return Object.keys(load().entries).length;
  }

  return { save, get, getAll, clear, count };
}

