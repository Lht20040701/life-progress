export interface LifePeriod {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  color: string;
}

export interface LifeConfig {
  title: string;
  birthDate: string;
  periods: LifePeriod[];
}

export interface LifeSummary {
  birthDate: Date;
  today: Date;
  completedUntil: Date | null;
  ageYears: number;
  ageMonths: number;
  livedDays: number;
  currentPeriod: LifePeriod | null;
}

export interface DayCell {
  id: string;
  date: string;
  color: string;
  periodLabel: string | null;
  tooltip: string;
}

export type PeriodState = 'past' | 'current' | 'future';
