import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { resolveScopedStorePaths } from '../core/runtimeScope';

dotenv.config({ override: true });

const targetScope = process.env.MIGRATE_SCOPE_KEY || 'default__assistant';
const target = resolveScopedStorePaths(targetScope);

const legacy = {
  contextFile: process.env.CONTEXT_FILE || 'context.json',
  textStoreFile: process.env.TEXT_STORE_FILE || 'textstore.json',
  memoryStoreFile: process.env.MEMORY_STORE_FILE || 'memorystore.json'
};

function copyIfExists(srcRelative: string, dstRelative: string): void {
  const src = path.resolve(process.cwd(), srcRelative);
  const dst = path.resolve(process.cwd(), dstRelative);

  if (!fs.existsSync(src)) {
    console.log(`[skip] missing: ${srcRelative}`);
    return;
  }

  if (fs.existsSync(dst)) {
    console.log(`[skip] target exists: ${dstRelative}`);
    return;
  }

  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  console.log(`[copy] ${srcRelative} -> ${dstRelative}`);
}

console.log(`Migrating legacy stores to scope: ${targetScope}`);
copyIfExists(legacy.contextFile, target.contextFile);
copyIfExists(legacy.textStoreFile, target.textStoreFile);
copyIfExists(legacy.memoryStoreFile, target.memoryStoreFile);
console.log('Done. Legacy files were kept intact.');
