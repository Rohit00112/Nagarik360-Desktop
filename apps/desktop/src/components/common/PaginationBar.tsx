import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}) => {
  const { language, formatNum } = useLanguage();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="px-4 py-2.5 bg-police-50/50 border-t border-police-200 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
      <div className="text-zinc-700 font-medium">
        {language === 'ne'
          ? `देखाउँदै ${formatNum(start)} देखि ${formatNum(end)} (कुल ${formatNum(totalItems)} मध्ये)`
          : `Showing ${start} to ${end} of ${totalItems} entries`}
      </div>

      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <select
            aria-label={language === 'ne' ? 'प्रति पृष्ठ संख्या' : 'Rows per page'}
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="text-xs bg-white border border-zinc-300 rounded px-2 py-1 text-zinc-800 font-medium"
          >
            {[25, 50, 100, 250].map((sz) => (
              <option key={sz} value={sz}>
                {language === 'ne' ? `${formatNum(sz)} प्रति पृष्ठ` : `${sz} / page`}
              </option>
            ))}
          </select>
        )}

        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label={language === 'ne' ? 'अघिल्लो पृष्ठ' : 'Previous page'}
            className="p-1.5 rounded bg-white border border-zinc-300 hover:bg-zinc-50 disabled:opacity-40 text-zinc-800"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="px-2.5 py-1 font-semibold text-police-950">
            {language === 'ne'
              ? `पृष्ठ ${formatNum(page)} / ${formatNum(totalPages)}`
              : `Page ${page} of ${totalPages}`}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label={language === 'ne' ? 'अर्को पृष्ठ' : 'Next page'}
            className="p-1.5 rounded bg-white border border-zinc-300 hover:bg-zinc-50 disabled:opacity-40 text-zinc-800"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
