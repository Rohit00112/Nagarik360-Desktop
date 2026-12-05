/**
 * Nepali (Bikram Sambat) Date, Fiscal Year, and Number Utilities (2070 BS - 2100 BS)
 */

export const NEPALI_DIGITS: Record<string, string> = {
  '0': '०',
  '1': '१',
  '2': '२',
  '3': '३',
  '4': '४',
  '5': '५',
  '6': '६',
  '7': '७',
  '8': '८',
  '9': '९',
};

export const NEPALI_MONTHS = [
  'बैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कार्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
];

export const ENGLISH_BS_MONTHS = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

export const NEPALI_DAYS = [
  'आइतबार',
  'सोमबार',
  'मंगलबार',
  'बुधबार',
  'बिहीबार',
  'शुक्रबार',
  'शनिबार',
];

export const NEPALI_DAYS_SHORT = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'];
export const ENGLISH_DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Official Bikram Sambat month lengths for BS 2070 to BS 2100 (31-year coverage)
export const BS_MONTH_DAYS: Record<number, number[]> = {
  2070: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2071: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2072: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2073: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2074: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2087: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2088: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2090: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2091: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2092: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2093: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2094: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2095: [31, 31, 32, 31, 31, 31, 30, 29, 30, 30, 30, 30],
  2096: [30, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2097: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2098: [31, 31, 32, 31, 31, 31, 29, 30, 29, 30, 29, 31],
  2099: [31, 31, 32, 31, 31, 31, 30, 29, 29, 30, 30, 30],
  2100: [31, 32, 31, 32, 30, 31, 30, 29, 30, 29, 30, 30],
};

export const MIN_BS_YEAR = 2070;
export const MAX_BS_YEAR = 2100;

// Reference point: 2081-01-01 BS = 2024-04-13 AD
const REF_BS_YEAR = 2081;
const REF_BS_MONTH = 1;
const REF_BS_DAY = 1;
const REF_AD_DATE = new Date(Date.UTC(2024, 3, 13));

export function toNepaliDigits(input: string | number): string {
  const str = String(input);
  return str.replace(/[0-9]/g, (digit) => NEPALI_DIGITS[digit] || digit);
}

export function fromNepaliDigits(input: string): string {
  const reverseMap: Record<string, string> = {
    '०': '0',
    '१': '1',
    '२': '2',
    '३': '3',
    '४': '4',
    '५': '5',
    '६': '6',
    '७': '7',
    '८': '8',
    '९': '9',
  };
  return input.replace(/[०-९]/g, (char) => reverseMap[char] || char);
}

export function adToBs(date: Date = new Date()): { year: number; month: number; day: number; formatted: string } {
  const targetUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.floor((targetUtc - REF_AD_DATE.getTime()) / (1000 * 60 * 60 * 24));

  let bsYear = REF_BS_YEAR;
  let bsMonth = REF_BS_MONTH;
  let bsDay = REF_BS_DAY + diffDays;

  if (diffDays >= 0) {
    while (true) {
      const monthDays = BS_MONTH_DAYS[bsYear] || BS_MONTH_DAYS[2083];
      const daysInCurrentMonth = monthDays[bsMonth - 1];
      if (bsDay <= daysInCurrentMonth) break;
      bsDay -= daysInCurrentMonth;
      bsMonth++;
      if (bsMonth > 12) {
        bsMonth = 1;
        bsYear++;
      }
    }
  } else {
    while (bsDay <= 0) {
      bsMonth--;
      if (bsMonth < 1) {
        bsMonth = 12;
        bsYear--;
      }
      const monthDays = BS_MONTH_DAYS[bsYear] || BS_MONTH_DAYS[2083];
      bsDay += monthDays[bsMonth - 1];
    }
  }

  return {
    year: bsYear,
    month: bsMonth,
    day: bsDay,
    formatted: formatBsDateString(bsYear, bsMonth, bsDay),
  };
}

export function bsToAd(bsYear: number, bsMonth: number, bsDay: number): Date {
  let totalDays = 0;

  if (bsYear >= REF_BS_YEAR) {
    for (let y = REF_BS_YEAR; y < bsYear; y++) {
      const mDays = BS_MONTH_DAYS[y] || BS_MONTH_DAYS[2083];
      totalDays += mDays.reduce((acc, v) => acc + v, 0);
    }
    const currMonths = BS_MONTH_DAYS[bsYear] || BS_MONTH_DAYS[2083];
    for (let m = 1; m < bsMonth; m++) {
      totalDays += currMonths[m - 1];
    }
    totalDays += bsDay - 1;
  } else {
    for (let y = bsYear; y < REF_BS_YEAR; y++) {
      const mDays = BS_MONTH_DAYS[y] || BS_MONTH_DAYS[2083];
      totalDays -= mDays.reduce((acc, v) => acc + v, 0);
    }
    const currMonths = BS_MONTH_DAYS[bsYear] || BS_MONTH_DAYS[2083];
    for (let m = 1; m < bsMonth; m++) {
      totalDays += currMonths[m - 1];
    }
    totalDays += bsDay - 1;
  }

  return new Date(REF_AD_DATE.getTime() + totalDays * 24 * 60 * 60 * 1000);
}

export function getBsMonthDays(bsYear: number, bsMonth: number): number {
  const yearArr = BS_MONTH_DAYS[bsYear] || BS_MONTH_DAYS[2083];
  return yearArr[Math.max(0, Math.min(11, bsMonth - 1))];
}

export const getDaysInBsMonth = getBsMonthDays;

export function getBsFirstDayWeekday(bsYear: number, bsMonth: number): number {
  const ad = bsToAd(bsYear, bsMonth, 1);
  return ad.getUTCDay();
}

export const getBsMonthStartWeekday = getBsFirstDayWeekday;

export function formatAdIsoDate(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatBsDateString(bsYear: number, bsMonth: number, bsDay: number): string {
  const mStr = String(bsMonth).padStart(2, '0');
  const dStr = String(bsDay).padStart(2, '0');
  return toNepaliDigits(`${bsYear}।${mStr}।${dStr}`);
}

export function parseBsDateString(raw?: string | null): { year: number; month: number; day: number } | null {
  if (!raw || raw === '-') return null;
  const ascii = fromNepaliDigits(raw.trim());
  const parts = ascii.split(/[।/.\-\s]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day) || year < 2000 || month < 1 || month > 12 || day < 1 || day > 32) {
    return null;
  }
  return { year, month, day };
}

export function normalizeBsIso(raw?: string | null): string | null {
  const p = parseBsDateString(raw);
  if (!p) return null;
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function deriveFiscalYearBs(raw?: string | null): string {
  const p = parseBsDateString(raw) || adToBs(new Date());
  const startYear = p.month >= 4 ? p.year : p.year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}/${endShort}`;
}

export function getCurrentFiscalYearBs(): string {
  return deriveFiscalYearBs(getCurrentDateBsFormatted());
}

export function getCurrentBsMonthRange(): { fromBs: string; toBs: string } {
  const now = adToBs(new Date());
  const lastDay = getBsMonthDays(now.year, now.month);
  return {
    fromBs: formatBsDateString(now.year, now.month, 1),
    toBs: formatBsDateString(now.year, now.month, lastDay),
  };
}

export function getCurrentTime24(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function parseTimeTo24(raw?: string | null): string {
  if (!raw || raw === '-') return '';
  const clean = fromNepaliDigits(raw.trim().toLowerCase());
  const match = clean.match(/^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i);
  if (!match) return '';
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const ampm = match[3]?.toLowerCase();
  if (ampm === 'pm' && hours < 12) hours += 12;
  if (ampm === 'am' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return '';
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function format24To12Hour(time24: string): string {
  if (!time24) return '';
  const parts = fromNepaliDigits(time24).split(':');
  if (parts.length < 2) return time24;
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1].padStart(2, '0');
  if (isNaN(hours)) return time24;
  const ampm = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes} ${ampm}`;
}

export const to24HourTime = parseTimeTo24;
export const from24HourTime = format24To12Hour;

export function getCurrentTime(): string {
  return format24To12Hour(getCurrentTime24());
}

export function getCurrentDateBsFormatted(): string {
  const bs = adToBs(new Date());
  return formatBsDateString(bs.year, bs.month, bs.day);
}
