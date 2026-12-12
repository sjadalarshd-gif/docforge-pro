import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, Trash2, ArrowUp, ArrowDown, Plus } from 'lucide-react';
import { Lang } from '../types/tools';
import { formatBytes } from '../utils/download';

interface DropzoneProps {
  lang: Lang;
  accept: string;
  multiple: boolean;
  files: File[];
  onFilesChange: (files: File[]) => void;
  label?: string;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  lang,
  accept,
  multiple,
  files,
  onFilesChange,
  label,
}) => {
  const isAr = lang === 'ar';
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleIncoming = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    const arr = Array.from(incoming);
    if (multiple) {
      onFilesChange([...files, ...arr]);
    } else {
      onFilesChange([arr[0]]);
    }
  };

  const moveFile = (index: number, delta: -1 | 1) => {
    const next = [...files];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onFilesChange(next);
  };

  const removeFile = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleIncoming(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`relative rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center cursor-pointer transition-all ${
          dragging
            ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-500/10 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-900/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            handleIncoming(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="w-14 h-14 mx-auto mb-3.5 rounded-2xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <UploadCloud className="w-7 h-7" />
        </div>
        <p className="text-base font-bold text-slate-900 dark:text-white mb-1">
          {label ||
            (isAr
              ? multiple
                ? 'اسحب وأفلت الملفات هنا، أو اضغط للاختيار'
                : 'اسحب وأفلت الملف هنا، أو اضغط للاختيار'
              : multiple
              ? 'Drag & drop files here, or click to browse'
              : 'Drag & drop a file here, or click to browse')}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isAr
            ? 'تتم المعالجة محلياً داخل متصفحك — ملفاتك لا تغادر جهازك أبداً'
            : 'Processed 100% locally in your browser — your files never leave your device'}
        </p>
      </div>

      {files.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>
              {isAr ? `الملفات المحددة (${files.length})` : `Selected Files (${files.length})`}
            </span>
            <div className="flex items-center gap-2">
              {multiple && (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isAr ? 'إضافة المزيد' : 'Add more'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onFilesChange([])}
                className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                {isAr ? 'مسح الكل' : 'Clear all'}
              </button>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {files.map((file, idx) => (
              <div
                key={`${file.name}-${file.size}-${idx}`}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {file.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {formatBytes(file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {multiple && files.length > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveFile(idx, -1)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                        title={isAr ? 'تحريك للأعلى' : 'Move up'}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === files.length - 1}
                        onClick={() => moveFile(idx, 1)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                        title={isAr ? 'تحريك للأسفل' : 'Move down'}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                    title={isAr ? 'إزالة' : 'Remove'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
