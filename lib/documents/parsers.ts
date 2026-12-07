import type { SourceType } from '../../types/workspace';
import {
  ALLOWED_SOURCE_EXTENSIONS,
  ALLOWED_SOURCE_MIME_TYPES,
  MAX_SOURCE_FILE_BYTES,
} from '../validation/schemas';
import { normalizeText } from './chunking';

export interface ParsedDocument {
  text: string;
  pages?: Array<{ pageNumber: number; text: string }>;
  pageCount: number | null;
  sourceType: SourceType;
}

export interface DocumentParser {
  supports(mimeType: string, fileName: string): boolean;
  extract(input: ArrayBuffer): Promise<ParsedDocument>;
}

export function sanitizeFilename(rawName: string): string {
  const baseName = rawName.split(/[/\\]/).pop() || 'documento';
  const cleaned = baseName
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^\.+/, '');
  return cleaned.slice(0, 120) || 'documento';
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function validateSourceUpload(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  maxBytes?: number;
}): { ok: true; sourceType: SourceType; safeName: string } | { ok: false; error: string; unsupported?: boolean } {
  const maxBytes = params.maxBytes ?? MAX_SOURCE_FILE_BYTES;
  const safeName = sanitizeFilename(params.fileName);
  const ext = getFileExtension(safeName);

  if (!Number.isSafeInteger(params.sizeBytes) || params.sizeBytes <= 0) {
    return { ok: false, error: 'O ficheiro está vazio.' };
  }

  if (params.sizeBytes > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      ok: false,
      error: `O ficheiro excede o limite máximo de ${mb} MB.`,
    };
  }

  if (!ALLOWED_SOURCE_EXTENSIONS.includes(ext as (typeof ALLOWED_SOURCE_EXTENSIONS)[number])) {
    return {
      ok: false,
      unsupported: true,
      error: `Formato ".${ext || 'desconhecido'}" não suportado. Utiliza PDF, TXT ou Markdown.`,
    };
  }

  if (params.mimeType && !ALLOWED_SOURCE_MIME_TYPES.has(params.mimeType.toLowerCase())) {
    // Allow octet-stream only if extension matched cleanly
    if (params.mimeType.toLowerCase() !== 'application/octet-stream') {
      return {
        ok: false,
        unsupported: true,
        error: `Tipo MIME "${params.mimeType}" não suportado.`,
      };
    }
  }

  const mimeType = params.mimeType.toLowerCase();
  if (mimeType && mimeType !== 'application/octet-stream') {
    const matchesExtension = ext === 'pdf'
      ? mimeType === 'application/pdf'
      : ext === 'txt'
        ? mimeType === 'text/plain'
        : ['text/plain', 'text/markdown', 'text/x-markdown'].includes(mimeType);
    if (!matchesExtension) {
      return { ok: false, unsupported: true, error: 'O tipo do ficheiro não corresponde à sua extensão.' };
    }
  }

  return {
    ok: true,
    sourceType: ext as SourceType,
    safeName,
  };
}

class TextAndMarkdownParser implements DocumentParser {
  supports(mimeType: string, fileName: string): boolean {
    const ext = getFileExtension(fileName);
    return (
      ext === 'txt' ||
      ext === 'md' ||
      mimeType === 'text/plain' ||
      mimeType === 'text/markdown' ||
      mimeType === 'text/x-markdown'
    );
  }

  async extract(input: ArrayBuffer, ext: 'txt' | 'md' = 'txt'): Promise<ParsedDocument> {
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(input);
    const text = normalizeText(decoded);
    return {
      text,
      pageCount: 1,
      sourceType: ext,
    };
  }
}

class PdfParser implements DocumentParser {
  supports(mimeType: string, fileName: string): boolean {
    const ext = getFileExtension(fileName);
    return ext === 'pdf' || mimeType === 'application/pdf';
  }

  async extract(input: ArrayBuffer): Promise<ParsedDocument> {
    const { extractText } = await import('unpdf');
    const result = await extractText(new Uint8Array(input), { mergePages: false });
    const rawPages = Array.isArray(result.text)
      ? result.text
      : [String(result.text || '')];

    const pages = rawPages
      .map((pageText, index) => ({
        pageNumber: index + 1,
        text: normalizeText(String(pageText || '')),
      }))
      .filter((p) => p.text.length > 0);

    const combined = normalizeText(pages.map((p) => p.text).join('\n\n'));

    return {
      text: combined,
      pages,
      pageCount: result.totalPages || rawPages.length || 1,
      sourceType: 'pdf',
    };
  }
}

const textParser = new TextAndMarkdownParser();
const pdfParser = new PdfParser();

export async function parseDocumentBuffer(params: {
  buffer: ArrayBuffer;
  fileName: string;
  mimeType: string;
}): Promise<ParsedDocument> {
  const ext = getFileExtension(params.fileName);

  if (ext === 'pdf' && pdfParser.supports(params.mimeType, params.fileName)) {
    const parsed = await pdfParser.extract(params.buffer);
    if (!parsed.text || parsed.text.length < 10) {
      throw new Error(
        'Não foi possível extrair texto selecionável deste PDF (OCR não está incluído nesta versão).'
      );
    }
    return parsed;
  }

  if ((ext === 'txt' || ext === 'md') && textParser.supports(params.mimeType, params.fileName)) {
    const type: 'txt' | 'md' = ext === 'md' ? 'md' : 'txt';
    const parsed = await textParser.extract(params.buffer, type);
    if (!parsed.text) {
      throw new Error('O documento de texto não contém conteúdo legível.');
    }
    return parsed;
  }

  throw new Error('Formato de documento não suportado.');
}
