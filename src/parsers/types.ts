export interface ParseResult {
  text: string;
  source: 'ocr' | 'pdf' | 'docx' | 'web' | 'youtube' | 'direct';
  length: number;
  error?: string;
  meta?: Record<string, unknown>;
}

export interface OGResult {
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
  url: string;
  error?: string;
}
