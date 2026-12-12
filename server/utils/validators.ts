import path from 'node:path';

export const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx']);
export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/acrobat',
  'applications/vnd.pdf',
  'text/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
  'application/zip',
]);

export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export class HttpValidationError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function validateSafeId(value: string | undefined, label = 'id'): string {
  if (!value || !SAFE_ID_PATTERN.test(value)) {
    throw new HttpValidationError(400, `Invalid ${label} format.`);
  }
  return value;
}

export function validateUploadMetadata(
  filename: string | undefined,
  mimetype: string | undefined,
  content: Buffer,
  maxBytes: number,
): 'pdf' | 'docx' {
  const cleanFilename = path.basename(filename || '');
  const ext = path.extname(cleanFilename).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new HttpValidationError(
      400,
      'Unsupported file format. Only PDF and DOCX resumes are accepted.',
    );
  }

  const normalizedMime = (mimetype || '').split(';')[0].trim().toLowerCase();
  if (normalizedMime && !ALLOWED_MIME_TYPES.has(normalizedMime)) {
    throw new HttpValidationError(400, 'Unsupported MIME type for uploaded resume.');
  }

  if (content.length === 0) {
    throw new HttpValidationError(
      400,
      'The uploaded file is empty (0 bytes). Please upload a valid PDF or DOCX resume.',
    );
  }

  if (content.length > maxBytes) {
    const maxMb = Math.floor(maxBytes / (1024 * 1024));
    throw new HttpValidationError(
      413,
      `File exceeds the maximum allowed size of ${maxMb} MB.`,
    );
  }

  if (ext === '.pdf') {
    if (!content.subarray(0, 1024).includes('%PDF-')) {
      throw new HttpValidationError(400, 'File header does not match a valid PDF document.');
    }
    return 'pdf';
  }

  // DOCX files are ZIP archives beginning with PK\x03\x04
  if (
    content.length < 4 ||
    content[0] !== 0x50 ||
    content[1] !== 0x4b ||
    content[2] !== 0x03 ||
    content[3] !== 0x04
  ) {
    throw new HttpValidationError(400, 'File header does not match a valid DOCX archive.');
  }
  return 'docx';
}
