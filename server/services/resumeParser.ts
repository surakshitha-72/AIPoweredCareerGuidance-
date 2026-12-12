import { GoogleGenAI } from '@google/genai';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { getConfig, resolveGeminiApiKey } from '../config.ts';

export type ExtractionMethod = 'pdf-parse' | 'mammoth-docx' | 'ocr';

export class ResumeExtractionError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 422) {
    super(message);
    this.statusCode = statusCode;
  }
}

const SECTION_CHECKS: Array<{ label: string; keywords: string[] }> = [
  {
    label: 'Academic / Education',
    keywords: ['education', 'b.tech', 'b.e', 'bachelor', 'university', 'cgpa', 'gpa', 'percentage'],
  },
  {
    label: 'Technical Skills',
    keywords: ['skills', 'technologies', 'python', 'java', 'javascript', 'sql'],
  },
  {
    label: 'Projects',
    keywords: ['project', 'built', 'developed', 'implemented', 'engineered'],
  },
  {
    label: 'Experience / Internships',
    keywords: ['experience', 'intern', 'internship', 'employment', 'work history'],
  },
  {
    label: 'Certifications',
    keywords: ['certification', 'certified', 'certificate', 'coursera', 'aws', 'google cloud'],
  },
  {
    label: 'Achievements / Participation',
    keywords: ['achievement', 'hackathon', 'award', 'workshop', 'competition'],
  },
];

export function detectMissingSections(rawText: string): string[] {
  const lower = (rawText || '').toLowerCase();
  const missing: string[] = [];
  for (const check of SECTION_CHECKS) {
    if (!check.keywords.some((kw) => lower.includes(kw))) {
      missing.push(check.label);
    }
  }
  return missing;
}

async function extractPdfText(content: Buffer): Promise<string> {
  const parser = new PDFParse({ data: new Uint8Array(content) });
  try {
    const result = await parser.getText();
    if (Array.isArray(result.pages) && result.pages.length > 0) {
      const joined = result.pages
        .map((p) => (p.text || '').trim())
        .filter(Boolean)
        .join('\n\n')
        .trim();
      if (joined) return joined;
    }
    return (result.text || '')
      .replace(/--\s*\d+\s+of\s+\d+\s*--/g, '')
      .trim();
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

async function extractPdfWithGeminiOcr(content: Buffer): Promise<string> {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    throw new ResumeExtractionError(
      'Gemini OCR fallback was requested for a scanned PDF, but GEMINI_API_KEY is not configured on the server.',
      422,
    );
  }

  const cfg = getConfig();
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const response = await ai.models.generateContent({
      model: cfg.geminiModel,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: content.toString('base64'),
            },
          },
          {
            text: 'Extract all readable text verbatim from this resume PDF in clean plain text preserving section headings and bullet points. Do not invent or summarize anything.',
          },
        ],
      },
    });
    return (response.text || '').trim();
  } catch (err) {
    if (err instanceof ResumeExtractionError) throw err;
    const msg = err instanceof Error ? err.message : 'Unknown error';
    throw new ResumeExtractionError(
      `Gemini OCR fallback failed while reading this PDF: ${msg}`,
      502,
    );
  }
}

async function extractDocxText(content: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer: content });
    return (result.value || '').trim();
  } catch {
    throw new ResumeExtractionError(
      'Unable to read this DOCX file. It may be corrupted or password-protected.',
      422,
    );
  }
}

export async function parseResumeBytes(
  content: Buffer,
  fileType: 'pdf' | 'docx',
  ocrEnabled = false,
): Promise<{ rawText: string; method: ExtractionMethod; missingSections: string[] }> {
  let rawText = '';
  let method: ExtractionMethod;

  if (fileType === 'docx') {
    rawText = await extractDocxText(content);
    method = 'mammoth-docx';
    if (rawText.trim().length < 20) {
      throw new ResumeExtractionError(
        'No readable text was found inside this DOCX file. Please verify the file is not empty.',
        422,
      );
    }
  } else if (fileType === 'pdf') {
    let pdfParseError: Error | null = null;
    try {
      rawText = await extractPdfText(content);
    } catch (err) {
      pdfParseError = err instanceof Error ? err : new Error(String(err));
      if (/password/i.test(pdfParseError.message)) {
        throw new ResumeExtractionError(
          'This PDF is password-protected. Please remove the password and upload it again.',
          422,
        );
      }
      if (!ocrEnabled) {
        throw new ResumeExtractionError(
          'Unable to parse this PDF file. It may be corrupted, encrypted, or use an unsupported PDF format.',
          422,
        );
      }
    }

    method = 'pdf-parse';
    if ((pdfParseError || rawText.trim().length < 80) && ocrEnabled) {
      const cfg = getConfig();
      if (!cfg.developmentMode && resolveGeminiApiKey()) {
        const ocrText = await extractPdfWithGeminiOcr(content);
        if (ocrText.trim().length > rawText.trim().length) {
          rawText = ocrText;
          method = 'ocr';
        }
      } else if (rawText.trim().length < 5) {
        throw new ResumeExtractionError(
          'No selectable text layer was found in this scanned PDF. In local mode without GEMINI_API_KEY, please upload a text-selectable PDF or DOCX resume.',
          422,
        );
      }
    }

    if (rawText.trim().length < 5) {
      if (!ocrEnabled) {
        throw new ResumeExtractionError(
          'No selectable text was found in this PDF. It appears to be a scanned or image-only PDF—enable "Gemini OCR fallback for scanned image PDFs" and try extracting again.',
          422,
        );
      }
      throw new ResumeExtractionError(
        'No readable text could be extracted from this PDF, even with Gemini OCR. Please verify the file is not blank or corrupted.',
        422,
      );
    }
  } else {
    throw new ResumeExtractionError(`Unsupported file type: ${String(fileType)}`, 400);
  }

  const missingSections = detectMissingSections(rawText);
  return { rawText, method, missingSections };
}
