import { ParseResult } from './types';

const TEXT_LIMIT = 8000;

export async function parsePdf(buffer: Buffer): Promise<ParseResult> {
  const pdfParseModule: any = require('pdf-parse');
  const pdf = pdfParseModule.default || pdfParseModule;

  const data = await pdf(buffer);
  const fullText: string = data?.text || '';
  const pages: number = data?.numpages || 1;

  const clipped = fullText.length > TEXT_LIMIT
    ? `${fullText.slice(0, TEXT_LIMIT)}...\n\n[tekst przycięty, oryginał: ${pages} stron]`
    : fullText;

  return {
    text: clipped,
    source: 'pdf',
    length: clipped.length,
    meta: { pages }
  };
}
