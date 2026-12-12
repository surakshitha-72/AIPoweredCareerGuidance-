declare module 'pdf-parse' {
  export interface PdfPageResult {
    num: number;
    text: string;
  }
  export interface PdfTextResult {
    text: string;
    total: number;
    pages?: PdfPageResult[];
  }
  export class PDFParse {
    constructor(options: { data: Uint8Array | Buffer });
    getText(): Promise<PdfTextResult>;
    destroy(): Promise<void>;
  }
}
