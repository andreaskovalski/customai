import { ParseResult } from './types';

export async function parseDocx(buffer: Buffer): Promise<ParseResult> {
  const mammoth: any = require('mammoth');
  const result = await mammoth.extractRawText({ buffer });
  const text: string = (result.value || '').trim();

  return {
    text,
    source: 'docx',
    length: text.length
  };
}
