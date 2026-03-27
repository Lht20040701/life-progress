import type { DayCell, LifeConfig, LifePeriod, LifeSummary, PeriodState } from '../types/life';

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const COLOR_PALETTE = ['#f1c3b2', '#b9d9d7', '#decdb5', '#c9dcba', '#efc2c4', '#c4d8ef'];
const DEFAULT_DAY_COLOR = '#e4e8df';

export const STORAGE_KEY = 'life-progress::config';

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `period-${Math.random().toString(36).slice(2, 10)}`;
}

function parseDate(value: string) {
  return new Date(`${value}T00:00:00`);
}

function isValidDateInput(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseDate(value).getTime());
}

function diffInDays(start: Date, end: Date) {
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.floor((endUtc - startUtc) / MS_PER_DAY);
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function shiftYears(date: Date, years: number) {
  const result = new Date(date);
  result.setFullYear(result.getFullYear() + years);
  return result;
}

function buildAgeParts(birthDate: Date, now: Date) {
  if (now < birthDate) {
    return { years: 0, months: 0 };
  }

  let years = now.getFullYear() - birthDate.getFullYear();
  let months = now.getMonth() - birthDate.getMonth();

  if (now.getDate() < birthDate.getDate()) {
    months -= 1;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years: Math.max(years, 0),
    months: Math.max(months, 0),
  };
}

export function toDateInputValue(date: Date) {
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60 * 1000);
  return localDate.toISOString().slice(0, 10);
}

function normalizePeriod(candidate: unknown, index: number, fallbackDate: string): LifePeriod | null {
  if (!candidate || typeof candidate !== 'object') {
    return null;
  }

  const source = candidate as Partial<LifePeriod>;
  const rawStart = isValidDateInput(source.startDate) ? source.startDate : fallbackDate;
  const rawEnd = isValidDateInput(source.endDate) ? source.endDate : rawStart;
  const start = parseDate(rawStart);
  const end = parseDate(rawEnd);
  const startDate = start <= end ? rawStart : rawEnd;
  const endDate = start <= end ? rawEnd : rawStart;

  return {
    id: typeof source.id === 'string' && source.id ? source.id : createId(),
    label: typeof source.label === 'string' && source.label.trim() ? source.label.trim().slice(0, 24) : `时间段 ${index + 1}`,
    startDate,
    endDate,
    color:
      typeof source.color === 'string' && source.color.trim() ? source.color : COLOR_PALETTE[index % COLOR_PALETTE.length],
  };
}

export function getPeriodBounds(period: LifePeriod) {
  const start = parseDate(period.startDate);
  const end = parseDate(period.endDate);

  if (start <= end) {
    return { start, end };
  }

  return { start: end, end: start };
}

export function sortPeriods(periods: LifePeriod[]) {
  return [...periods].sort((left, right) => {
    const leftBounds = getPeriodBounds(left);
    const rightBounds = getPeriodBounds(right);
    return leftBounds.start.getTime() - rightBounds.start.getTime();
  });
}

function matchPeriodForDate(date: Date, periods: LifePeriod[]) {
  for (let index = periods.length - 1; index >= 0; index -= 1) {
    const period = periods[index];
    const bounds = getPeriodBounds(period);

    if (date >= bounds.start && date <= bounds.end) {
      return period;
    }
  }

  return null;
}

export function createDefaultConfig(): LifeConfig {
  const birthDate = new Date();
  birthDate.setFullYear(birthDate.getFullYear() - 27);
  birthDate.setMonth(5, 18);

  const birthInput = toDateInputValue(birthDate);
  const todayInput = toDateInputValue(new Date());

  return {
    title: '人生方块墙',
    birthDate: birthInput,
    periods: [
      {
        id: createId(),
        label: '童年',
        startDate: birthInput,
        endDate: toDateInputValue(shiftYears(birthDate, 12)),
        color: COLOR_PALETTE[0],
      },
      {
        id: createId(),
        label: '学生时代',
        startDate: toDateInputValue(shiftYears(birthDate, 12)),
        endDate: toDateInputValue(shiftYears(birthDate, 22)),
        color: COLOR_PALETTE[1],
      },
      {
        id: createId(),
        label: '初入社会',
        startDate: toDateInputValue(shiftYears(birthDate, 22)),
        endDate: toDateInputValue(shiftYears(birthDate, 25)),
        color: COLOR_PALETTE[2],
      },
      {
        id: createId(),
        label: '正在发生',
        startDate: toDateInputValue(shiftYears(birthDate, 25)),
        endDate: todayInput,
        color: COLOR_PALETTE[3],
      },
    ],
  };
}

export function sanitizeConfig(candidate: unknown): LifeConfig {
  const fallback = createDefaultConfig();

  if (!candidate || typeof candidate !== 'object') {
    return fallback;
  }

  const source = candidate as Partial<LifeConfig>;
  const birthDate = isValidDateInput(source.birthDate) ? source.birthDate : fallback.birthDate;
  const periods = Array.isArray(source.periods)
    ? sortPeriods(
        source.periods
          .map((period, index) => normalizePeriod(period, index, birthDate))
          .filter((period): period is LifePeriod => period !== null),
      )
    : fallback.periods;

  return {
    title: typeof source.title === 'string' && source.title.trim() ? source.title.trim().slice(0, 30) : fallback.title,
    birthDate,
    periods,
  };
}

export function buildLifeSummary(config: LifeConfig, periods: LifePeriod[], now = new Date()): LifeSummary {
  const safeBirthDate = isValidDateInput(config.birthDate) ? config.birthDate : toDateInputValue(new Date());
  const birthDate = parseDate(safeBirthDate);
  const today = parseDate(toDateInputValue(now));
  const livedDays = clamp(diffInDays(birthDate, today), 0, Number.MAX_SAFE_INTEGER);
  const completedUntil = livedDays > 0 ? addDays(today, -1) : null;
  const age = buildAgeParts(birthDate, now);

  return {
    birthDate,
    today,
    completedUntil,
    ageYears: age.years,
    ageMonths: age.months,
    livedDays,
    currentPeriod: matchPeriodForDate(today, periods),
  };
}

export function buildDayCells(config: LifeConfig, periods: LifePeriod[], now = new Date()): DayCell[] {
  const summary = buildLifeSummary(config, periods, now);

  if (summary.livedDays === 0) {
    return [];
  }

  return Array.from({ length: summary.livedDays }, (_, index) => {
    const date = addDays(summary.birthDate, index);
    const dateInput = toDateInputValue(date);
    const period = matchPeriodForDate(date, periods);

    return {
      id: dateInput,
      date: dateInput,
      color: period?.color ?? DEFAULT_DAY_COLOR,
      periodLabel: period?.label ?? null,
      tooltip: `${dateInput} · ${period?.label ?? '未归类'}`,
    };
  });
}

export function countCoveredDays(period: LifePeriod, birthDate: Date, today: Date) {
  const bounds = getPeriodBounds(period);
  const rangeStart = bounds.start > birthDate ? bounds.start : birthDate;
  const rangeEnd = addDays(bounds.end, 1) < today ? addDays(bounds.end, 1) : today;

  if (rangeEnd <= rangeStart) {
    return 0;
  }

  return diffInDays(rangeStart, rangeEnd);
}

export function getPeriodState(period: LifePeriod, today: Date): PeriodState {
  const bounds = getPeriodBounds(period);

  if (today < bounds.start) {
    return 'future';
  }

  if (today > bounds.end) {
    return 'past';
  }

  return 'current';
}

export function createPeriod(seed: number) {
  const todayInput = toDateInputValue(new Date());

  return {
    id: createId(),
    label: `时间段 ${seed + 1}`,
    startDate: todayInput,
    endDate: todayInput,
    color: COLOR_PALETTE[seed % COLOR_PALETTE.length],
  };
}

export function exportConfig(config: LifeConfig) {
  const payload = JSON.stringify(config, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = 'life-progress-config.json';
  anchor.click();

  URL.revokeObjectURL(url);
}
