import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Type, Upload } from 'lucide-react';
import { Lang } from '../types/tools';

interface SignaturePadProps {
  lang: Lang;
  onChange: (pngDataUrl: string | null) => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({ lang, onChange }) => {
  const isAr = lang === 'ar';
  const [mode, setMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [color, setColor] = useState('#1e293b');
  const [typedText, setTypedText] = useState(isAr ? 'توقيعي الإلكتروني' : 'John Doe');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const ctx = canvas.getContext('2d')!;
    const { x, y } = getPos(e);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d')!;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current || !canvasRef.current) return;
    drawingRef.current = false;
    onChange(canvasRef.current.toDataURL('image/png'));
  };

  useEffect(() => {
    if (mode !== 'type') return;
    const c = document.createElement('canvas');
    c.width = 600;
    c.height = 180;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = color;
    ctx.font = 'italic 700 54px Georgia, Cairo, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedText || 'Signature', 300, 90);
    onChange(c.toDataURL('image/png'));
  }, [mode, typedText, color, onChange]);

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onChange(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode('draw')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              mode === 'draw' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-xs' : 'text-slate-500'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            {isAr ? 'رسم باليد' : 'Draw'}
          </button>
          <button
            type="button"
            onClick={() => setMode('type')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              mode === 'type' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            {isAr ? 'كتابة' : 'Type'}
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              mode === 'upload' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            {isAr ? 'رفع صورة' : 'Upload'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {['#1e293b', '#1d4ed8', '#be123c', '#047857'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              style={{ backgroundColor: c }}
              className={`w-6 h-6 rounded-full cursor-pointer ring-offset-2 dark:ring-offset-slate-900 ${
                color === c ? 'ring-2 ring-indigo-500 scale-110' : ''
              }`}
              aria-label={c}
            />
          ))}
          {mode === 'draw' && (
            <button
              type="button"
              onClick={clearCanvas}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              {isAr ? 'مسح' : 'Clear'}
            </button>
          )}
        </div>
      </div>

      {mode === 'draw' && (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden">
          <canvas
            ref={canvasRef}
            width={640}
            height={190}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="w-full h-44 touch-none cursor-crosshair"
          />
        </div>
      )}

      {mode === 'type' && (
        <div className="space-y-2">
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            placeholder={isAr ? 'اكتب اسمك للتوقيع...' : 'Type your signature...'}
          />
          <div
            className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-3xl italic font-bold font-serif"
            style={{ color }}
          >
            {typedText || 'Signature'}
          </div>
        </div>
      )}

      {mode === 'upload' && (
        <label className="block p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center cursor-pointer hover:border-indigo-500">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
          <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            {isAr ? 'اضغط لرفع صورة التوقيع (PNG شفاف مفضل)' : 'Click to upload signature image (Transparent PNG preferred)'}
          </span>
        </label>
      )}
    </div>
  );
};
