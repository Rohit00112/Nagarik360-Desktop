import React from 'react';
import { Calendar, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  getCurrentDateBsFormatted,
  getCurrentBsMonthRange,
  getCurrentFiscalYearBs,
} from '../../lib/nepaliDate';
import { NepaliDatePicker } from './DateTimePickers';

export type DatePreset = 'all' | 'today' | 'month' | 'fy' | 'custom';

interface BsDateRangeFilterProps {
  preset: DatePreset;
  dateFromBs: string;
  dateToBs: string;
  fiscalYearBs: string;
  onChange: (next: {
    preset: DatePreset;
    dateFromBs: string;
    dateToBs: string;
    fiscalYearBs: string;
  }) => void;
}

export const BsDateRangeFilter: React.FC<BsDateRangeFilterProps> = ({
  preset,
  dateFromBs,
  dateToBs,
  fiscalYearBs,
  onChange,
}) => {
  const { language, formatNum } = useLanguage();
  const currentFy = getCurrentFiscalYearBs();

  const applyPreset = (p: DatePreset) => {
    if (p === 'all') {
      onChange({ preset: 'all', dateFromBs: '', dateToBs: '', fiscalYearBs: '' });
      return;
    }
    if (p === 'today') {
      const today = getCurrentDateBsFormatted();
      onChange({ preset: 'today', dateFromBs: today, dateToBs: today, fiscalYearBs: '' });
      return;
    }
    if (p === 'month') {
      const { fromBs, toBs } = getCurrentBsMonthRange();
      onChange({ preset: 'month', dateFromBs: fromBs, dateToBs: toBs, fiscalYearBs: '' });
      return;
    }
    if (p === 'fy') {
      onChange({ preset: 'fy', dateFromBs: '', dateToBs: '', fiscalYearBs: currentFy });
      return;
    }
    onChange({ preset: 'custom', dateFromBs, dateToBs, fiscalYearBs: '' });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs no-print">
      <div className="inline-flex items-center gap-1 bg-police-50 p-1 rounded-md border border-police-200">
        <Calendar className="w-3.5 h-3.5 text-police-700 ml-1" aria-hidden="true" />
        {[
          { id: 'all' as DatePreset, ne: 'सबै मिति', en: 'All Dates' },
          { id: 'today' as DatePreset, ne: 'आज', en: 'Today' },
          { id: 'month' as DatePreset, ne: 'यो महिना', en: 'This Month' },
          {
            id: 'fy' as DatePreset,
            ne: `आ.व. ${formatNum(currentFy)}`,
            en: `FY ${currentFy}`,
          },
          { id: 'custom' as DatePreset, ne: 'मिति अवधि', en: 'Custom Range' },
        ].map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => applyPreset(btn.id)}
            className={`px-2 py-1 rounded text-[11px] font-semibold transition ${
              preset === btn.id
                ? 'bg-police-700 text-white shadow-2xs'
                : 'text-police-900 hover:bg-police-100'
            }`}
          >
            {language === 'ne' ? btn.ne : btn.en}
          </button>
        ))}
      </div>

      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <NepaliDatePicker
              id="bs-filter-from"
              value={dateFromBs}
              onChange={(val) =>
                onChange({ preset: 'custom', dateFromBs: val, dateToBs, fiscalYearBs: '' })
              }
              placeholder={language === 'ne' ? 'देखि (BS)' : 'From (BS)'}
            />
          </div>
          <span className="text-zinc-500 font-semibold">-</span>
          <div className="w-40">
            <NepaliDatePicker
              id="bs-filter-to"
              value={dateToBs}
              onChange={(val) =>
                onChange({ preset: 'custom', dateFromBs, dateToBs: val, fiscalYearBs: '' })
              }
              placeholder={language === 'ne' ? 'सम्म (BS)' : 'To (BS)'}
            />
          </div>
          {(dateFromBs || dateToBs) && (
            <button
              type="button"
              onClick={() => applyPreset('all')}
              aria-label="Clear date range"
              className="p-1.5 rounded border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-600"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
