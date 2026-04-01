import fs from 'fs';
import path from 'path';

export interface SavedUpload {
  uploadsDir: string;
  savedName: string;
  savedPath: string;
}

interface CleanupOptions {
  baseDir?: string;
  maxAgeMs?: number;
}

export function getUploadsDir(baseDir: string = process.cwd()): string {
  return path.resolve(baseDir, 'uploads');
}

export function ensureUploadsDir(baseDir: string = process.cwd()): string {
  const uploadsDir = getUploadsDir(baseDir);
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  return uploadsDir;
}

export function sanitizeFileName(fileName: string): string {
  return String(fileName || 'file.bin').replace(/[^a-zA-Z0-9.\-_]/g, '_');
}

export function saveBufferToUploads(buffer: Buffer, fileName: string, baseDir: string = process.cwd()): SavedUpload {
  const uploadsDir = ensureUploadsDir(baseDir);
  const savedName = `${Date.now()}_${sanitizeFileName(fileName)}`;
  const savedPath = path.join(uploadsDir, savedName);
  fs.writeFileSync(savedPath, buffer);
  return { uploadsDir, savedName, savedPath };
}

export function cleanupOldFiles(options: CleanupOptions = {}): { deleted: number; exists: boolean } {
  const uploadsDir = getUploadsDir(options.baseDir || process.cwd());
  if (!fs.existsSync(uploadsDir)) return { deleted: 0, exists: false };

  const now = Date.now();
  const maxAgeMs = options.maxAgeMs || (7 * 24 * 60 * 60 * 1000);
  let deleted = 0;

  for (const file of fs.readdirSync(uploadsDir)) {
    const fullPath = path.join(uploadsDir, file);
    try {
      const age = now - fs.statSync(fullPath).mtime.getTime();
      if (age > maxAgeMs) {
        fs.unlinkSync(fullPath);
        deleted++;
      }
    } catch {
      // Ignore per-file cleanup errors.
    }
  }

  return { deleted, exists: true };
}

