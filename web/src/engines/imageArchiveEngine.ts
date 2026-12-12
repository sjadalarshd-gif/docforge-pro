import JSZip from 'jszip';
import QRCode from 'qrcode';
import { PDFDocument } from 'pdf-lib';
import { stripExtension } from '../utils/download';

export type ImageTargetFormat = 'png' | 'jpeg' | 'webp' | 'bmp' | 'ico';

function createIcoFromPngBytes(pngBytes: Uint8Array, width: number, height: number): Blob {
  // Minimal valid single-image ICO container wrapping a PNG payload
  const header = new ArrayBuffer(22);
  const view = new DataView(header);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type 1 = ICO
  view.setUint16(4, 1, true); // count = 1
  view.setUint8(6, width >= 256 ? 0 : width);
  view.setUint8(7, height >= 256 ? 0 : height);
  view.setUint8(8, 0); // color palette
  view.setUint8(9, 0); // reserved
  view.setUint16(10, 1, true); // color planes
  view.setUint16(12, 32, true); // bpp
  view.setUint32(14, pngBytes.byteLength, true); // image size
  view.setUint32(18, 22, true); // offset
  return new Blob([header, new Uint8Array(pngBytes)], { type: 'image/x-icon' });
}

function canvasToBmpBlob(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height).data;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // BMP Header
  view.setUint8(0, 0x42);
  view.setUint8(1, 0x4d);
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  // DIB Header
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  let offset = 54;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      view.setUint8(offset++, imgData[i + 2]); // B
      view.setUint8(offset++, imgData[i + 1]); // G
      view.setUint8(offset++, imgData[i]); // R
    }
    const pad = rowSize - width * 3;
    for (let p = 0; p < pad; p++) view.setUint8(offset++, 0);
  }
  return new Blob([buffer], { type: 'image/bmp' });
}

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

export async function convertImages(
  files: File[],
  target: ImageTargetFormat,
  quality = 0.9,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const ext = target === 'jpeg' ? 'jpg' : target;
  const results: { name: string; blob: Blob }[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const img = await loadImage(file);
    const canvas = document.createElement('canvas');

    if (target === 'ico') {
      canvas.width = 64;
      canvas.height = 64;
    } else {
      canvas.width = img.naturalWidth || 1024;
      canvas.height = img.naturalHeight || 768;
    }

    const ctx = canvas.getContext('2d')!;
    if (target === 'jpeg' || target === 'bmp') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let blob: Blob;
    if (target === 'bmp') {
      blob = canvasToBmpBlob(canvas);
    } else if (target === 'ico') {
      const pngBlob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      blob = createIcoFromPngBytes(pngBytes, 64, 64);
    } else {
      const mime = `image/${target}`;
      blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), mime, quality));
    }

    results.push({ name: `${stripExtension(file.name)}.${ext}`, blob });
    onProgress?.(Math.round(((i + 1) / files.length) * 90));
  }

  onProgress?.(100);
  if (results.length === 1) {
    return { blob: results[0].blob, filename: results[0].name };
  }

  const zip = new JSZip();
  results.forEach((r) => zip.file(r.name, r.blob));
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return { blob: zipBlob, filename: `converted-images-${ext}.zip` };
}

export async function compressResizeImages(
  files: File[],
  options: {
    quality: number; // 0.1 - 1.0
    maxWidth?: number;
    maxHeight?: number;
    outputFormat: 'jpeg' | 'webp' | 'png';
  },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string; totalOriginal: number; totalCompressed: number }> {
  const results: { name: string; blob: Blob }[] = [];
  let totalOriginal = 0;
  let totalCompressed = 0;
  const ext = options.outputFormat === 'jpeg' ? 'jpg' : options.outputFormat;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    totalOriginal += file.size;
    const img = await loadImage(file);
    let w = img.naturalWidth;
    let h = img.naturalHeight;

    if (options.maxWidth && w > options.maxWidth) {
      h = Math.round((h * options.maxWidth) / w);
      w = options.maxWidth;
    }
    if (options.maxHeight && h > options.maxHeight) {
      w = Math.round((w * options.maxHeight) / h);
      h = options.maxHeight;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    const ctx = canvas.getContext('2d')!;
    if (options.outputFormat === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);

    const blob = await new Promise<Blob>((res) =>
      canvas.toBlob((b) => res(b!), `image/${options.outputFormat}`, options.quality)
    );
    totalCompressed += blob.size;
    results.push({ name: `${stripExtension(file.name)}-opt.${ext}`, blob });
    onProgress?.(Math.round(((i + 1) / files.length) * 90));
  }

  onProgress?.(100);
  if (results.length === 1) {
    return {
      blob: results[0].blob,
      filename: results[0].name,
      totalOriginal,
      totalCompressed,
    };
  }

  const zip = new JSZip();
  results.forEach((r) => zip.file(r.name, r.blob));
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    blob: zipBlob,
    filename: `optimized-images.zip`,
    totalOriginal,
    totalCompressed,
  };
}

export interface ZipEntryInfo {
  name: string;
  dir: boolean;
  size: number;
}

export async function createZipArchive(
  files: File[],
  archiveName = 'docforge-archive.zip',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  for (let i = 0; i < files.length; i++) {
    zip.file(files[i].name, await files[i].arrayBuffer());
    onProgress?.(Math.round(((i + 1) / files.length) * 60));
  }
  const blob = await zip.generateAsync(
    { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
    (meta) => onProgress?.(60 + Math.round(meta.percent * 0.4))
  );
  onProgress?.(100);
  const finalName = archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`;
  return { blob, filename: finalName };
}

export async function inspectZipArchive(file: File): Promise<{ zip: JSZip; entries: ZipEntryInfo[] }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entries: ZipEntryInfo[] = [];
  for (const [name, obj] of Object.entries(zip.files)) {
    let size = 0;
    if (!obj.dir) {
      const data = await obj.async('uint8array');
      size = data.byteLength;
    }
    entries.push({ name, dir: obj.dir, size });
  }
  return { zip, entries };
}

export async function generateQrCode(
  text: string,
  options: { width: number; darkColor: string; lightColor: string }
): Promise<{ pngDataUrl: string; svgString: string }> {
  const pngDataUrl = await QRCode.toDataURL(text || 'https://docforge.pro', {
    width: options.width,
    margin: 2,
    color: { dark: options.darkColor, light: options.lightColor },
  });
  const svgString = await QRCode.toString(text || 'https://docforge.pro', {
    type: 'svg',
    width: options.width,
    margin: 2,
    color: { dark: options.darkColor, light: options.lightColor },
  });
  return { pngDataUrl, svgString };
}

export async function stampQrOnPdf(
  pdfFile: File,
  qrPngDataUrl: string,
  position: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left',
  sizePt = 90
): Promise<{ blob: Blob; filename: string }> {
  const bytes = await pdfFile.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const qrBytes = await fetch(qrPngDataUrl).then((r) => r.arrayBuffer());
  const qrImg = await doc.embedPng(qrBytes);
  const firstPage = doc.getPage(0);
  const { width, height } = firstPage.getSize();
  const margin = 28;

  let x = width - sizePt - margin;
  let y = margin;
  if (position === 'bottom-left') x = margin;
  if (position === 'top-right') y = height - sizePt - margin;
  if (position === 'top-left') {
    x = margin;
    y = height - sizePt - margin;
  }

  firstPage.drawImage(qrImg, { x, y, width: sizePt, height: sizePt });
  const out = await doc.save();
  return {
    blob: new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
    filename: `${stripExtension(pdfFile.name)}-qr.pdf`,
  };
}
