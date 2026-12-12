export type Lang = 'ar' | 'en';

export type ToolCategory =
  | 'all'
  | 'pdf-organize'
  | 'to-pdf'
  | 'from-pdf'
  | 'office-data'
  | 'image-studio'
  | 'archive-utils';

export type ToolId =
  | 'merge-pdf'
  | 'split-pdf'
  | 'organize-pdf'
  | 'rotate-pdf'
  | 'extract-pages'
  | 'compress-pdf'
  | 'resize-pdf'
  | 'page-numbers'
  | 'watermark-pdf'
  | 'sign-pdf'
  | 'metadata-pdf'
  | 'compare-pdf'
  | 'images-to-pdf'
  | 'word-to-pdf'
  | 'excel-to-pdf'
  | 'markup-to-pdf'
  | 'data-to-pdf'
  | 'pdf-to-images'
  | 'pdf-to-word'
  | 'pdf-to-text'
  | 'pdf-to-html'
  | 'pdf-to-excel'
  | 'inspect-pdf'
  | 'spreadsheet-converter'
  | 'document-converter'
  | 'data-converter'
  | 'image-converter'
  | 'image-compressor'
  | 'zip-manager'
  | 'qr-generator';

export interface ToolDefinition {
  id: ToolId;
  category: Exclude<ToolCategory, 'all'>;
  name: { ar: string; en: string };
  description: { ar: string; en: string };
  icon: string;
  accent: string; // tailwind bg/text classes
  accept: string;
  multiple: boolean;
  formats: string[];
  badge?: 'PRO' | 'NEW' | 'VISUAL';
  keywords: string[];
  allowDirectInput?: boolean;
}

export interface OutputFile {
  id: string;
  name: string;
  blob: Blob;
  url: string;
  size: number;
  originalSize?: number;
  toolId: ToolId;
  toolName: { ar: string; en: string };
  createdAt: Date;
  mimeType: string;
}

export interface PdfPagePreview {
  pageNumber: number; // 1-based original page index
  dataUrl: string;
  rotation: number; // added rotation in degrees (0, 90, 180, 270)
  deleted: boolean;
  width: number;
  height: number;
}
