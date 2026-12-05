import React, { useState, useEffect, useRef } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import {
  BS_MONTH_DAYS,
  NEPALI_MONTHS,
  ENGLISH_BS_MONTHS,
  NEPALI_DAYS_SHORT,
  ENGLISH_DAYS_SHORT,
  adToBs,
  bsToAd,
  getDaysInBsMonth,
  getBsMonthStartWeekday,
  formatBsDateString,
  parseBsDateString,
  formatAdIsoDate,
  toNepaliDigits,
  to24HourTime,
  from24HourTime,
  getCurrentTime,
} from '../../lib/nepaliDate';
import { useLanguage } from '../../context/LanguageContext';

interface NepaliDatePickerProps {
  id: string;
  value: string;
  onChange: (bsDateStr: string) => void;
  required?: boolean;
  allowClear?: boolean;
  showTodayButton?: boolean;
  placeholder?: string;
}

export const NepaliDatePicker: React.FC<NepaliDatePickerProps> = ({
  id,
  value,
  onChange,
  allowClear = false,
  showTodayButton = true,
  placeholder,
}) => {
  const { language, formatDate } = useLanguage();
  const todayBs = adToBs(new Date());
  const parsed = parseBsDateString(value);

  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [justSetToday, setJustSetToday] = useState(false);
  const [viewYear, setViewYear] = useState<number>(parsed?.year || todayBs.year);
  const [viewMonth, setViewMonth] = useState<number>(parsed?.month || todayBs.month);
  const containerRef = useRef<HTMLDivElement>(null);
  const todayTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const p = parseBsDateString(value);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [value]);

  useEffect(() => {
    return () => {
      if (todayTimerRef.current !== null) {
        window.clearTimeout(todayTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const togglePopover = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        const currentParsed = parseBsDateString(value);
        const nowBs = adToBs(new Date());
        setViewYear(currentParsed?.year || nowBs.year);
        setViewMonth(currentParsed?.month || nowBs.month);
        if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          setOpenUpward(spaceBelow < 320 && rect.top > 320);
        }
      }
      return next;
    });
  };

  const availableYears = Object.keys(BS_MONTH_DAYS).map(Number).sort((a, b) => a - b);
  const daysInMonth = getDaysInBsMonth(viewYear, viewMonth);
  const startWeekday = getBsMonthStartWeekday(viewYear, viewMonth);
  const monthsList = language === 'ne' ? NEPALI_MONTHS : ENGLISH_BS_MONTHS;
  const weekdays = language === 'ne' ? NEPALI_DAYS_SHORT : ENGLISH_DAYS_SHORT;

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      if (BS_MONTH_DAYS[viewYear - 1]) {
        setViewYear(viewYear - 1);
        setViewMonth(12);
      }
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      if (BS_MONTH_DAYS[viewYear + 1]) {
        setViewYear(viewYear + 1);
        setViewMonth(1);
      }
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    onChange(formatBsDateString(viewYear, viewMonth, day));
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const nowBs = adToBs(new Date());
    setViewYear(nowBs.year);
    setViewMonth(nowBs.month);
    onChange(formatBsDateString(nowBs.year, nowBs.month, nowBs.day));
    setIsOpen(false);
    setJustSetToday(true);
    if (todayTimerRef.current !== null) {
      window.clearTimeout(todayTimerRef.current);
    }
    todayTimerRef.current = window.setTimeout(() => {
      setJustSetToday(false);
    }, 1500);
  };

  const handleAdDateSync = (isoDate: string) => {
    if (!isoDate) return;
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3) return;
    const adDate = new Date(parts[0], parts[1] - 1, parts[2]);
    const bs = adToBs(adDate);
    setViewYear(bs.year);
    setViewMonth(bs.month);
    onChange(formatBsDateString(bs.year, bs.month, bs.day));
    setIsOpen(false);
  };

  const displayValue =
    value && value !== '-'
      ? formatDate(value).date
      : placeholder || (language === 'ne' ? 'मिति छान्नुहोस् (BS)' : 'Select BS Date');

  const adSyncValue = parsed ? formatAdIsoDate(bsToAd(parsed.year, parsed.month, parsed.day)) : '';

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1">
        <button
          id={id}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={togglePopover}
          className="flex-1 min-w-0 flex items-center justify-between gap-1.5 text-xs border border-zinc-300 rounded px-2 py-1.5 bg-white hover:border-police-400 text-zinc-900 font-mono nepali-date transition"
        >
          <span className={`truncate ${value && value !== '-' ? 'text-zinc-900 font-medium' : 'text-zinc-600'}`}>
            {displayValue}
          </span>
          <Calendar className="w-3.5 h-3.5 text-police-700 shrink-0" aria-hidden="true" />
        </button>

        {allowClear && value && value !== '-' && (
          <button
            type="button"
            aria-label={language === 'ne' ? 'मिति खाली गर्नुहोस्' : 'Clear date'}
            onClick={() => onChange('-')}
            className="p-1.5 rounded border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-700 shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}

        {showTodayButton && (
          <button
            type="button"
            onClick={handleSelectToday}
            title={language === 'ne' ? 'आजको मिति राख्नुहोस्' : 'Set today date (BS)'}
            className={`px-2 py-1.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1 shrink-0 transition-colors ${
              justSetToday
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-police-200 bg-police-50 hover:bg-police-100 text-police-900'
            }`}
          >
            {justSetToday && <Check className="w-3 h-3" aria-hidden="true" />}
            <span>
              {justSetToday
                ? language === 'ne'
                  ? 'सेट'
                  : 'Set'
                : language === 'ne'
                ? 'आज'
                : 'Today'}
            </span>
          </button>
        )}
      </div>

      {isOpen && (
        <div
          role="dialog"
          aria-label={language === 'ne' ? 'विक्रम सम्वत् पात्रो' : 'Bikram Sambat Calendar Picker'}
          className={`absolute left-0 z-50 w-72 bg-white rounded-lg border border-police-300 shadow-xl p-3 space-y-2.5 text-xs ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {/* Month / Year Header */}
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label={language === 'ne' ? 'अघिल्लो महिना' : 'Previous month'}
              className="p-1 rounded hover:bg-police-50 text-police-800 border border-zinc-200"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                aria-label={language === 'ne' ? 'महिना' : 'BS Month'}
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="text-xs font-bold bg-police-50 border border-police-200 rounded px-1.5 py-1 text-police-950"
              >
                {monthsList.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                aria-label={language === 'ne' ? 'वर्ष' : 'BS Year'}
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="text-xs font-bold font-mono bg-police-50 border border-police-200 rounded px-1.5 py-1 text-police-950"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {language === 'ne' ? toNepaliDigits(y) : y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label={language === 'ne' ? 'अर्को महिना' : 'Next month'}
              className="p-1 rounded hover:bg-police-50 text-police-800 border border-zinc-200"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-zinc-600">
            {weekdays.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: startWeekday }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const isSelected =
                parsed?.year === viewYear && parsed?.month === viewMonth && parsed?.day === day;
              const isToday =
                todayBs.year === viewYear && todayBs.month === viewMonth && todayBs.day === day;

              return (
                <button
                  type="button"
                  key={day}
                  onClick={() => handleSelectDay(day)}
                  className={`py-1.5 rounded text-xs font-mono transition ${
                    isSelected
                      ? 'bg-police-700 text-white font-bold shadow-xs'
                      : isToday
                      ? 'bg-gold-100 text-police-950 font-bold border border-gold-300'
                      : 'hover:bg-police-50 text-zinc-800'
                  }`}
                >
                  {language === 'ne' ? toNepaliDigits(day) : day}
                </button>
              );
            })}
          </div>

          {/* Footer: Today + AD Date Sync */}
          <div className="pt-2 border-t border-zinc-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleSelectToday}
                className="px-2.5 py-1 rounded bg-police-50 hover:bg-police-100 text-police-900 border border-police-200 font-semibold text-[11px]"
              >
                {language === 'ne' ? 'आजको मिति' : 'Today'}
              </button>
              {parsed && (
                <span className="text-[10px] font-mono text-zinc-600">
                  AD: {adSyncValue}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`${id}-ad-sync`} className="text-[10px] font-semibold text-zinc-600 shrink-0">
                {language === 'ne' ? 'AD बाट छान्नुहोस्:' : 'Pick AD Date:'}
              </label>
              <input
                id={`${id}-ad-sync`}
                type="date"
                value={adSyncValue}
                onChange={(e) => handleAdDateSync(e.target.value)}
                className="text-[11px] border border-zinc-300 rounded px-1.5 py-0.5 font-mono text-zinc-900 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface TimePickerFieldProps {
  id: string;
  value: string;
  onChange: (timeStr: string) => void;
  required?: boolean;
}

function parse12HourParts(value: string): { hour12: number; minute: number; period: 'am' | 'pm' } {
  const time24 = to24HourTime(value) || to24HourTime(getCurrentTime()) || '10:00';
  const [hStr, mStr] = time24.split(':');
  const h24 = parseInt(hStr, 10);
  const min = parseInt(mStr, 10);
  const period: 'am' | 'pm' = h24 >= 12 ? 'pm' : 'am';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    hour12: Number.isNaN(hour12) ? 10 : hour12,
    minute: Number.isNaN(min) ? 0 : min,
    period,
  };
}

function format12HourParts(hour12: number, minute: number, period: 'am' | 'pm'): string {
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

export const TimePickerField: React.FC<TimePickerFieldProps> = ({
  id,
  value,
  onChange,
  required = false,
}) => {
  const { language } = useLanguage();
  const time24 = to24HourTime(value);
  const { hour12, minute, period } = parse12HourParts(value);

  const [isOpen, setIsOpen] = useState(false);
  const [justSetNow, setJustSetNow] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (inputRef.current && inputRef.current.value !== time24) {
      inputRef.current.value = time24;
    }
  }, [time24]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const applyFormattedTime = (nextFormatted: string) => {
    const next24 = to24HourTime(nextFormatted);
    if (inputRef.current && next24) {
      inputRef.current.value = next24;
    }
    onChange(nextFormatted);
  };

  const handleSetNow = () => {
    const nowStr = getCurrentTime();
    applyFormattedTime(nowStr);
    setIsOpen(false);
    setJustSetNow(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setJustSetNow(false);
    }, 1500);
  };

  const quickMinutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1">
        <input
          id={id}
          ref={inputRef}
          type="time"
          required={required}
          value={time24}
          onChange={(e) => {
            const rawVal = e.target.value;
            if (!rawVal) {
              if (!required) onChange('');
              return;
            }
            const formatted = from24HourTime(rawVal);
            if (formatted) onChange(formatted);
          }}
          onBlur={() => {
            if (inputRef.current && inputRef.current.value !== time24) {
              inputRef.current.value = time24;
            }
          }}
          className="flex-1 min-w-[96px] text-xs border border-zinc-300 rounded px-2 py-1.5 bg-white font-mono text-zinc-900"
        />
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={language === 'ne' ? 'समय छान्नुहोस्' : 'Open time picker'}
          aria-expanded={isOpen}
          title={language === 'ne' ? 'समय तालिका खोल्नुहोस्' : 'Select hour & minute'}
          className="px-2 py-1.5 rounded border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-700 hover:text-police-800 shrink-0"
        >
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleSetNow}
          title={language === 'ne' ? 'हालको समय राख्नुहोस्' : 'Set current time'}
          className={`min-w-[54px] px-2 py-1.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1 shrink-0 transition-colors ${
            justSetNow
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-police-200 bg-police-50 hover:bg-police-100 text-police-900'
          }`}
        >
          {justSetNow ? (
            <Check className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Clock className="w-3 h-3" aria-hidden="true" />
          )}
          <span>
            {justSetNow
              ? language === 'ne'
                ? 'सेट'
                : 'Set'
              : language === 'ne'
              ? 'अहिले'
              : 'Now'}
          </span>
        </button>
      </div>

      {isOpen && (
        <div
          role="dialog"
          aria-label={language === 'ne' ? 'समय छान्ने तालिका' : 'Time Picker'}
          className="absolute left-0 right-0 sm:right-auto sm:w-64 top-full mt-1 z-50 bg-white border border-zinc-300 rounded-lg shadow-lg p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200">
            <span className="text-xs font-mono font-bold text-zinc-900">
              {format12HourParts(hour12, minute, period).toUpperCase()}
            </span>
            <div className="flex items-center gap-1">
              {(['am', 'pm'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyFormattedTime(format12HourParts(hour12, minute, p))}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    period === p
                      ? 'bg-police-800 text-white border-police-800'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-300 hover:bg-zinc-100'
                  }`}
                >
                  {p.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={language === 'ne' ? 'बन्द गर्नुहोस्' : 'Close time picker'}
                className="p-0.5 rounded text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 ml-0.5"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-zinc-700 mb-1">
              {language === 'ne' ? 'घण्टा (Hour)' : 'Hour'}
            </div>
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => applyFormattedTime(format12HourParts(h, minute, period))}
                  className={`py-1 rounded text-xs font-mono border ${
                    hour12 === h
                      ? 'bg-police-800 text-white border-police-800 font-bold'
                      : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-zinc-700">
                {language === 'ne' ? 'मिनेट (Minute)' : 'Minute'}
              </span>
              <select
                aria-label={language === 'ne' ? 'मिनेट छान्नुहोस्' : 'Select exact minute'}
                value={minute}
                onChange={(e) =>
                  applyFormattedTime(format12HourParts(hour12, Number(e.target.value), period))
                }
                className="text-[11px] font-mono border border-zinc-300 rounded px-1.5 py-0.5 bg-white text-zinc-900"
              >
                {Array.from({ length: 60 }, (_, m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {quickMinutes.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => applyFormattedTime(format12HourParts(hour12, m, period))}
                  className={`py-1 rounded text-[11px] font-mono border ${
                    minute === m
                      ? 'bg-police-800 text-white border-police-800 font-bold'
                      : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {String(m).padStart(2, '0')}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-200 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleSetNow}
              className="text-[11px] font-semibold text-police-800 hover:underline"
            >
              {language === 'ne' ? 'हालको समय राख्नुहोस्' : 'Use Current Time'}
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-2 py-1 rounded text-[11px] font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800"
            >
              {language === 'ne' ? 'बन्द' : 'Done'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
