import React from 'react';
import { ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { Lang, ToolDefinition } from '../types/tools';
import { ToolIcon } from './IconMap';

interface ToolCardProps {
  tool: ToolDefinition;
  lang: Lang;
  onSelect: (tool: ToolDefinition) => void;
}

export const ToolCard: React.FC<ToolCardProps> = ({ tool, lang, onSelect }) => {
  const isAr = lang === 'ar';

  return (
    <button
      onClick={() => onSelect(tool)}
      className="group relative text-start flex flex-col justify-between p-5 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/70 shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-4">
          <div
            className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tool.accent} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}
          >
            <ToolIcon name={tool.icon} className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-1.5">
            {tool.badge && (
              <span
                className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  tool.badge === 'PRO'
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                    : tool.badge === 'VISUAL'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                }`}
              >
                {tool.badge}
              </span>
            )}
            <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center transition-colors">
              {isAr ? <ArrowUpLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
            </span>
          </div>
        </div>

        <h3 className="font-bold text-[15px] text-slate-900 dark:text-white mb-1.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
          {tool.name[lang]}
        </h3>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
          {tool.description[lang]}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-1">
        {tool.formats.slice(0, 5).map((fmt) => (
          <span
            key={fmt}
            className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            {fmt}
          </span>
        ))}
        {tool.formats.length > 5 && (
          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
            +{tool.formats.length - 5}
          </span>
        )}
      </div>
    </button>
  );
};
