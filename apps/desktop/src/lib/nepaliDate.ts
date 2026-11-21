/**
 * Nepali (Bikram Sambat) Date and Number Utilities
 * Multi-year BS calendar table for accurate date conversion without drift.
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
  '9': '९'
};

export const NEPALI_MONTHS = [
  'बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज',
  'कार्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत'
];

export const NEPALI_DAYS = [
  'आइतबार', 'सोमबार', 'मंगलबार', 'बुधबार', 'बिहीबार', 'शुक्रबार', 'शनिबार'
];

// Month lengths for Bikram Sambat years 2078 to 2085
const BS_MONTH_DAYS: Record<number, number[]> = {
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 31, 32, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
};

// Reference point: 2081-01-01 BS = 2024-04-13 AD
const REF_BS_YEAR = 2081;
const REF_BS_MONTH = 1;
const REF_BS_DAY = 1;
const REF_AD_DATE = new Date(Date.UTC(2024, 3, 13)); // Months are 0-indexed in JS Date (3 = April)

export function toNepaliDigits(input: string | number): string {
  const str = String(input);
  return str.replace(/[0-9]/g, (digit) => NEPALI_DIGITS[digit] || digit);
}

export function fromNepaliDigits(input: string): string {
  const reverseMap: Record<string, string> = {
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
    '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
  };
  return input.replace(/[०-९]/g, (char) => reverseMap[char] || char);
}

/**
 * Converts AD Date to Bikram Sambat (BS) date string: YYYY/MM/DD
 */
export function adToBs(date: Date = new Date()): { year: number; month: number; day: number; formatted: string } {
  const targetUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  let diffDays = Math.floor((targetUtc - REF_AD_DATE.getTime()) / (1000 * 60 * 60 * 24));

  let bsYear = REF_BS_YEAR;
  let bsMonth = REF_BS_MONTH;
  let bsDay = REF_BS_DAY + diffDays;

  if (diffDays >= 0) {
    while (true) {
      const monthDays = BS_MONTH_DAYS[bsYear] || BS_MONTH_DAYS[2081];
      const daysInCurrentMonth = monthDays[bsMonth - 1];

      if (bsDay <= daysInCurrentMonth) {
        break;
      }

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
      const monthDays = BS_MONTH_DAYS[bsYear] || BS_MONTH_DAYS[2081];
      bsDay += monthDays[bsMonth - 1];
    }
  }

  const mm = String(bsMonth).padStart(2, '0');
  const dd = String(bsDay).padStart(2, '0');

  return {
    year: bsYear,
    month: bsMonth,
    day: bsDay,
    formatted: `${toNepaliDigits(bsYear)}/${toNepaliDigits(mm)}/${toNepaliDigits(dd)} BS`
  };
}

/**
 * Returns formatted current time in 12-hour format: hh:mm am/pm
 */
export function getCurrentTime(): string {
  const now = new Date();
  let hours = now.getHours();
  const minutes = now.getMinutes();
  const ampm = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const minutesStr = minutes < 10 ? '0' + minutes : String(minutes);
  return `${hours}:${minutesStr} ${ampm}`;
}

export function getCurrentDateBsFormatted(): string {
  const bs = adToBs(new Date());
  const mm = String(bs.month).padStart(2, '0');
  const dd = String(bs.day).padStart(2, '0');
  return `${toNepaliDigits(bs.year)}।${toNepaliDigits(mm)}।${toNepaliDigits(dd)}`;
}
