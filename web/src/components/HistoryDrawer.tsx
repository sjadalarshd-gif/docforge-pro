import React from 'react';
import { X, Download, Trash2, FileCheck2, Clock } from 'lucide-react';
import { Lang, OutputFile } from '../types/tools';
import { formatBytes, triggerDownload } from '../utils/download';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  items: OutputFile[];
  onClear: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  open,
  onClose,
  lang,
  items,
  onClear,
}) => {
  if (!open) return null;
  const isAr = lang === 'ar';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-s border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-bold text-base text-slate-900 dark:text-white">
              {isAr ? 'سجل الملفات المعالجة' : 'Session Output History'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                onClick={onClear}
                className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isAr ? 'مسح' : 'Clear'}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <FileCheck2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm font-medium">
                {isAr ? 'لا توجد ملفات معالجة بعد في هذه الجلسة.' : 'No processed files in this session yet.'}
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.toolName[lang]} •{' '}
                    <span className="font-mono">{formatBytes(item.size)}</span>
                  </p>
                </div>
                <button
                  onClick={() => triggerDownload(item.blob, item.name)}
                  className="shrink-0 h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isAr ? 'تحميل' : 'Save'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
