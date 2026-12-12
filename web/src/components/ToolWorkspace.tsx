import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  RotateCw,
  Trash2,
  AlertCircle,
  Copy,
  Check,
  FileArchive,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { Lang, OutputFile, PdfPagePreview, ToolDefinition } from '../types/tools';
import { ToolIcon } from './IconMap';
import { Dropzone } from './Dropzone';
import { SignaturePad } from './SignaturePad';
import { formatBytes, triggerDownload } from '../utils/download';

import {
  addPageNumbers,
  addWatermark,
  comparePdfs,
  compressPdf,
  editPdfMetadata,
  getPdfPageCount,
  inspectPdf,
  mergePdfs,
  organizePdf,
  PdfComparisonResult,
  PdfInspectionReport,
  PdfMetadataInfo,
  pdfToDocx,
  pdfToImages,
  pdfToSpreadsheet,
  pdfToTextFormats,
  readPdfMetadata,
  renderPdfThumbnails,
  resizePdf,
  rotatePdf,
  signPdf,
  splitPdf,
} from '../engines/pdfEngine';
import {
  dataToPdf,
  docxToPdf,
  imagesToPdf,
  markupToPdf,
  spreadsheetToPdf,
} from '../engines/convertToPdfEngine';
import {
  convertDataFormat,
  convertDocumentMarkup,
  convertSpreadsheet,
  DataFormat,
  DocTarget,
  SpreadsheetTarget,
} from '../engines/officeDataEngine';
import {
  compressResizeImages,
  convertImages,
  createZipArchive,
  generateQrCode,
  ImageTargetFormat,
  inspectZipArchive,
  stampQrOnPdf,
  ZipEntryInfo,
} from '../engines/imageArchiveEngine';

interface ToolWorkspaceProps {
  tool: ToolDefinition;
  lang: Lang;
  onBack: () => void;
  onOutputCreated: (output: OutputFile) => void;
}

export const ToolWorkspace: React.FC<ToolWorkspaceProps> = ({
  tool,
  lang,
  onBack,
  onOutputCreated,
}) => {
  const isAr = lang === 'ar';
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OutputFile | null>(null);
  const [copied, setCopied] = useState(false);

  // Tool-specific options state
  const [splitMode, setSplitMode] = useState<'ranges' | 'every' | 'all'>('ranges');
  const [pageRange, setPageRange] = useState('1-2');
  const [everyN, setEveryN] = useState(1);
  const [pdfPageCount, setPdfPageCount] = useState<number | null>(null);

  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [compressLevel, setCompressLevel] = useState<'lossless' | 'balanced' | 'maximum'>('balanced');
  const [resizePreset, setResizePreset] = useState<'A4' | 'Letter' | 'Legal' | 'A3' | 'crop'>('A4');
  const [cropMargin, setCropMargin] = useState(24);

  // Page numbers
  const [numPosition, setNumPosition] = useState<'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right'>('bottom-center');
  const [numFormat, setNumFormat] = useState<'n' | 'n-of-total' | 'page-n'>('n-of-total');
  const [numFontSize, setNumFontSize] = useState(11);
  const [numStart, setNumStart] = useState(1);

  // Watermark
  const [wmText, setWmText] = useState(isAr ? 'سري للغاية — DocForge' : 'CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.28);
  const [wmFontSize, setWmFontSize] = useState(56);
  const [wmColor, setWmColor] = useState('#4f46e5');
  const [wmRotation, setWmRotation] = useState(-35);
  const [wmPosition, setWmPosition] = useState<'center' | 'tiled' | 'bottom-right'>('center');

  // Signature
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const [sigPageMode, setSigPageMode] = useState<'last' | 'all' | 'custom'>('last');
  const [sigCustomPage, setSigCustomPage] = useState(1);
  const [sigPosition, setSigPosition] = useState<'bottom-right' | 'bottom-left' | 'bottom-center' | 'center'>('bottom-right');
  const [sigWidth, setSigWidth] = useState(150);

  // Visual Organizer
  const [previews, setPreviews] = useState<PdfPagePreview[]>([]);
  const [loadingPreviews, setLoadingPreviews] = useState(false);

  // Metadata
  const [meta, setMeta] = useState<PdfMetadataInfo>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
    pageCount: 0,
  });

  // PDF Compare & Inspect
  const [inspection, setInspection] = useState<PdfInspectionReport | null>(null);
  const [comparison, setComparison] = useState<PdfComparisonResult | null>(null);

  // Images to PDF
  const [imgPdfSize, setImgPdfSize] = useState<'A4' | 'Letter' | 'fit'>('A4');
  const [imgPdfOrient, setImgPdfOrient] = useState<'portrait' | 'landscape'>('portrait');
  const [imgPdfMargin, setImgPdfMargin] = useState(20);

  // Markup / Data direct input
  const [directText, setDirectText] = useState('');
  const [markupKind, setMarkupKind] = useState<'md' | 'html' | 'txt'>('md');
  const [textDir, setTextDir] = useState<'auto' | 'rtl' | 'ltr'>(isAr ? 'rtl' : 'ltr');
  const [dataPdfFormat, setDataPdfFormat] = useState<'json' | 'xml' | 'yaml'>('json');

  // PDF From
  const [pdfImgFormat, setPdfImgFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [pdfImgDpi, setPdfImgDpi] = useState<72 | 150 | 300>(150);
  const [pdfExcelFmt, setPdfExcelFmt] = useState<'xlsx' | 'csv'>('xlsx');
  const [pdfTextFmt, setPdfTextFmt] = useState<'txt' | 'md'>('txt');
  const [textPreview, setTextPreview] = useState('');

  // Office & Data Converters
  const [sheetTarget, setSheetTarget] = useState<SpreadsheetTarget>('csv');
  const [sheetPreview, setSheetPreview] = useState<string[][]>([]);
  const [docTarget, setDocTarget] = useState<DocTarget>('html');
  const [dataFrom, setDataFrom] = useState<DataFormat>('json');
  const [dataTo, setDataTo] = useState<DataFormat>('yaml');
  const [dataOutput, setDataOutput] = useState('');

  // Image Studio
  const [imgTarget, setImgTarget] = useState<ImageTargetFormat>('webp');
  const [imgQuality, setImgQuality] = useState(0.85);
  const [imgMaxWidth, setImgMaxWidth] = useState<string>('1920');
  const [imgCompFormat, setImgCompFormat] = useState<'webp' | 'jpeg' | 'png'>('webp');

  // ZIP Manager
  const [zipMode, setZipMode] = useState<'create' | 'extract'>('create');
  const [zipName, setZipName] = useState('docforge-archive.zip');
  const [zipEntries, setZipEntries] = useState<ZipEntryInfo[]>([]);
  const [loadedZip, setLoadedZip] = useState<JSZip | null>(null);

  // QR Studio
  const [qrText, setQrText] = useState('https://docforge.pro');
  const [qrDark, setQrDark] = useState('#0f172a');
  const [qrLight, setQrLight] = useState('#ffffff');
  const [qrPreview, setQrPreview] = useState<{ pngDataUrl: string; svgString: string } | null>(null);
  const [qrStampPos, setQrStampPos] = useState<'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'>('bottom-right');

  // Reset state when switching tools
  useEffect(() => {
    setFiles([]);
    setResult(null);
    setError(null);
    setProgress(0);
    setPreviews([]);
    setInspection(null);
    setComparison(null);
    setTextPreview('');
    setSheetPreview([]);
    setDataOutput('');
    setZipEntries([]);
    setLoadedZip(null);
    setPdfPageCount(null);

    if (tool.id === 'data-converter') {
      setDirectText('{\n  "platform": "DocForge Pro",\n  "tools": 30,\n  "private": true,\n  "formats": ["PDF", "DOCX", "XLSX", "WebP", "JSON", "YAML"]\n}');
    } else if (tool.id === 'markup-to-pdf' || tool.id === 'document-converter') {
      setDirectText(
        isAr
          ? '# تقرير احترافي — DocForge Pro\n\nمرحباً بك في **استوديو المستندات المتكامل**. يمكنك كتابة أو لصق محتوى Markdown وتحويله فوراً إلى PDF بدعم كامل للغة العربية.\n\n- معالجة محلية 100% داخل المتصفح\n- دعم أكثر من 20 صيغة ملفات\n- جودة طباعة عالية A4'
          : '# DocForge Pro Report\n\nWelcome to the **Universal Document Studio**. Write or paste Markdown/HTML here and export a clean PDF instantly.\n\n- 100% private client-side processing\n- 20+ supported file formats\n- Crisp A4 typography'
      );
    } else if (tool.id === 'data-to-pdf') {
      setDirectText('{\n  "project": "DocForge Pro",\n  "version": "2.0",\n  "status": "Production Ready"\n}');
    } else {
      setDirectText('');
    }
  }, [tool.id, isAr]);

  // Auto-load PDF metadata / page count / thumbnails when file is uploaded
  useEffect(() => {
    const first = files[0];
    if (!first) return;

    if (first.name.toLowerCase().endsWith('.pdf')) {
      getPdfPageCount(first)
        .then((count) => {
          setPdfPageCount(count);
          setPageRange(count > 1 ? `1-${Math.min(2, count)}` : '1');
        })
        .catch(() => {});
    }

    if (tool.id === 'organize-pdf' && first) {
      setLoadingPreviews(true);
      renderPdfThumbnails(first, 0.45)
        .then((p) => setPreviews(p))
        .catch((e) => setError(String(e)))
        .finally(() => setLoadingPreviews(false));
    }

    if (tool.id === 'metadata-pdf' && first) {
      readPdfMetadata(first)
        .then((m) => setMeta(m))
        .catch((e) => setError(String(e)));
    }

    if (tool.id === 'zip-manager' && zipMode === 'extract' && first.name.toLowerCase().endsWith('.zip')) {
      inspectZipArchive(first)
        .then(({ zip, entries }) => {
          setLoadedZip(zip);
          setZipEntries(entries);
        })
        .catch((e) => setError(String(e)));
    }

    if (tool.id === 'data-converter' && first) {
      first.text().then((t) => setDirectText(t)).catch(() => {});
      const ext = first.name.split('.').pop()?.toLowerCase();
      if (ext === 'json' || ext === 'yaml' || ext === 'xml' || ext === 'csv') {
        setDataFrom(ext);
      } else if (ext === 'yml') {
        setDataFrom('yaml');
      }
    }
  }, [files, tool.id, zipMode]);

  // Live QR preview
  useEffect(() => {
    if (tool.id !== 'qr-generator') return;
    generateQrCode(qrText, { width: 320, darkColor: qrDark, lightColor: qrLight })
      .then(setQrPreview)
      .catch(() => {});
  }, [tool.id, qrText, qrDark, qrLight]);

  const registerOutput = (blob: Blob, filename: string, originalSize?: number) => {
    const out: OutputFile = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: filename,
      blob,
      url: URL.createObjectURL(blob),
      size: blob.size,
      originalSize,
      toolId: tool.id,
      toolName: tool.name,
      createdAt: new Date(),
      mimeType: blob.type || 'application/octet-stream',
    };
    setResult(out);
    onOutputCreated(out);
  };

  const handleRun = async (extraAction?: 'strip-meta') => {
    setError(null);
    setResult(null);
    setProcessing(true);
    setProgress(10);

    try {
      const totalOriginal = files.reduce((acc, f) => acc + f.size, 0);

      switch (tool.id) {
        case 'merge-pdf': {
          if (files.length < 2) throw new Error(isAr ? 'اختر ملفي PDF على الأقل للدمج' : 'Select at least 2 PDF files to merge');
          const res = await mergePdfs(files, setProgress);
          registerOutput(res.blob, res.filename, totalOriginal);
          break;
        }
        case 'split-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await splitPdf(files[0], splitMode, pageRange, everyN, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'extract-pages': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await splitPdf(files[0], 'ranges', pageRange, 1, setProgress);
          registerOutput(res.blob, res.filename.replace('-split', '-extracted'), files[0].size);
          break;
        }
        case 'organize-pdf': {
          if (!files[0] || previews.length === 0) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await organizePdf(files[0], previews, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'rotate-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await rotatePdf(files[0], rotateAngle, pageRange, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'compress-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await compressPdf(files[0], compressLevel, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'resize-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await resizePdf(files[0], resizePreset, cropMargin, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'page-numbers': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await addPageNumbers(
            files[0],
            {
              position: numPosition,
              format: numFormat,
              fontSize: numFontSize,
              startNumber: numStart,
              margin: 24,
            },
            setProgress
          );
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'watermark-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await addWatermark(
            files[0],
            {
              text: wmText,
              opacity: wmOpacity,
              fontSize: wmFontSize,
              color: wmColor,
              rotation: wmRotation,
              position: wmPosition,
            },
            setProgress
          );
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'sign-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          if (!sigDataUrl) throw new Error(isAr ? 'ارسم أو اكتب توقيعك أولاً' : 'Please create your signature first');
          const pageTarget = sigPageMode === 'custom' ? sigCustomPage : sigPageMode;
          const res = await signPdf(
            files[0],
            sigDataUrl,
            { pageNumber: pageTarget, position: sigPosition, widthPt: sigWidth },
            setProgress
          );
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'metadata-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await editPdfMetadata(files[0], meta, extraAction === 'strip-meta');
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'compare-pdf': {
          if (files.length < 2) throw new Error(isAr ? 'اختر ملفي PDF للمقارنة بينهما' : 'Please select 2 PDF files to compare');
          const cmp = await comparePdfs(files[0], files[1]);
          setComparison(cmp);
          setProgress(100);
          break;
        }
        case 'images-to-pdf': {
          if (files.length === 0) throw new Error(isAr ? 'اختر صورة واحدة على الأقل' : 'Please select at least one image');
          const res = await imagesToPdf(
            files,
            { pageSize: imgPdfSize, orientation: imgPdfOrient, marginPt: imgPdfMargin },
            setProgress
          );
          registerOutput(res.blob, res.filename, totalOriginal);
          break;
        }
        case 'word-to-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف Word (.docx)' : 'Please select a .docx file');
          const res = await docxToPdf(files[0], textDir, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'excel-to-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف Excel أو CSV' : 'Please select an Excel or CSV file');
          const res = await spreadsheetToPdf(files[0], setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'markup-to-pdf': {
          const src = files[0] || directText;
          if (!src) throw new Error(isAr ? 'ارفع ملفاً أو اكتب نصاً للتحويل' : 'Upload a file or enter text');
          const kind = files[0]
            ? files[0].name.endsWith('.html') || files[0].name.endsWith('.htm')
              ? 'html'
              : files[0].name.endsWith('.txt')
              ? 'txt'
              : 'md'
            : markupKind;
          const res = await markupToPdf(src, kind, textDir, setProgress);
          registerOutput(res.blob, res.filename, files[0]?.size);
          break;
        }
        case 'data-to-pdf': {
          const src = files[0] || directText;
          if (!src) throw new Error(isAr ? 'ارفع ملف بيانات أو الصق الكود' : 'Upload a data file or paste content');
          const res = await dataToPdf(src, dataPdfFormat, setProgress);
          registerOutput(res.blob, res.filename, files[0]?.size);
          break;
        }
        case 'pdf-to-images': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await pdfToImages(files[0], pdfImgFormat, pdfImgDpi, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'pdf-to-word': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await pdfToDocx(files[0], setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'pdf-to-excel': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await pdfToSpreadsheet(files[0], pdfExcelFmt, setProgress);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'pdf-to-text': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await pdfToTextFormats(files[0], pdfTextFmt, setProgress);
          setTextPreview(res.previewText);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'pdf-to-html': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const res = await pdfToTextFormats(files[0], 'html', setProgress);
          setTextPreview(res.previewText);
          registerOutput(res.blob, res.filename, files[0].size);
          break;
        }
        case 'inspect-pdf': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف PDF أولاً' : 'Please select a PDF file');
          const report = await inspectPdf(files[0]);
          setInspection(report);
          const jsonBlob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
          registerOutput(jsonBlob, `${files[0].name}-report.json`);
          setProgress(100);
          break;
        }
        case 'spreadsheet-converter': {
          if (!files[0]) throw new Error(isAr ? 'اختر ملف جدول بيانات أولاً' : 'Please select a spreadsheet file');
          const res = await convertSpreadsheet(files[0], sheetTarget);
          setSheetPreview(res.previewRows);
          registerOutput(res.blob, res.filename, files[0].size);
          setProgress(100);
          break;
        }
        case 'document-converter': {
          const src = files[0] || directText;
          if (!src) throw new Error(isAr ? 'ارفع مستنداً أو اكتب نصاً' : 'Upload a document or enter text');
          const res = await convertDocumentMarkup(src, docTarget);
          setTextPreview(res.previewText);
          registerOutput(res.blob, res.filename, files[0]?.size);
          setProgress(100);
          break;
        }
        case 'data-converter': {
          if (!directText.trim()) throw new Error(isAr ? 'أدخل البيانات للتحويل' : 'Enter data to convert');
          const res = await convertDataFormat(directText, dataFrom, dataTo);
          setDataOutput(res.output);
          registerOutput(res.blob, res.filename);
          setProgress(100);
          break;
        }
        case 'image-converter': {
          if (files.length === 0) throw new Error(isAr ? 'اختر صورة واحدة على الأقل' : 'Select at least one image');
          const res = await convertImages(files, imgTarget, imgQuality, setProgress);
          registerOutput(res.blob, res.filename, totalOriginal);
          break;
        }
        case 'image-compressor': {
          if (files.length === 0) throw new Error(isAr ? 'اختر صورة واحدة على الأقل' : 'Select at least one image');
          const mw = parseInt(imgMaxWidth, 10) || undefined;
          const res = await compressResizeImages(
            files,
            { quality: imgQuality, maxWidth: mw, outputFormat: imgCompFormat },
            setProgress
          );
          registerOutput(res.blob, res.filename, res.totalOriginal);
          break;
        }
        case 'zip-manager': {
          if (zipMode === 'create') {
            if (files.length === 0) throw new Error(isAr ? 'اختر ملفات لضغطها في أرشيف ZIP' : 'Select files to compress into a ZIP archive');
            const res = await createZipArchive(files, zipName, setProgress);
            registerOutput(res.blob, res.filename, totalOriginal);
          }
          break;
        }
        case 'qr-generator': {
          if (!qrPreview) break;
          if (files[0]) {
            const res = await stampQrOnPdf(files[0], qrPreview.pngDataUrl, qrStampPos);
            registerOutput(res.blob, res.filename, files[0].size);
          } else {
            const pngBlob = await fetch(qrPreview.pngDataUrl).then((r) => r.blob());
            registerOutput(pngBlob, 'docforge-qrcode.png');
          }
          setProgress(100);
          break;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setProcessing(false);
    }
  };

  const copyText = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const savingsPct =
    result && result.originalSize && result.originalSize > 0
      ? Math.round(((result.originalSize - result.size) / result.originalSize) * 100)
      : null;

  return (
    <div className="w-full max-w-5xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6 overflow-x-hidden">
      {/* Top Breadcrumb & Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            onClick={onBack}
            className="h-10 w-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            aria-label="Back"
          >
            {isAr ? <ArrowRight className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
          </button>
          <div
            className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${tool.accent} text-white flex items-center justify-center shadow-lg`}
          >
            <ToolIcon name={tool.icon} className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              {tool.name[lang]}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {tool.description[lang]}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tool.formats.map((f) => (
            <span
              key={f}
              className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              {f}
            </span>
          ))}
        </div>
      </div>

      {/* Main Workspace Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xl shadow-slate-200/40 dark:shadow-none p-5 sm:p-7 space-y-6">
        {/* ZIP Mode Switcher */}
        {tool.id === 'zip-manager' && (
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setZipMode('create');
                setFiles([]);
                setZipEntries([]);
              }}
              className={`px-4 py-2 rounded-lg cursor-pointer ${
                zipMode === 'create'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {isAr ? 'إنشاء أرشيف ZIP' : 'Create ZIP Archive'}
            </button>
            <button
              type="button"
              onClick={() => {
                setZipMode('extract');
                setFiles([]);
                setZipEntries([]);
              }}
              className={`px-4 py-2 rounded-lg cursor-pointer ${
                zipMode === 'extract'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {isAr ? 'استعراض وفك ضغط ZIP' : 'Inspect & Extract ZIP'}
            </button>
          </div>
        )}

        {/* File Dropzone (shown for all file-based tools, optional for direct-input tools) */}
        {tool.id !== 'data-converter' && (
          <Dropzone
            lang={lang}
            accept={tool.id === 'zip-manager' && zipMode === 'extract' ? '.zip,application/zip' : tool.accept}
            multiple={tool.id === 'zip-manager' ? zipMode === 'create' : tool.multiple}
            files={files}
            onFilesChange={setFiles}
            label={
              tool.id === 'qr-generator'
                ? isAr
                  ? '(اختياري) ارفع ملف PDF لختم رمز QR عليه مباشرة'
                  : '(Optional) Upload a PDF to stamp the QR code directly onto page 1'
                : tool.id === 'compare-pdf'
                ? isAr
                  ? 'اختر ملفي PDF (النسخة الأصلية + النسخة المعدلة) للمقارنة'
                  : 'Select 2 PDF files (Original + Revised) to compare'
                : undefined
            }
          />
        )}

        {pdfPageCount !== null && files[0]?.name.toLowerCase().endsWith('.pdf') && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isAr ? `عدد صفحات الملف: ${pdfPageCount} صفحة` : `Detected ${pdfPageCount} pages in PDF`}
            </span>
          </div>
        )}

        {/* === TOOL-SPECIFIC OPTIONS === */}

        {/* Split PDF */}
        {tool.id === 'split-pdf' && (
          <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <div>
              <label className="block text-xs font-bold mb-1.5 text-slate-600 dark:text-slate-300">
                {isAr ? 'طريقة التقسيم' : 'Split Mode'}
              </label>
              <select
                value={splitMode}
                onChange={(e) => setSplitMode(e.target.value as 'ranges' | 'every' | 'all')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="ranges">{isAr ? 'نطاق صفحات مخصص (مثال: 1-3, 5)' : 'Custom Page Ranges (e.g. 1-3, 5)'}</option>
                <option value="every">{isAr ? 'كل N صفحات في ملف مستقل (ZIP)' : 'Every N Pages (ZIP)'}</option>
                <option value="all">{isAr ? 'كل صفحة في ملف مستقل (ZIP)' : 'Burst All Pages (ZIP)'}</option>
              </select>
            </div>
            {splitMode === 'ranges' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5 text-slate-600 dark:text-slate-300">
                  {isAr ? 'نطاق الصفحات' : 'Page Ranges'}
                </label>
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  placeholder="1-3, 5, 7-9"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            )}
            {splitMode === 'every' && (
              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-600 dark:text-slate-300">
                  {isAr ? 'عدد الصفحات لكل ملف' : 'Pages Per Chunk'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={everyN}
                  onChange={(e) => setEveryN(Math.max(1, Number(e.target.value)))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            )}
          </div>
        )}

        {/* Extract Pages */}
        {tool.id === 'extract-pages' && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <label className="block text-xs font-bold mb-1.5 text-slate-600 dark:text-slate-300">
              {isAr ? 'أرقام الصفحات المراد استخراجها (مثال: 1, 3-5, 8)' : 'Pages to extract (e.g. 1, 3-5, 8)'}
            </label>
            <input
              type="text"
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
            />
          </div>
        )}

        {/* Visual Organizer Grid */}
        {tool.id === 'organize-pdf' && (
          <div>
            {loadingPreviews && (
              <div className="py-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                {isAr ? 'جاري عرض معاينة الصفحات...' : 'Rendering page thumbnails...'}
              </div>
            )}
            {previews.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {previews.map((p, idx) => (
                  <div
                    key={`${p.pageNumber}-${idx}`}
                    className={`rounded-2xl border p-2.5 transition ${
                      p.deleted
                        ? 'opacity-40 border-rose-300 bg-rose-50/40 dark:bg-rose-950/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="aspect-[3/4] rounded-xl bg-white overflow-hidden flex items-center justify-center mb-2 border border-slate-200/70">
                      <img
                        src={p.dataUrl}
                        alt={`Page ${p.pageNumber}`}
                        style={{ transform: `rotate(${p.rotation}deg)` }}
                        className="max-w-full max-h-full object-contain transition-transform"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold mb-2 px-1">
                      <span>#{p.pageNumber}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {p.rotation}°
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...previews];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setPreviews(next);
                        }}
                        className="flex-1 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold disabled:opacity-30 cursor-pointer"
                      >
                        ◀
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...previews];
                          next[idx] = { ...next[idx], rotation: (next[idx].rotation + 90) % 360 };
                          setPreviews(next);
                        }}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:text-indigo-600 cursor-pointer"
                        title={isAr ? 'تدوير 90°' : 'Rotate 90°'}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...previews];
                          next[idx] = { ...next[idx], deleted: !next[idx].deleted };
                          setPreviews(next);
                        }}
                        className={`p-1.5 rounded-lg border cursor-pointer ${
                          p.deleted
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:text-rose-600'
                        }`}
                        title={p.deleted ? (isAr ? 'استعادة' : 'Restore') : isAr ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === previews.length - 1}
                        onClick={() => {
                          const next = [...previews];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          setPreviews(next);
                        }}
                        className="flex-1 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold disabled:opacity-30 cursor-pointer"
                      >
                        ▶
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Rotate PDF */}
        {tool.id === 'rotate-pdf' && (
          <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? 'زاوية التدوير' : 'Rotation Angle'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([90, 180, 270] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setRotateAngle(a)}
                    className={`h-10 rounded-xl font-mono font-bold text-sm border cursor-pointer ${
                      rotateAngle === a
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? 'الصفحات (اتركه فارغاً لتدوير الكل)' : 'Pages (leave blank for all)'}
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="1-3, 5"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
          </div>
        )}

        {/* Compress PDF */}
        {tool.id === 'compress-pdf' && (
          <div className="grid sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: 'lossless',
                  title: isAr ? 'تحسين بدون فقدان جودة' : 'Lossless Optimize',
                  desc: isAr ? 'يحافظ على النص القابل للتحديد والدقة الأصلية' : 'Keeps selectable text & original vectors',
                },
                {
                  id: 'balanced',
                  title: isAr ? 'ضغط متوازن (موصى به)' : 'Balanced (Recommended)',
                  desc: isAr ? 'تقليل ممتاز للحجم مع وضوح عالٍ للقراءة' : 'Great size reduction with crisp readability',
                },
                {
                  id: 'maximum',
                  title: isAr ? 'أقصى ضغط ممكن' : 'Maximum Compression',
                  desc: isAr ? 'أصغر حجم ممكن للمشاركة عبر البريد والواتساب' : 'Smallest file size for email & web sharing',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCompressLevel(opt.id)}
                className={`p-4 rounded-2xl border text-start cursor-pointer transition ${
                  compressLevel === opt.id
                    ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-500/15 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30'
                }`}
              >
                <p className="font-bold text-sm text-slate-900 dark:text-white">{opt.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</p>
              </button>
            ))}
          </div>
        )}

        {/* Resize / Crop PDF */}
        {tool.id === 'resize-pdf' && (
          <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? 'المقاس المستهدف / القص' : 'Target Size / Crop'}
              </label>
              <select
                value={resizePreset}
                onChange={(e) => setResizePreset(e.target.value as typeof resizePreset)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="Letter">US Letter (8.5 × 11 in)</option>
                <option value="Legal">US Legal (8.5 × 14 in)</option>
                <option value="A3">A3 (297 × 420 mm)</option>
                <option value="crop">{isAr ? 'قص الهوامش الزائدة' : 'Crop Page Margins'}</option>
              </select>
            </div>
            {resizePreset === 'crop' && (
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {isAr ? `مقدار القص من كل جهة (${cropMargin} pt)` : `Crop Margin (${cropMargin} pt)`}
                </label>
                <input
                  type="range"
                  min={5}
                  max={120}
                  value={cropMargin}
                  onChange={(e) => setCropMargin(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            )}
          </div>
        )}

        {/* Page Numbers */}
        {tool.id === 'page-numbers' && (
          <div className="grid sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'الموضع' : 'Position'}</label>
              <select
                value={numPosition}
                onChange={(e) => setNumPosition(e.target.value as typeof numPosition)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="bottom-center">{isAr ? 'أسفل الوسط' : 'Bottom Center'}</option>
                <option value="bottom-right">{isAr ? 'أسفل اليمين' : 'Bottom Right'}</option>
                <option value="bottom-left">{isAr ? 'أسفل اليسار' : 'Bottom Left'}</option>
                <option value="top-center">{isAr ? 'أعلى الوسط' : 'Top Center'}</option>
                <option value="top-right">{isAr ? 'أعلى اليمين' : 'Top Right'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'التنسيق' : 'Format'}</label>
              <select
                value={numFormat}
                onChange={(e) => setNumFormat(e.target.value as typeof numFormat)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="n">1, 2, 3</option>
                <option value="n-of-total">1 / 10</option>
                <option value="page-n">Page 1</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'حجم الخط' : 'Font Size'}</label>
              <input
                type="number"
                min={8}
                max={32}
                value={numFontSize}
                onChange={(e) => setNumFontSize(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'البدء من رقم' : 'Start At'}</label>
              <input
                type="number"
                min={1}
                value={numStart}
                onChange={(e) => setNumStart(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
          </div>
        )}

        {/* Watermark */}
        {tool.id === 'watermark-pdf' && (
          <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? 'نص العلامة المائية (يدعم العربية بالكامل)' : 'Watermark Text (Arabic & English supported)'}
              </label>
              <input
                type="text"
                value={wmText}
                onChange={(e) => setWmText(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'اللون' : 'Color'}</label>
              <input
                type="color"
                value={wmColor}
                onChange={(e) => setWmColor(e.target.value)}
                className="w-full h-10 p-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? `الشفافية (${Math.round(wmOpacity * 100)}%)` : `Opacity (${Math.round(wmOpacity * 100)}%)`}
              </label>
              <input
                type="range"
                min={0.08}
                max={0.95}
                step={0.05}
                value={wmOpacity}
                onChange={(e) => setWmOpacity(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? `زاوية الدوران (${wmRotation}°)` : `Rotation (${wmRotation}°)`}
              </label>
              <input
                type="range"
                min={-90}
                max={90}
                value={wmRotation}
                onChange={(e) => setWmRotation(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'التوزيع' : 'Layout'}</label>
              <select
                value={wmPosition}
                onChange={(e) => setWmPosition(e.target.value as typeof wmPosition)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="center">{isAr ? 'منتصف الصفحة' : 'Center'}</option>
                <option value="tiled">{isAr ? 'متكرر على كامل الصفحة' : 'Tiled Pattern'}</option>
                <option value="bottom-right">{isAr ? 'الزاوية السفلية' : 'Bottom Corner'}</option>
              </select>
            </div>
          </div>
        )}

        {/* Sign PDF */}
        {tool.id === 'sign-pdf' && (
          <div className="space-y-4">
            <SignaturePad lang={lang} onChange={setSigDataUrl} />
            <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div>
                <label className="block text-xs font-bold mb-1.5">{isAr ? 'الصفحة المستهدفة' : 'Target Page'}</label>
                <select
                  value={sigPageMode}
                  onChange={(e) => setSigPageMode(e.target.value as typeof sigPageMode)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="last">{isAr ? 'الصفحة الأخيرة' : 'Last Page'}</option>
                  <option value="all">{isAr ? 'جميع الصفحات' : 'All Pages'}</option>
                  <option value="custom">{isAr ? 'صفحة محددة' : 'Specific Page'}</option>
                </select>
                {sigPageMode === 'custom' && (
                  <input
                    type="number"
                    min={1}
                    max={pdfPageCount || 999}
                    value={sigCustomPage}
                    onChange={(e) => setSigCustomPage(Number(e.target.value))}
                    className="mt-2 w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">{isAr ? 'موضع التوقيع' : 'Position'}</label>
                <select
                  value={sigPosition}
                  onChange={(e) => setSigPosition(e.target.value as typeof sigPosition)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="bottom-right">{isAr ? 'أسفل اليمين' : 'Bottom Right'}</option>
                  <option value="bottom-left">{isAr ? 'أسفل اليسار' : 'Bottom Left'}</option>
                  <option value="bottom-center">{isAr ? 'أسفل الوسط' : 'Bottom Center'}</option>
                  <option value="center">{isAr ? 'المنتصف' : 'Center'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {isAr ? `حجم التوقيع (${sigWidth} pt)` : `Signature Width (${sigWidth} pt)`}
                </label>
                <input
                  type="range"
                  min={80}
                  max={280}
                  value={sigWidth}
                  onChange={(e) => setSigWidth(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>
        )}

        {/* Metadata PDF */}
        {tool.id === 'metadata-pdf' && files[0] && (
          <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            {(
              [
                ['title', isAr ? 'العنوان (Title)' : 'Title'],
                ['author', isAr ? 'المؤلف (Author)' : 'Author'],
                ['subject', isAr ? 'الموضوع (Subject)' : 'Subject'],
                ['keywords', isAr ? 'الكلمات المفتاحية (مفصولة بفاصلة)' : 'Keywords (comma-separated)'],
                ['creator', isAr ? 'البرنامج المنشئ (Creator)' : 'Creator'],
                ['producer', isAr ? 'المنتج (Producer)' : 'Producer'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-bold mb-1">{label}</label>
                <input
                  type="text"
                  value={meta[key]}
                  onChange={(e) => setMeta({ ...meta, [key]: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
            ))}
          </div>
        )}

        {/* Images to PDF */}
        {tool.id === 'images-to-pdf' && (
          <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'مقاس الصفحة' : 'Page Size'}</label>
              <select
                value={imgPdfSize}
                onChange={(e) => setImgPdfSize(e.target.value as typeof imgPdfSize)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="A4">A4</option>
                <option value="Letter">Letter</option>
                <option value="fit">{isAr ? 'مطابق لأبعاد الصورة' : 'Fit to Image'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'الاتجاه' : 'Orientation'}</label>
              <select
                value={imgPdfOrient}
                onChange={(e) => setImgPdfOrient(e.target.value as typeof imgPdfOrient)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="portrait">{isAr ? 'عمودي (Portrait)' : 'Portrait'}</option>
                <option value="landscape">{isAr ? 'أفقي (Landscape)' : 'Landscape'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? `الهامش (${imgPdfMargin} pt)` : `Margin (${imgPdfMargin} pt)`}
              </label>
              <input
                type="range"
                min={0}
                max={60}
                value={imgPdfMargin}
                onChange={(e) => setImgPdfMargin(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>
        )}

        {/* Word / Markup / Data to PDF */}
        {(tool.id === 'word-to-pdf' || tool.id === 'markup-to-pdf') && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-4 items-center p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              {tool.id === 'markup-to-pdf' && (
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'صيغة الإدخال' : 'Input Format'}</label>
                  <select
                    value={markupKind}
                    onChange={(e) => setMarkupKind(e.target.value as typeof markupKind)}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="md">Markdown (.md)</option>
                    <option value="html">HTML (.html)</option>
                    <option value="txt">Plain Text (.txt)</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">{isAr ? 'اتجاه النص' : 'Text Direction'}</label>
                <select
                  value={textDir}
                  onChange={(e) => setTextDir(e.target.value as typeof textDir)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="auto">{isAr ? 'تلقائي' : 'Auto'}</option>
                  <option value="rtl">{isAr ? 'عربي (من اليمين لليسار RTL)' : 'RTL (Arabic/Hebrew)'}</option>
                  <option value="ltr">{isAr ? 'إنجليزي (من اليسار لليمين LTR)' : 'LTR (English)'}</option>
                </select>
              </div>
            </div>
            {tool.id === 'markup-to-pdf' && files.length === 0 && (
              <textarea
                rows={7}
                value={directText}
                onChange={(e) => setDirectText(e.target.value)}
                className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                placeholder={isAr ? 'أو الصق محتوى Markdown / HTML / نص هنا مباشرة...' : 'Or paste Markdown / HTML / text directly here...'}
              />
            )}
          </div>
        )}

        {/* Data to PDF */}
        {tool.id === 'data-to-pdf' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              {(['json', 'xml', 'yaml'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setDataPdfFormat(fmt)}
                  className={`px-4 py-1.5 rounded-xl font-mono text-xs font-bold uppercase border cursor-pointer ${
                    dataPdfFormat === fmt
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            {files.length === 0 && (
              <textarea
                rows={7}
                dir="ltr"
                value={directText}
                onChange={(e) => setDirectText(e.target.value)}
                className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
              />
            )}
          </div>
        )}

        {/* PDF to Images */}
        {tool.id === 'pdf-to-images' && (
          <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'صيغة الصور' : 'Image Format'}</label>
              <select
                value={pdfImgFormat}
                onChange={(e) => setPdfImgFormat(e.target.value as typeof pdfImgFormat)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="png">PNG (Lossless)</option>
                <option value="jpeg">JPG (Compact)</option>
                <option value="webp">WebP (Modern)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'دقة التصيير (DPI)' : 'Resolution (DPI)'}</label>
              <select
                value={pdfImgDpi}
                onChange={(e) => setPdfImgDpi(Number(e.target.value) as 72 | 150 | 300)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value={72}>72 DPI ({isAr ? 'سريع للويب' : 'Fast Web'})</option>
                <option value={150}>150 DPI ({isAr ? 'متوازن — موصى به' : 'Balanced — Recommended'})</option>
                <option value={300}>300 DPI ({isAr ? 'جودة طباعة فائقة' : 'Ultra Print Quality'})</option>
              </select>
            </div>
          </div>
        )}

        {/* PDF to Excel */}
        {tool.id === 'pdf-to-excel' && (
          <div className="flex gap-2">
            {(['xlsx', 'csv'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setPdfExcelFmt(fmt)}
                className={`px-5 py-2 rounded-xl font-mono text-xs font-bold uppercase border cursor-pointer ${
                  pdfExcelFmt === fmt
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                }`}
              >
                .{fmt}
              </button>
            ))}
          </div>
        )}

        {/* PDF to Text / MD */}
        {tool.id === 'pdf-to-text' && (
          <div className="flex gap-2">
            {(['txt', 'md'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setPdfTextFmt(fmt)}
                className={`px-5 py-2 rounded-xl font-mono text-xs font-bold uppercase border cursor-pointer ${
                  pdfTextFmt === fmt
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                }`}
              >
                {fmt === 'txt' ? 'Plain Text (.txt)' : 'Markdown (.md)'}
              </button>
            ))}
          </div>
        )}

        {/* Spreadsheet Converter */}
        {tool.id === 'spreadsheet-converter' && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-2">
            <label className="block text-xs font-bold">{isAr ? 'التحويل إلى صيغة:' : 'Convert To Format:'}</label>
            <div className="flex flex-wrap gap-2">
              {(['xlsx', 'csv', 'json', 'html', 'md'] as SpreadsheetTarget[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setSheetTarget(fmt)}
                  className={`px-4 py-2 rounded-xl font-mono text-xs font-bold uppercase border cursor-pointer ${
                    sheetTarget === fmt
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Document Converter */}
        {tool.id === 'document-converter' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(['html', 'md', 'txt', 'docx'] as DocTarget[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setDocTarget(fmt)}
                  className={`px-4 py-2 rounded-xl font-mono text-xs font-bold uppercase border cursor-pointer ${
                    docTarget === fmt
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  → {fmt}
                </button>
              ))}
            </div>
            {files.length === 0 && (
              <textarea
                rows={6}
                value={directText}
                onChange={(e) => setDirectText(e.target.value)}
                className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
              />
            )}
          </div>
        )}

        {/* Data Format Converter */}
        {tool.id === 'data-converter' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold">{isAr ? 'من:' : 'From:'}</span>
                <select
                  value={dataFrom}
                  onChange={(e) => setDataFrom(e.target.value as DataFormat)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono uppercase"
                >
                  <option value="json">JSON</option>
                  <option value="yaml">YAML</option>
                  <option value="xml">XML</option>
                  <option value="csv">CSV</option>
                  <option value="base64">Base64</option>
                </select>
              </div>
              <span className="text-slate-400 font-bold">→</span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold">{isAr ? 'إلى:' : 'To:'}</span>
                <select
                  value={dataTo}
                  onChange={(e) => setDataTo(e.target.value as DataFormat)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono uppercase"
                >
                  <option value="json">JSON</option>
                  <option value="yaml">YAML</option>
                  <option value="xml">XML</option>
                  <option value="csv">CSV</option>
                  <option value="base64">Base64</option>
                </select>
              </div>
              <label className="ms-auto text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
                <input
                  type="file"
                  accept=".json,.yaml,.yml,.xml,.csv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) setFiles([e.target.files[0]]);
                  }}
                />
                {isAr ? '+ استيراد من ملف' : '+ Load from file'}
              </label>
            </div>

            <div className="grid md:grid-cols-2 gap-4" dir="ltr">
              <div>
                <div className="text-xs font-mono font-bold text-slate-500 mb-1.5 uppercase">
                  Input ({dataFrom})
                </div>
                <textarea
                  rows={10}
                  value={directText}
                  onChange={(e) => setDirectText(e.target.value)}
                  className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-500 mb-1.5 uppercase">
                  <span>Output ({dataTo})</span>
                  {dataOutput && (
                    <button
                      type="button"
                      onClick={() => copyText(dataOutput)}
                      className="inline-flex items-center gap-1 text-indigo-600 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                <textarea
                  rows={10}
                  readOnly
                  value={dataOutput}
                  className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-900 text-emerald-300 font-mono text-xs"
                  placeholder="Converted output will appear here..."
                />
              </div>
            </div>
          </div>
        )}

        {/* Image Converter */}
        {tool.id === 'image-converter' && (
          <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'الصيغة المستهدفة' : 'Target Format'}</label>
              <div className="flex flex-wrap gap-2">
                {(['webp', 'png', 'jpeg', 'bmp', 'ico'] as ImageTargetFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setImgTarget(fmt)}
                    className={`px-3.5 py-2 rounded-xl font-mono text-xs font-bold uppercase border cursor-pointer ${
                      imgTarget === fmt
                        ? 'bg-fuchsia-600 text-white border-fuchsia-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {fmt === 'jpeg' ? 'JPG' : fmt}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? `الجودة (${Math.round(imgQuality * 100)}%)` : `Quality (${Math.round(imgQuality * 100)}%)`}
              </label>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={imgQuality}
                onChange={(e) => setImgQuality(Number(e.target.value))}
                className="w-full accent-fuchsia-600"
              />
            </div>
          </div>
        )}

        {/* Image Compressor & Resizer */}
        {tool.id === 'image-compressor' && (
          <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? `جودة الضغط (${Math.round(imgQuality * 100)}%)` : `Quality (${Math.round(imgQuality * 100)}%)`}
              </label>
              <input
                type="range"
                min={0.15}
                max={0.98}
                step={0.05}
                value={imgQuality}
                onChange={(e) => setImgQuality(Number(e.target.value))}
                className="w-full accent-rose-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isAr ? 'أقصى عرض (بكسل — اختياري)' : 'Max Width (px — optional)'}
              </label>
              <input
                type="number"
                value={imgMaxWidth}
                onChange={(e) => setImgMaxWidth(e.target.value)}
                placeholder="1920"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">{isAr ? 'صيغة الإخراج' : 'Output Format'}</label>
              <select
                value={imgCompFormat}
                onChange={(e) => setImgCompFormat(e.target.value as typeof imgCompFormat)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="webp">WebP ({isAr ? 'أفضل ضغط' : 'Best Compression'})</option>
                <option value="jpeg">JPG</option>
                <option value="png">PNG</option>
              </select>
            </div>
          </div>
        )}

        {/* ZIP Manager */}
        {tool.id === 'zip-manager' && zipMode === 'create' && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
            <label className="block text-xs font-bold mb-1.5">{isAr ? 'اسم ملف الأرشيف' : 'Archive Filename'}</label>
            <input
              type="text"
              value={zipName}
              onChange={(e) => setZipName(e.target.value)}
              className="w-full sm:w-80 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
            />
          </div>
        )}

        {tool.id === 'zip-manager' && zipMode === 'extract' && zipEntries.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 text-xs font-bold flex items-center gap-2">
              <FileArchive className="w-4 h-4 text-amber-600" />
              {isAr ? `محتويات الأرشيف (${zipEntries.length} عنصر)` : `Archive Contents (${zipEntries.length} items)`}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {zipEntries
                .filter((e) => !e.dir)
                .map((entry) => (
                  <div key={entry.name} className="px-4 py-2.5 flex items-center justify-between text-sm">
                    <div className="truncate">
                      <span className="font-mono text-xs">{entry.name}</span>
                      <span className="ms-2 text-[11px] text-slate-400 font-mono">
                        {formatBytes(entry.size)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!loadedZip) return;
                        const blob = await loadedZip.files[entry.name].async('blob');
                        triggerDownload(blob, entry.name.split('/').pop() || entry.name);
                      }}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'استخراج' : 'Extract'}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* QR Studio */}
        {tool.id === 'qr-generator' && (
          <div className="grid md:grid-cols-2 gap-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 items-center">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {isAr ? 'الرابط أو النص' : 'URL or Text Content'}
                </label>
                <input
                  type="text"
                  value={qrText}
                  onChange={(e) => setQrText(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'لون الرمز' : 'QR Color'}</label>
                  <input
                    type="color"
                    value={qrDark}
                    onChange={(e) => setQrDark(e.target.value)}
                    className="w-full h-9 p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'لون الخلفية' : 'Background'}</label>
                  <input
                    type="color"
                    value={qrLight}
                    onChange={(e) => setQrLight(e.target.value)}
                    className="w-full h-9 p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white cursor-pointer"
                  />
                </div>
              </div>
              {files[0] && (
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'موضع الختم على PDF' : 'PDF Stamp Position'}
                  </label>
                  <select
                    value={qrStampPos}
                    onChange={(e) => setQrStampPos(e.target.value as typeof qrStampPos)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="bottom-right">{isAr ? 'أسفل اليمين' : 'Bottom Right'}</option>
                    <option value="bottom-left">{isAr ? 'أسفل اليسار' : 'Bottom Left'}</option>
                    <option value="top-right">{isAr ? 'أعلى اليمين' : 'Top Right'}</option>
                    <option value="top-left">{isAr ? 'أعلى اليسار' : 'Top Left'}</option>
                  </select>
                </div>
              )}
            </div>
            {qrPreview && (
              <div className="flex flex-col items-center gap-3">
                <img
                  src={qrPreview.pngDataUrl}
                  alt="QR Preview"
                  className="w-44 h-44 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md bg-white p-2"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const b = await fetch(qrPreview.pngDataUrl).then((r) => r.blob());
                      triggerDownload(b, 'qrcode.png');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                  >
                    PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const b = new Blob([qrPreview.svgString], { type: 'image/svg+xml' });
                      triggerDownload(b, 'qrcode.svg');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                  >
                    SVG
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Button Row */}
        {!(tool.id === 'zip-manager' && zipMode === 'extract') && (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => handleRun()}
              className="h-12 px-7 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 flex items-center gap-2.5 transition cursor-pointer"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isAr ? `جاري المعالجة... ${progress}%` : `Processing... ${progress}%`}</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>
                    {tool.id === 'qr-generator' && files[0]
                      ? isAr
                        ? 'ختم QR على ملف PDF'
                        : 'Stamp QR onto PDF'
                      : isAr
                      ? 'تنفيذ العملية الآن'
                      : 'Process Now'}
                  </span>
                </>
              )}
            </button>

            {tool.id === 'metadata-pdf' && files[0] && (
              <button
                type="button"
                disabled={processing}
                onClick={() => handleRun('strip-meta')}
                className="h-12 px-5 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold text-sm cursor-pointer"
              >
                {isAr ? 'مسح جميع البيانات الوصفية (خصوصية)' : 'Strip All Metadata (Privacy)'}
              </button>
            )}
          </div>
        )}

        {/* Progress Bar */}
        {processing && (
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 to-sky-500 transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {/* Result Banner */}
        {result && (
          <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="font-extrabold text-emerald-900 dark:text-emerald-200 truncate">
                  {result.name}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-mono mt-0.5">
                  <span>{formatBytes(result.size)}</span>
                  {savingsPct !== null && savingsPct > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-sans font-bold text-[11px]">
                      {isAr ? `تم توفير ${savingsPct}%` : `Saved ${savingsPct}%`}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => triggerDownload(result.blob, result.name)}
              className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isAr ? 'تحميل الملف' : 'Download File'}</span>
            </button>
          </div>
        )}

        {/* === RICH PREVIEW OUTPUTS === */}

        {/* Text / HTML / Markdown Preview */}
        {textPreview && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs font-bold">
              <span>{isAr ? 'معاينة النص المستخرج' : 'Extracted Content Preview'}</span>
              <button
                type="button"
                onClick={() => copyText(textPreview)}
                className="inline-flex items-center gap-1 text-indigo-600 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
              </button>
            </div>
            <pre className="p-4 max-h-72 overflow-auto text-xs font-mono whitespace-pre-wrap bg-slate-950 text-slate-100">
              {textPreview.slice(0, 6000)}
            </pre>
          </div>
        )}

        {/* Spreadsheet Preview Table */}
        {sheetPreview.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-100 dark:bg-slate-800 font-bold">
                <tr>
                  {sheetPreview[0].map((cell, i) => (
                    <th key={i} className="px-3 py-2 border-b border-slate-200 dark:border-slate-700">
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sheetPreview.slice(1).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* PDF Inspector Report */}
        {inspection && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: isAr ? 'الصفحات' : 'Pages', val: inspection.pageCount },
                { label: isAr ? 'الكلمات' : 'Words', val: inspection.wordCount.toLocaleString() },
                { label: isAr ? 'الأحرف' : 'Characters', val: inspection.charCount.toLocaleString() },
                { label: isAr ? 'حجم الملف' : 'File Size', val: formatBytes(inspection.fileSize) },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800"
                >
                  <p className="text-xs text-slate-500">{stat.label}</p>
                  <p className="text-xl font-extrabold font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-100 dark:bg-slate-800 font-bold">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">{isAr ? 'الأبعاد (pt)' : 'Dimensions (pt)'}</th>
                    <th className="px-3 py-2">{isAr ? 'الاتجاه' : 'Orientation'}</th>
                    <th className="px-3 py-2">{isAr ? 'الكلمات' : 'Words'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {inspection.pages.map((p) => (
                    <tr key={p.page}>
                      <td className="px-3 py-2">{p.page}</td>
                      <td className="px-3 py-2">
                        {p.widthPt} × {p.heightPt}
                      </td>
                      <td className="px-3 py-2">{p.orientation}</td>
                      <td className="px-3 py-2">{p.words}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PDF Comparison View */}
        {comparison && (
          <div className="space-y-4">
            {comparison.diffs.map((d) => (
              <div
                key={d.page}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">
                    {isAr ? `صفحة ${d.page}` : `Page ${d.page}`}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                      d.status === 'same'
                        ? 'bg-emerald-100 text-emerald-700'
                        : d.status === 'modified'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {d.status.toUpperCase()}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-2">
                    <p className="text-[11px] font-bold text-slate-500">
                      {isAr ? 'الملف الأول' : 'File A'}
                    </p>
                    {comparison.pagesA[d.page - 1] && (
                      <img
                        src={comparison.pagesA[d.page - 1].dataUrl}
                        alt="A"
                        className="w-full max-h-60 object-contain bg-white rounded-lg border"
                      />
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-2">
                    <p className="text-[11px] font-bold text-slate-500">
                      {isAr ? 'الملف الثاني' : 'File B'}
                    </p>
                    {comparison.pagesB[d.page - 1] && (
                      <img
                        src={comparison.pagesB[d.page - 1].dataUrl}
                        alt="B"
                        className="w-full max-h-60 object-contain bg-white rounded-lg border"
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
