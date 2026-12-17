import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

const pdfParseModule: any = require('pdf-parse');
const pdf = pdfParseModule.default || pdfParseModule;
const { createWorker } = require('tesseract.js');
const pdf2pic: any = require('pdf2pic');

interface ExtractPdfOptions {
  savedPath?: string;
  uploadsDir?: string;
  minLength?: number;
}

interface Pdf2PicResult {
  path: string;
}

interface PythonRenderResult {
  pages?: string[];
  error?: string;
}

function isGraphicsMagickMissing(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error || '');
  return /graphicsmagick|imagemagick|\bgm\b|\bconvert\b|can't be found|could not execute/i.test(message);
}

function getPdfOcrUnavailableMessage(): string {
  return 'The PDF looks like a scan without a text layer. OCR on PDFs needs Python 3 + PyMuPDF or an installed GraphicsMagick/ImageMagick.';
}

function getPythonCandidates(): string[] {
  const candidates = [
    process.env.PYTHON_PDF_RENDERER,
    process.env.PYTHON,
    'python',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python312', 'python.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python311', 'python.exe')
  ].filter((value): value is string => Boolean(value));

  return [...new Set(candidates)];
}

function renderPdfPagesWithPython(pdfPath: string, outputDir: string): string[] {
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'render_pdf_pages.py');
  if (!fs.existsSync(scriptPath)) {
    throw new Error('Python PDF renderer script not found');
  }

  const prefix = `page_${Date.now()}`;
  let lastError = 'Python renderer unavailable';

  for (const pythonPath of getPythonCandidates()) {
    const result = spawnSync(pythonPath, [scriptPath, pdfPath, outputDir, prefix], {
      cwd: process.cwd(),
      encoding: 'utf-8',
      timeout: 120000,
      windowsHide: true
    });

    if (result.error) {
      lastError = result.error.message;
      continue;
    }

    const stdout = String(result.stdout || '').trim();
    const stderr = String(result.stderr || '').trim();

    if (result.status !== 0) {
      lastError = stderr || stdout || `Python renderer exited with code ${result.status}`;
      continue;
    }

    try {
      const payload = JSON.parse(stdout) as PythonRenderResult;
      if (payload.error) {
        lastError = payload.error;
        continue;
      }

      if (Array.isArray(payload.pages) && payload.pages.length > 0) {
        return payload.pages;
      }

      lastError = 'Python renderer returned no pages';
    } catch {
      lastError = stdout || stderr || 'Failed to parse Python renderer output';
    }
  }

  throw new Error(lastError);
}

export async function recognizeImageText(imagePath: string, lang: string = 'rus+eng+pol'): Promise<string> {
  const worker = await createWorker(lang);
  try {
    const result = await worker.recognize(imagePath);
    return result?.data?.text || '';
  } finally {
    await worker.terminate();
  }
}

export async function extractPdfText(buffer: Buffer, options: ExtractPdfOptions = {}): Promise<string> {
  const savedPath = options.savedPath;
  const uploadsDir = options.uploadsDir || (savedPath ? path.dirname(savedPath) : process.cwd());
  const minLength = options.minLength || 100;
  let extractedText = '';

  try {
    const data = await pdf(buffer);
    extractedText = data?.text || '';
  } catch {
    // OCR fallback below.
  }

  if (extractedText.length >= minLength || !savedPath) {
    return extractedText;
  }

  let pages: Pdf2PicResult[] = [];
  try {
    pages = renderPdfPagesWithPython(savedPath, uploadsDir).map((pagePath) => ({ path: pagePath }));
  } catch (error) {
    const convert = pdf2pic.fromPath(savedPath, {
      density: 200,
      saveFilename: `page_${Date.now()}`,
      savePath: uploadsDir,
      format: 'png',
      width: 2000
    });

    try {
      pages = await convert.bulk(-1);
    } catch (gmError) {
      if (extractedText.trim().length > 0 && isGraphicsMagickMissing(gmError)) {
        return extractedText;
      }

      if (isGraphicsMagickMissing(gmError)) {
        throw new Error(getPdfOcrUnavailableMessage());
      }

      throw gmError;
    }
  }

  const worker = await createWorker('rus+eng+pol');

  try {
    let ocrText = '';
    for (const page of pages) {
      const result = await worker.recognize(page.path);
      ocrText += `${result?.data?.text || ''}\n`;
      try { fs.unlinkSync(page.path); } catch {}
    }
    extractedText = ocrText;
  } finally {
    await worker.terminate();
  }

  return extractedText;
}

export async function extractDocText(buffer: Buffer, fileName: string): Promise<string> {
  const ext = path.extname(fileName).toLowerCase();

  if (ext === '.docx') {
    const mammoth: any = require('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').trim();
  }

  if (ext === '.doc') {
    const WordExtractor: any = require('word-extractor');
    const tmpPath = path.join(os.tmpdir(), `doc_${Date.now()}_${path.basename(fileName)}`);
    fs.writeFileSync(tmpPath, buffer);
    try {
      const extractor = new WordExtractor();
      const doc = await extractor.extract(tmpPath);
      return (doc.getBody() || '').trim();
    } finally {
      try { fs.unlinkSync(tmpPath); } catch {}
    }
  }

  throw new Error(`Unsupported document format: ${ext}`);
}

