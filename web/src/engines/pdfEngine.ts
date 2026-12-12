import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import * as XLSX from 'xlsx';
import { PdfPagePreview } from '../types/tools';
import { parsePageRanges, stripExtension } from '../utils/download';

// Configure PDF.js worker using Vite's static asset URL bundling
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export async function getPdfPageCount(file: File): Promise<number> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

export async function renderPdfThumbnails(
  file: File,
  scale = 0.45,
  onProgress?: (pct: number) => void
): Promise<PdfPagePreview[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;
  const total = pdf.numPages;
  const previews: PdfPagePreview[] = [];

  for (let i = 1; i <= total; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    previews.push({
      pageNumber: i,
      dataUrl: canvas.toDataURL('image/jpeg', 0.8),
      rotation: 0,
      deleted: false,
      width: Math.round(page.getViewport({ scale: 1 }).width),
      height: Math.round(page.getViewport({ scale: 1 }).height),
    });
    onProgress?.(Math.round((i / total) * 100));
  }
  await pdf.destroy();
  return previews;
}

export async function extractPdfTextPerPage(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ page: number; text: string; lines: string[] }[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const results: { page: number; text: string; lines: string[] }[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    // Group text items into lines by approximate Y coordinate
    const lineMap = new Map<number, { x: number; str: string }[]>();
    for (const item of content.items) {
      if ('str' in item && item.str.trim().length > 0) {
        const y = Math.round(item.transform[5] / 4) * 4;
        const x = item.transform[4];
        if (!lineMap.has(y)) lineMap.set(y, []);
        lineMap.get(y)!.push({ x, str: item.str });
      }
    }
    const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) =>
      lineMap
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((t) => t.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
    results.push({ page: i, text: lines.join('\n'), lines });
    onProgress?.(Math.round((i / pdf.numPages) * 100));
  }
  await pdf.destroy();
  return results;
}

export async function mergePdfs(
  files: File[],
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const merged = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    const bytes = await files[i].arrayBuffer();
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
    onProgress?.(Math.round(((i + 1) / files.length) * 90));
  }
  const out = await merged.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `merged-${files.length}-files.pdf`,
  };
}

export async function splitPdf(
  file: File,
  mode: 'ranges' | 'every' | 'all',
  rangeStr: string,
  everyN: number,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const bytes = await file.arrayBuffer();
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const base = stripExtension(file.name);

  if (mode === 'ranges') {
    const indices = parsePageRanges(rangeStr || `1-${total}`, total);
    if (indices.length === 0) throw new Error('Invalid page range / نطاق الصفحات غير صالح');
    const outDoc = await PDFDocument.create();
    const pages = await outDoc.copyPages(src, indices);
    pages.forEach((p) => outDoc.addPage(p));
    const out = await outDoc.save();
    onProgress?.(100);
    return {
      blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
      filename: `${base}-split.pdf`,
    };
  }

  const zip = new JSZip();
  const chunkSize = mode === 'all' ? 1 : Math.max(1, everyN);
  const totalChunks = Math.ceil(total / chunkSize);

  for (let c = 0; c < totalChunks; c++) {
    const start = c * chunkSize;
    const end = Math.min(total, start + chunkSize);
    const indices = Array.from({ length: end - start }, (_, idx) => start + idx);
    const chunkDoc = await PDFDocument.create();
    const pages = await chunkDoc.copyPages(src, indices);
    pages.forEach((p) => chunkDoc.addPage(p));
    const chunkBytes = await chunkDoc.save();
    const label =
      chunkSize === 1 ? `page-${start + 1}` : `pages-${start + 1}-to-${end}`;
    zip.file(`${base}-${label}.pdf`, chunkBytes);
    onProgress?.(Math.round(((c + 1) / totalChunks) * 90));
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100);
  return {
    blob: zipBlob,
    filename: `${base}-split.zip`,
  };
}

export async function organizePdf(
  file: File,
  pagesConfig: { pageNumber: number; rotation: number; deleted: boolean }[],
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const active = pagesConfig.filter((p) => !p.deleted);
  if (active.length === 0) throw new Error('At least one page must remain / يجب الإبقاء على صفحة واحدة على الأقل');

  const bytes = await file.arrayBuffer();
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();

  for (let i = 0; i < active.length; i++) {
    const item = active[i];
    const [copied] = await outDoc.copyPages(src, [item.pageNumber - 1]);
    if (item.rotation % 360 !== 0) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees((current + item.rotation) % 360));
    }
    outDoc.addPage(copied);
    onProgress?.(Math.round(((i + 1) / active.length) * 90));
  }

  const out = await outDoc.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(file.name)}-organized.pdf`,
  };
}

export async function rotatePdf(
  file: File,
  angle: 90 | 180 | 270,
  rangeStr: string,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = doc.getPageCount();
  const indices = rangeStr.trim()
    ? parsePageRanges(rangeStr, total)
    : Array.from({ length: total }, (_, i) => i);

  for (let i = 0; i < indices.length; i++) {
    const page = doc.getPage(indices[i]);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angle) % 360));
    onProgress?.(Math.round(((i + 1) / indices.length) * 90));
  }

  const out = await doc.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(file.name)}-rotated-${angle}.pdf`,
  };
}

export async function compressPdf(
  file: File,
  level: 'lossless' | 'balanced' | 'maximum',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const base = stripExtension(file.name);

  if (level === 'lossless') {
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    onProgress?.(50);
    const out = await doc.save({ useObjectStreams: true, addDefaultPage: false });
    onProgress?.(100);
    return {
      blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
      filename: `${base}-optimized.pdf`,
    };
  }

  // Smart raster compression for real dramatic size reduction
  const scale = level === 'balanced' ? 1.35 : 0.95;
  const jpegQuality = level === 'balanced' ? 0.72 : 0.5;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const outDoc = await PDFDocument.create();

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const origViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderViewport.width));
    canvas.height = Math.max(1, Math.floor(renderViewport.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;

    const jpgDataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
    const jpgBytes = await fetch(jpgDataUrl).then((r) => r.arrayBuffer());
    const img = await outDoc.embedJpg(jpgBytes);
    const newPage = outDoc.addPage([origViewport.width, origViewport.height]);
    newPage.drawImage(img, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
    onProgress?.(Math.round((i / pdf.numPages) * 92));
  }
  await pdf.destroy();

  const out = await outDoc.save({ useObjectStreams: true });
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${base}-compressed.pdf`,
  };
}

export async function resizePdf(
  file: File,
  preset: 'A4' | 'Letter' | 'Legal' | 'A3' | 'crop',
  cropMarginPt: number,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const sizes: Record<string, [number, number]> = {
    A4: [595.28, 841.89],
    Letter: [612, 792],
    Legal: [612, 1008],
    A3: [841.89, 1190.55],
  };

  const bytes = await file.arrayBuffer();
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });

  if (preset === 'crop') {
    const pages = src.getPages();
    pages.forEach((p, idx) => {
      const { width, height } = p.getSize();
      const m = Math.min(cropMarginPt, Math.min(width, height) / 3);
      p.setCropBox(m, m, width - m * 2, height - m * 2);
      onProgress?.(Math.round(((idx + 1) / pages.length) * 90));
    });
    const out = await src.save();
    onProgress?.(100);
    return {
      blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
      filename: `${stripExtension(file.name)}-cropped.pdf`,
    };
  }

  const [targetW, targetH] = sizes[preset];
  const outDoc = await PDFDocument.create();
  const count = src.getPageCount();
  for (let i = 0; i < count; i++) {
    const [embedded] = await outDoc.embedPdf(src, [i]);
    const page = outDoc.addPage([targetW, targetH]);
    const scale = Math.min(targetW / embedded.width, targetH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;
    page.drawPage(embedded, {
      x: (targetW - drawW) / 2,
      y: (targetH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
    onProgress?.(Math.round(((i + 1) / count) * 90));
  }

  const out = await outDoc.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(file.name)}-${preset}.pdf`,
  };
}

export async function addPageNumbers(
  file: File,
  options: {
    position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right';
    format: 'n' | 'n-of-total' | 'page-n';
    fontSize: number;
    startNumber: number;
    margin: number;
  },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    const num = options.startNumber + idx;
    const totalNum = options.startNumber + total - 1;
    let label = `${num}`;
    if (options.format === 'n-of-total') label = `${num} / ${totalNum}`;
    if (options.format === 'page-n') label = `Page ${num}`;

    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, options.fontSize);
    let x = (width - textWidth) / 2;
    let y = options.margin;

    if (options.position.includes('right')) x = width - textWidth - options.margin;
    if (options.position.includes('left')) x = options.margin;
    if (options.position.includes('top')) y = height - options.margin - options.fontSize;

    page.drawText(label, {
      x,
      y,
      size: options.fontSize,
      font,
      color: rgb(0.22, 0.25, 0.32),
    });
    onProgress?.(Math.round(((idx + 1) / total) * 90));
  });

  const out = await doc.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(file.name)}-numbered.pdf`,
  };
}

/**
 * Renders watermark text (including full Arabic RTL scripts!) onto an offscreen canvas PNG
 * and embeds it into every PDF page so Arabic & Unicode characters render flawlessly.
 */
export async function addWatermark(
  file: File,
  options: {
    text: string;
    opacity: number;
    fontSize: number;
    color: string;
    rotation: number;
    position: 'center' | 'tiled' | 'bottom-right';
  },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });

  // Create crisp high-DPI canvas image for the watermark text (supports Arabic + Unicode!)
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = 900 * scale;
  canvas.height = 240 * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, 900, 240);
  ctx.fillStyle = options.color;
  ctx.globalAlpha = Math.max(0.05, Math.min(1, options.opacity));
  ctx.font = `700 ${options.fontSize}px Cairo, Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(options.text || 'CONFIDENTIAL', 450, 120);

  const pngBytes = await fetch(canvas.toDataURL('image/png')).then((r) => r.arrayBuffer());
  const watermarkImg = await doc.embedPng(pngBytes);

  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();
    const imgW = Math.min(width * 0.8, 420);
    const imgH = (imgW / 900) * 240;

    if (options.position === 'tiled') {
      const cols = 2;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          page.drawImage(watermarkImg, {
            x: (width / cols) * c + 20,
            y: (height / rows) * r + 40,
            width: imgW * 0.65,
            height: imgH * 0.65,
            rotate: degrees(options.rotation),
          });
        }
      }
    } else if (options.position === 'bottom-right') {
      page.drawImage(watermarkImg, {
        x: width - imgW * 0.6 - 24,
        y: 24,
        width: imgW * 0.6,
        height: imgH * 0.6,
      });
    } else {
      page.drawImage(watermarkImg, {
        x: (width - imgW) / 2,
        y: (height - imgH) / 2,
        width: imgW,
        height: imgH,
        rotate: degrees(options.rotation),
      });
    }
    onProgress?.(Math.round(((idx + 1) / pages.length) * 90));
  });

  const out = await doc.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(file.name)}-watermarked.pdf`,
  };
}

export async function signPdf(
  file: File,
  signatureDataUrl: string,
  options: {
    pageNumber: number | 'all' | 'last';
    position: 'bottom-right' | 'bottom-left' | 'bottom-center' | 'center';
    widthPt: number;
  },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const sigBytes = await fetch(signatureDataUrl).then((r) => r.arrayBuffer());
  const sigImg = await doc.embedPng(sigBytes);
  const pages = doc.getPages();

  let targetIndices: number[] = [];
  if (options.pageNumber === 'all') {
    targetIndices = pages.map((_, i) => i);
  } else if (options.pageNumber === 'last') {
    targetIndices = [pages.length - 1];
  } else {
    const idx = Math.max(0, Math.min(pages.length - 1, options.pageNumber - 1));
    targetIndices = [idx];
  }

  const aspect = sigImg.height / sigImg.width;
  const drawW = options.widthPt;
  const drawH = drawW * aspect;

  targetIndices.forEach((idx, i) => {
    const page = pages[idx];
    const { width, height } = page.getSize();
    let x = width - drawW - 42;
    let y = 42;
    if (options.position === 'bottom-left') x = 42;
    if (options.position === 'bottom-center') x = (width - drawW) / 2;
    if (options.position === 'center') {
      x = (width - drawW) / 2;
      y = (height - drawH) / 2;
    }
    page.drawImage(sigImg, { x, y, width: drawW, height: drawH });
    onProgress?.(Math.round(((i + 1) / targetIndices.length) * 90));
  });

  const out = await doc.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(file.name)}-signed.pdf`,
  };
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pageCount: number;
}

export async function readPdfMetadata(file: File): Promise<PdfMetadataInfo> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    pageCount: doc.getPageCount(),
  };
}

export async function editPdfMetadata(
  file: File,
  meta: Omit<PdfMetadataInfo, 'pageCount'>,
  stripAll = false
): Promise<{ blob: Blob; filename: string }> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });

  if (stripAll) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('');
    doc.setProducer('');
  } else {
    doc.setTitle(meta.title);
    doc.setAuthor(meta.author);
    doc.setSubject(meta.subject);
    doc.setKeywords(
      meta.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    );
    doc.setCreator(meta.creator);
    doc.setProducer(meta.producer);
  }

  const out = await doc.save();
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(file.name)}-${stripAll ? 'clean' : 'metadata'}.pdf`,
  };
}

export async function pdfToImages(
  file: File,
  format: 'png' | 'jpeg' | 'webp',
  dpi: 72 | 150 | 300,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const scale = dpi / 72;
  const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const ext = format === 'jpeg' ? 'jpg' : format;
  const base = stripExtension(file.name);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const total = pdf.numPages;

  if (total === 1) {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const blob = await new Promise<Blob>((res) =>
      canvas.toBlob((b) => res(b!), mime, 0.92)
    );
    await pdf.destroy();
    onProgress?.(100);
    return { blob, filename: `${base}-page-1.${ext}` };
  }

  const zip = new JSZip();
  for (let i = 1; i <= total; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const blob = await new Promise<Blob>((res) =>
      canvas.toBlob((b) => res(b!), mime, 0.92)
    );
    zip.file(`${base}-page-${String(i).padStart(3, '0')}.${ext}`, blob);
    onProgress?.(Math.round((i / total) * 90));
  }
  await pdf.destroy();

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100);
  return { blob: zipBlob, filename: `${base}-images-${dpi}dpi.zip` };
}

export async function pdfToDocx(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const pages = await extractPdfTextPerPage(file, (p) => onProgress?.(Math.round(p * 0.8)));
  const children: Paragraph[] = [];

  pages.forEach((p, idx) => {
    if (pages.length > 1) {
      children.push(
        new Paragraph({
          text: `Page ${p.page}`,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: idx === 0 ? 0 : 280, after: 120 },
        })
      );
    }
    if (p.lines.length === 0) {
      children.push(new Paragraph({ children: [new TextRun('')] }));
    } else {
      p.lines.forEach((line) => {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line, size: 24 })],
            spacing: { after: 100 },
          })
        );
      });
    }
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(doc);
  onProgress?.(100);
  return { blob, filename: `${stripExtension(file.name)}.docx` };
}

export async function pdfToSpreadsheet(
  file: File,
  format: 'xlsx' | 'csv',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const pages = await extractPdfTextPerPage(file, (p) => onProgress?.(Math.round(p * 0.8)));
  const rows: string[][] = [['Page', 'Line #', 'Content']];
  pages.forEach((p) => {
    p.lines.forEach((line, idx) => {
      // Split multi-space tabular gaps if present
      const cols = line.split(/\s{2,}|\t/).map((c) => c.trim());
      rows.push([String(p.page), String(idx + 1), ...cols]);
    });
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Extracted PDF');

  const base = stripExtension(file.name);
  onProgress?.(100);
  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return {
      blob: new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }),
      filename: `${base}.csv`,
    };
  }
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return {
    blob: new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename: `${base}.xlsx`,
  };
}

export async function pdfToTextFormats(
  file: File,
  format: 'txt' | 'md' | 'html',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string; previewText: string }> {
  const pages = await extractPdfTextPerPage(file, (p) => onProgress?.(Math.round(p * 0.9)));
  const base = stripExtension(file.name);

  if (format === 'md') {
    const md = pages
      .map((p) => `## Page ${p.page}\n\n${p.lines.join('\n\n')}`)
      .join('\n\n---\n\n');
    onProgress?.(100);
    return {
      blob: new Blob([md], { type: 'text/markdown;charset=utf-8' }),
      filename: `${base}.md`,
      previewText: md,
    };
  }

  if (format === 'html') {
    const body = pages
      .map(
        (p) =>
          `<section class="page"><h2>Page ${p.page}</h2>${p.lines
            .map((l) => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`)
            .join('\n')}</section>`
      )
      .join('\n');
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${base}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 20px; line-height: 1.7; color: #0f172a; background: #f8fafc; }
  .page { background: #fff; padding: 32px; margin-bottom: 24px; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,.06); }
  h2 { color: #4f46e5; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-top: 0; }
</style>
</head>
<body>${body}</body>
</html>`;
    onProgress?.(100);
    return {
      blob: new Blob([html], { type: 'text/html;charset=utf-8' }),
      filename: `${base}.html`,
      previewText: html,
    };
  }

  const txt = pages
    .map((p) => `===== Page ${p.page} =====\n${p.text}`)
    .join('\n\n');
  onProgress?.(100);
  return {
    blob: new Blob([txt], { type: 'text/plain;charset=utf-8' }),
    filename: `${base}.txt`,
    previewText: txt,
  };
}

export interface PdfInspectionReport {
  fileName: string;
  fileSize: number;
  pageCount: number;
  wordCount: number;
  charCount: number;
  metadata: PdfMetadataInfo;
  pages: { page: number; widthPt: number; heightPt: number; orientation: string; words: number }[];
}

export async function inspectPdf(file: File): Promise<PdfInspectionReport> {
  const metadata = await readPdfMetadata(file);
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const textPages = await extractPdfTextPerPage(file);

  let wordCount = 0;
  let charCount = 0;
  const pages = doc.getPages().map((p, idx) => {
    const { width, height } = p.getSize();
    const txt = textPages[idx]?.text || '';
    const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
    wordCount += words;
    charCount += txt.length;
    return {
      page: idx + 1,
      widthPt: Math.round(width),
      heightPt: Math.round(height),
      orientation: width > height ? 'Landscape' : 'Portrait',
      words,
    };
  });

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: metadata.pageCount,
    wordCount,
    charCount,
    metadata,
    pages,
  };
}

export interface PdfComparisonResult {
  pagesA: PdfPagePreview[];
  pagesB: PdfPagePreview[];
  diffs: { page: number; status: 'same' | 'modified' | 'added' | 'removed'; textA: string; textB: string }[];
}

export async function comparePdfs(fileA: File, fileB: File): Promise<PdfComparisonResult> {
  const [pagesA, pagesB, textA, textB] = await Promise.all([
    renderPdfThumbnails(fileA, 0.5),
    renderPdfThumbnails(fileB, 0.5),
    extractPdfTextPerPage(fileA),
    extractPdfTextPerPage(fileB),
  ]);

  const maxPages = Math.max(textA.length, textB.length);
  const diffs: PdfComparisonResult['diffs'] = [];
  for (let i = 0; i < maxPages; i++) {
    const a = textA[i]?.text || '';
    const b = textB[i]?.text || '';
    let status: 'same' | 'modified' | 'added' | 'removed' = 'same';
    if (i >= textA.length) status = 'added';
    else if (i >= textB.length) status = 'removed';
    else if (a !== b) status = 'modified';
    diffs.push({ page: i + 1, status, textA: a, textB: b });
  }
  return { pagesA, pagesB, diffs };
}
