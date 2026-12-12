import { PDFDocument } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { marked } from 'marked';
import yaml from 'js-yaml';
import { stripExtension } from '../utils/download';

async function fileToCanvasPngOrJpg(file: File): Promise<{ bytes: ArrayBuffer; isPng: boolean; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 1200;
    canvas.height = img.naturalHeight || 900;
    const ctx = canvas.getContext('2d')!;
    const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.svg');
    if (!isPng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
    const bytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
    return { bytes, isPng, width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function imagesToPdf(
  files: File[],
  options: {
    pageSize: 'A4' | 'Letter' | 'fit';
    orientation: 'portrait' | 'landscape';
    marginPt: number;
  },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const doc = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    const { bytes, isPng, width, height } = await fileToCanvasPngOrJpg(files[i]);
    const embedded = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);

    let pageW: number;
    let pageH: number;
    if (options.pageSize === 'fit') {
      pageW = width + options.marginPt * 2;
      pageH = height + options.marginPt * 2;
    } else {
      const base: [number, number] =
        options.pageSize === 'Letter' ? [612, 792] : [595.28, 841.89];
      pageW = options.orientation === 'landscape' ? base[1] : base[0];
      pageH = options.orientation === 'landscape' ? base[0] : base[1];
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - options.marginPt * 2);
    const availH = Math.max(10, pageH - options.marginPt * 2);
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
    onProgress?.(Math.round(((i + 1) / files.length) * 90));
  }

  const out = await doc.save();
  onProgress?.(100);
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: files.length === 1 ? `${stripExtension(files[0].name)}.pdf` : `images-to-pdf-${files.length}.pdf`,
  };
}

/**
 * Renders an HTML fragment cleanly into a multi-page A4 PDF supporting full Arabic RTL & Unicode typography.
 */
async function renderHtmlToPdf(
  htmlContent: string,
  title: string,
  dir: 'rtl' | 'ltr' | 'auto' = 'auto',
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-10000px';
  container.style.top = '0';
  container.style.width = '794px'; // A4 width at 96 DPI
  container.style.background = '#ffffff';
  container.style.color = '#0f172a';
  container.style.padding = '48px 52px';
  container.style.fontFamily = "'Cairo', 'Inter', system-ui, sans-serif";
  container.style.fontSize = '14px';
  container.style.lineHeight = '1.75';
  container.style.boxSizing = 'border-box';
  container.setAttribute('dir', dir);

  container.innerHTML = `
    <style>
      .df-pdf-root h1 { font-size: 24px; font-weight: 800; color: #1e1b4b; margin: 0 0 14px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
      .df-pdf-root h2 { font-size: 19px; font-weight: 700; color: #312e81; margin: 20px 0 10px; }
      .df-pdf-root h3 { font-size: 16px; font-weight: 700; color: #334155; margin: 16px 0 8px; }
      .df-pdf-root p { margin: 0 0 10px; }
      .df-pdf-root ul, .df-pdf-root ol { padding-inline-start: 22px; margin: 0 0 12px; }
      .df-pdf-root table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 12px; }
      .df-pdf-root th { background: #4f46e5; color: #ffffff; text-align: start; padding: 8px 10px; font-weight: 700; border: 1px solid #4338ca; }
      .df-pdf-root td { padding: 7px 10px; border: 1px solid #cbd5e1; vertical-align: top; }
      .df-pdf-root tr:nth-child(even) td { background: #f8fafc; }
      .df-pdf-root pre { background: #0f172a; color: #e2e8f0; padding: 14px 16px; border-radius: 8px; font-family: 'JetBrains Mono', monospace; font-size: 11.5px; white-space: pre-wrap; word-break: break-word; direction: ltr; text-align: left; }
      .df-pdf-root code { background: #f1f5f9; color: #4338ca; padding: 2px 5px; border-radius: 4px; font-family: 'JetBrains Mono', monospace; font-size: 12px; }
      .df-pdf-root pre code { background: transparent; color: inherit; padding: 0; }
      .df-pdf-root blockquote { border-inline-start: 4px solid #6366f1; margin: 12px 0; padding: 8px 14px; background: #eef2ff; color: #312e81; }
      .df-pdf-root img { max-width: 100%; height: auto; border-radius: 6px; }
    </style>
    <div class="df-pdf-root">${htmlContent}</div>
  `;

  document.body.appendChild(container);
  onProgress?.(35);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });
    onProgress?.(75);

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const imgW = pageW;
    const imgH = (canvas.height * imgW) / canvas.width;

    // Slice tall canvas cleanly across A4 pages
    const pageCanvasH = Math.floor((canvas.width * pageH) / pageW);
    let renderedY = 0;
    let pageIdx = 0;

    while (renderedY < canvas.height) {
      const sliceH = Math.min(pageCanvasH, canvas.height - renderedY);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceH;
      const sctx = sliceCanvas.getContext('2d')!;
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      sctx.drawImage(canvas, 0, renderedY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

      const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.92);
      const sliceDrawH = (sliceH * imgW) / canvas.width;
      if (pageIdx > 0) pdf.addPage();
      pdf.addImage(sliceData, 'JPEG', 0, 0, imgW, sliceDrawH);
      renderedY += sliceH;
      pageIdx++;
    }

    if (imgH === 0) {
      pdf.text(title, 40, 40);
    }

    onProgress?.(100);
    return pdf.output('blob');
  } finally {
    document.body.removeChild(container);
  }
}

export async function docxToPdf(
  file: File,
  dir: 'rtl' | 'ltr' | 'auto' = 'auto',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const arrayBuffer = await file.arrayBuffer();
  onProgress?.(20);
  const result = await mammoth.convertToHtml({ arrayBuffer });
  const blob = await renderHtmlToPdf(result.value, file.name, dir, onProgress);
  return { blob, filename: `${stripExtension(file.name)}.pdf` };
}

export async function spreadsheetToPdf(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  onProgress?.(25);

  let html = `<h1>${file.name}</h1>`;
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const tableHtml = XLSX.utils.sheet_to_html(ws, { editable: false });
    // Extract just the <table>...</table>
    const match = tableHtml.match(/<table[\s\S]*<\/table>/i);
    html += `<h2>${sheetName}</h2>${match ? match[0] : '<p>(Empty sheet)</p>'}`;
  }

  const blob = await renderHtmlToPdf(html, file.name, 'auto', onProgress);
  return { blob, filename: `${stripExtension(file.name)}.pdf` };
}

export async function markupToPdf(
  input: File | string,
  kind: 'md' | 'html' | 'txt',
  dir: 'rtl' | 'ltr' | 'auto' = 'auto',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const raw = typeof input === 'string' ? input : await input.text();
  const baseName = typeof input === 'string' ? 'document' : stripExtension(input.name);
  let html = '';

  if (kind === 'md') {
    html = await marked.parse(raw);
  } else if (kind === 'html') {
    html = raw;
  } else {
    const escaped = raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    html = escaped
      .split(/\n{2,}/)
      .map((para) => `<p>${para.replace(/\n/g, '<br/>')}</p>`)
      .join('');
  }

  const blob = await renderHtmlToPdf(html, baseName, dir, onProgress);
  return { blob, filename: `${baseName}.pdf` };
}

export async function dataToPdf(
  input: File | string,
  format: 'json' | 'xml' | 'yaml',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const raw = typeof input === 'string' ? input : await input.text();
  const baseName = typeof input === 'string' ? `data-report-${format}` : stripExtension(input.name);

  let pretty = raw;
  try {
    if (format === 'json') {
      pretty = JSON.stringify(JSON.parse(raw), null, 2);
    } else if (format === 'yaml') {
      const parsed = yaml.load(raw);
      pretty = yaml.dump(parsed, { indent: 2 });
    }
  } catch {
    // Keep original if parsing fails
  }

  const escaped = pretty
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const html = `<h1>${baseName} (${format.toUpperCase()} Report)</h1><pre><code>${escaped}</code></pre>`;
  const blob = await renderHtmlToPdf(html, baseName, 'ltr', onProgress);
  return { blob, filename: `${baseName}.pdf` };
}
