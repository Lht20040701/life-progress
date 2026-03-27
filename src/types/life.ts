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

export interface DayDecoration {
  specialDescription?: string;
  colorOverride?: string;
  emoji?: string;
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

export interface PeriodCardEntry {
  period: LifePeriod;
  state: PeriodState;
  coveredDays: number;
}

export interface SidebarStat {
  label: string;
  value: string;
}
