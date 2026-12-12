import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Zap,
  Layers,
  Globe2,
  Sparkles,
  CheckCircle2,
  FileStack,
} from 'lucide-react';
import { CATEGORIES, FORMAT_HIGHLIGHTS, TOOLS } from './data/tools';
import { Lang, OutputFile, ToolCategory, ToolDefinition } from './types/tools';
import { Header } from './components/Header';
import { ToolCard } from './components/ToolCard';
import { ToolWorkspace } from './components/ToolWorkspace';
import { HistoryDrawer } from './components/HistoryDrawer';

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [dark, setDark] = useState<boolean>(false);
  const [category, setCategory] = useState<ToolCategory>('all');
  const [search, setSearch] = useState('');
  const [activeTool, setActiveTool] = useState<ToolDefinition | null>(null);
  const [history, setHistory] = useState<OutputFile[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const isAr = lang === 'ar';

  // Sync HTML dir, lang, and dark mode class
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  // Support shareable hash links like #tool/merge-pdf
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#tool/')) {
        const id = hash.replace('#tool/', '');
        const found = TOOLS.find((t) => t.id === id) || null;
        setActiveTool(found);
      } else {
        setActiveTool(null);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const selectTool = (tool: ToolDefinition) => {
    setActiveTool(tool);
    window.location.hash = `tool/${tool.id}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goHome = () => {
    setActiveTool(null);
    if (window.location.hash) {
      window.history.pushState('', document.title, window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOOLS.filter((t) => {
      const matchesCat = category === 'all' || t.category === category;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        t.name.ar.toLowerCase().includes(q) ||
        t.name.en.toLowerCase().includes(q) ||
        t.description.ar.toLowerCase().includes(q) ||
        t.description.en.toLowerCase().includes(q) ||
        t.formats.some((f) => f.toLowerCase().includes(q)) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [category, search]);

  const handleOutputCreated = (out: OutputFile) => {
    setHistory((prev) => [out, ...prev].slice(0, 30));
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Header
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          if (activeTool && val.trim()) goHome();
        }}
        historyCount={history.length}
        onOpenHistory={() => setHistoryOpen(true)}
        onGoHome={goHome}
      />

      <main className="flex-1 w-full min-w-0">
        {activeTool ? (
          <ToolWorkspace
            tool={activeTool}
            lang={lang}
            onBack={goHome}
            onOutputCreated={handleOutputCreated}
          />
        ) : (
          <>
            {/* Hero Section */}
            <section className="relative w-full overflow-hidden border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-950 bg-studio-grid">
              <div className="absolute inset-0 bg-gradient-to-b from-indigo-50/70 via-transparent to-slate-50/90 dark:from-indigo-950/30 dark:via-transparent dark:to-slate-950 pointer-events-none" />
              <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-8 sm:pt-14 sm:pb-12 text-center">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold mb-5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? 'الجيل الجديد من أدوات PDF والمستندات — 30 أداة احترافية ومجانية'
                      : 'Next-Gen PDF, Office, Image & Data Studio — 30 Real Pro Tools'}
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white max-w-4xl mx-auto leading-[1.2]">
                  {isAr ? (
                    <>
                      كل ما تحتاجه لمعالجة{' '}
                      <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500 bg-clip-text text-transparent">
                        ملفات PDF والمستندات والصور
                      </span>{' '}
                      في مكان واحد
                    </>
                  ) : (
                    <>
                      Every Tool for{' '}
                      <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500 bg-clip-text text-transparent">
                        PDF, Office, Images & Data
                      </span>{' '}
                      in One Studio
                    </>
                  )}
                </h1>

                <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
                  {isAr
                    ? 'ادمج، قسّم، اضغط، وقّع، حوّل، وقارن ملفاتك بدعم أكثر من 20 صيغة مختلفة. كل الأدوات تعمل محلياً داخل متصفحك بسرعة فائقة وخصوصية 100% دون رفع ملفاتك لأي خادم.'
                    : 'Merge, split, compress, sign, convert, and compare across 20+ file formats. Everything runs locally in your browser with instant speed and 100% privacy.'}
                </p>

                {/* Key Stats */}
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>{isAr ? '30 أداة حقيقية متكاملة' : '30 Real Working Tools'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-indigo-500" />
                    <span>{isAr ? '+20 صيغة مدعومة' : '20+ Supported Formats'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-sky-500" />
                    <span>{isAr ? 'بدون حدود أو علامات مائية' : 'No Limits or Watermarks'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-violet-500" />
                    <span>{isAr ? 'خصوصية مطلقة 100%' : '100% Client-Side Privacy'}</span>
                  </div>
                </div>

                {/* Clickable Format Pills */}
                <div className="mt-7 flex flex-wrap items-center justify-center gap-1.5 max-w-3xl mx-auto">
                  {FORMAT_HIGHLIGHTS.map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => {
                        setCategory('all');
                        setSearch(search.toLowerCase() === fmt.toLowerCase() ? '' : fmt);
                      }}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border transition cursor-pointer ${
                        search.toLowerCase() === fmt.toLowerCase()
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Category Tabs & Tool Grid */}
            <section className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {CATEGORIES.map((cat) => {
                  const count =
                    cat.id === 'all'
                      ? TOOLS.length
                      : TOOLS.filter((t) => t.category === cat.id).length;
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id)}
                      className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                      }`}
                    >
                      <span>{cat.label[lang]}</span>
                      <span
                        className={`text-[11px] font-mono px-1.5 py-0.5 rounded-md ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredTools.length === 0 ? (
                <div className="text-center py-20 rounded-3xl border border-dashed border-slate-300 dark:border-slate-800">
                  <FileStack className="w-10 h-10 mx-auto text-slate-400 mb-3" />
                  <p className="font-bold text-slate-700 dark:text-slate-300">
                    {isAr ? 'لم يتم العثور على أدوات مطابقة لبحثك' : 'No tools matched your search'}
                  </p>
                  <button
                    onClick={() => {
                      setSearch('');
                      setCategory('all');
                    }}
                    className="mt-3 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'عرض جميع الأدوات' : 'Show all tools'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredTools.map((tool) => (
                    <ToolCard key={tool.id} tool={tool} lang={lang} onSelect={selectTool} />
                  ))}
                </div>
              )}
            </section>

            {/* Why DocForge Pro Strip */}
            <section className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/50 py-14 mt-6">
              <div className="max-w-7xl mx-auto px-4 sm:px-6">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[
                    {
                      icon: ShieldCheck,
                      title: isAr ? 'خصوصية مطلقة بدون خوادم' : 'Zero-Upload Privacy',
                      desc: isAr
                        ? 'تتم معالجة كل ملف داخل ذاكرة متصفحك مباشرة. لا يتم رفع أي مستند سري إلى الإنترنت.'
                        : 'Every operation executes directly in your browser. Confidential files never leave your device.',
                    },
                    {
                      icon: Layers,
                      title: isAr ? 'أكثر من 20 صيغة ملفات' : '20+ File Formats',
                      desc: isAr
                        ? 'يتجاوز PDF ليشمل Word و Excel و CSV و Markdown و HTML و JSON و YAML و XML و WebP و SVG و ICO و ZIP.'
                        : 'Goes far beyond PDF: DOCX, XLSX, CSV, Markdown, HTML, JSON, YAML, XML, WebP, SVG, ICO, and ZIP.',
                    },
                    {
                      icon: Zap,
                      title: isAr ? 'سرعة فائقة وأدوات بصرية' : 'Instant Speed & Visual Tools',
                      desc: isAr
                        ? 'منظم صفحات بصري، لوحة توقيع تفاعلية، مقارن ملفات، ومستعرض أرشيف ZIP بدون انتظار.'
                        : 'Visual page organizer, interactive signature pad, PDF comparator, and ZIP explorer with zero queue.',
                    },
                    {
                      icon: Globe2,
                      title: isAr ? 'دعم عربي وإنجليزي كامل' : 'Full Arabic RTL & English',
                      desc: isAr
                        ? 'واجهة ثنائية اللغة مصممة بعناية مع دعم طباعة العربية في العلامات المائية وتحويل المستندات.'
                        : 'Purpose-built bilingual UI with full Unicode & Arabic RTL rendering in watermarks and PDF exports.',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900"
                    >
                      <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3.5">
                        <item.icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-950 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>DocForge Pro</span>
            <span className="font-normal text-slate-400">
              — {isAr ? 'استوديو المستندات والصيغ المتكامل' : 'Universal Document & Format Studio'}
            </span>
          </div>
          <div>
            {isAr
              ? 'يعمل بالكامل محلياً في متصفحك • 30 أداة احترافية • مجاني بالكامل'
              : '100% Local Browser Engine • 30 Pro Tools • Free Forever'}
          </div>
        </div>
      </footer>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        lang={lang}
        items={history}
        onClear={() => setHistory([])}
      />
    </div>
  );
}
