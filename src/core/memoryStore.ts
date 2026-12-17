import fs from 'fs';
import path from 'path';

export interface MemoryEntry {
  id: string;
  text: string;
  source: 'user' | 'assistant';
  createdAt: number;
}

interface MemoryStoreData {
  entries: MemoryEntry[];
}

export interface MemoryStore {
  save(entry: Omit<MemoryEntry, 'createdAt'>): MemoryEntry;
  getAll(): MemoryEntry[];
  getRecent(limit?: number): MemoryEntry[];
  remove(id: string): boolean;
  clear(): void;
  count(): number;
}

export function createMemoryStore(storePath: string = 'memorystore.json'): MemoryStore {
  const filePath = path.resolve(process.cwd(), storePath);

  function load(): MemoryStoreData {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as MemoryStoreData;
    } catch {
      return { entries: [] };
    }
  }

  function persist(data: MemoryStoreData): void {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  function save(entry: Omit<MemoryEntry, 'createdAt'>): MemoryEntry {
    const data = load();
    const full: MemoryEntry = { ...entry, createdAt: Date.now() };
    data.entries.unshift(full); // новые сверху
    persist(data);
    return full;
  }

  function getAll(): MemoryEntry[] {
    return load().entries;
  }

  function getRecent(limit = 10): MemoryEntry[] {
    return load().entries.slice(0, limit);
  }

  function remove(id: string): boolean {
    const data = load();
    const before = data.entries.length;
    data.entries = data.entries.filter(e => e.id !== id);
    if (data.entries.length !== before) {
      persist(data);
      return true;
    }
    return false;
  }

  function clear(): void {
    persist({ entries: [] });
  }

  function count(): number {
    return load().entries.length;
  }

  return { save, getAll, getRecent, remove, clear, count };
}

