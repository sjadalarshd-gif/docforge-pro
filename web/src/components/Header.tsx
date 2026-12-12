import React from 'react';
import {
  Search,
  Moon,
  Sun,
  Languages,
  History,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Lang } from '../types/tools';

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  dark: boolean;
  onToggleDark: () => void;
  search: string;
  onSearchChange: (val: string) => void;
  historyCount: number;
  onOpenHistory: () => void;
  onGoHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  dark,
  onToggleDark,
  search,
  onSearchChange,
  historyCount,
  onOpenHistory,
  onGoHome,
}) => {
  const isAr = lang === 'ar';

  const searchInput = (
    <div className="relative w-full min-w-0">
      <Search
        className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
          isAr ? 'right-3.5' : 'left-3.5'
        }`}
      />
      <input
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={
          isAr
            ? 'ابحث عن أداة أو صيغة (دمج، ضغط، Word، WebP، ZIP...)'
            : 'Search 30+ tools or formats (merge, word, webp, json...)'
        }
        className={`w-full min-w-0 h-10 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition ${
          isAr ? 'pr-10 pl-9' : 'pl-10 pr-9'
        }`}
      />
      {search && (
        <button
          onClick={() => onSearchChange('')}
          className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ${
            isAr ? 'left-3' : 'right-3'
          }`}
          aria-label="Clear search"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl">
      <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6">
        {/* Main top row */}
        <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand */}
          <button
            onClick={onGoHome}
            className="flex items-center gap-2 sm:gap-2.5 group shrink-0 cursor-pointer min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 flex items-center justify-center shadow-md shadow-indigo-500/25 group-hover:scale-105 transition-transform shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="text-start leading-tight">
              <div className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>DocForge</span>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  PRO
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                {isAr ? 'استوديو المستندات والصيغ المتكامل' : 'Universal Document & Format Studio'}
              </p>
            </div>
          </button>

          {/* Desktop inline Search */}
          <div className="hidden md:block flex-1 min-w-0 max-w-md">
            {searchInput}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAr ? 'معالجة محلية 100%' : '100% Private Local'}</span>
            </div>

            <button
              onClick={onOpenHistory}
              className="relative h-9 px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer"
              title={isAr ? 'سجل الملفات المعالجة' : 'Processed Files History'}
            >
              <History className="w-4 h-4" />
              <span className="hidden sm:inline">{isAr ? 'السجل' : 'History'}</span>
              {historyCount > 0 && (
                <span className="min-w-5 h-5 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {historyCount}
                </span>
              )}
            </button>

            <button
              onClick={onToggleLang}
              className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-1 text-xs font-bold transition cursor-pointer"
              title="Switch Language"
            >
              <Languages className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>

            <button
              onClick={onToggleDark}
              className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center transition cursor-pointer"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile full-width Search row */}
        <div className="md:hidden pb-2.5">
          {searchInput}
        </div>
      </div>
    </header>
  );
};
