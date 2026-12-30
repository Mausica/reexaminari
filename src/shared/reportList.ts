import {
  getDaysSinceSubmission,
  isReexamOpenStatus,
} from './reexamTemplate.ts';
import type { ReexaminationReport, ReexamStatus } from './types.ts';

/** Searching, filtering, sorting and numbering for a list of many reports. */

export const REPORTS_PER_PAGE = 50;

/** One button above the list: a stage, an outcome, or everything. */
export type ReportGroup = 'all' | 'open' | 'late' | ReexamStatus;

export interface ReportFilters {
  group: ReportGroup;
  search: string;
  specialization: string;
  studyYear: string;
  session: string;
}

export type SortKey = 'date' | 'name' | 'status' | 'number';

export interface ReportSort {
  key: SortKey;
  descending: boolean;
}

export function isLate(
  report: ReexaminationReport,
  warningDays: number
): boolean {
  return (
    isReexamOpenStatus(report.status) &&
    getDaysSinceSubmission(report.createdAt) >= warningDays
  );
}

export function isInGroup(
  report: ReexaminationReport,
  group: ReportGroup,
  warningDays: number
): boolean {
  if (group === 'all') return true;
  if (group === 'open') return isReexamOpenStatus(report.status);
  if (group === 'late') return isLate(report, warningDays);
  return report.status === group;
}

/** Lower case and without diacritics, so "stefan" also finds "Ștefan". */
function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Every word has to appear somewhere in the report. */
function matchesSearch(report: ReexaminationReport, words: string[]): boolean {
  if (words.length === 0) return true;
  const text = plain(
    [
      report.studentFullName,
      report.studentEmail,
      report.registrationNumber || '',
      ...report.disciplines.flatMap((d) => [d.disciplineName, d.titularName]),
    ].join(' ')
  );
  return words.every((word) => text.includes(word));
}

const STATUS_ORDER: ReexamStatus[] = [
  'la_titular',
  'la_sme',
  'la_decan',
  'aprobat',
  'respins',
  'respins_automat',
];

function numberOf(report: ReexaminationReport): number {
  return Number(/(\d+)/.exec(report.registrationNumber || '')?.[1] || 0);
}

const byName = new Intl.Collator('ro').compare;

export function selectReports(
  reports: ReexaminationReport[],
  filters: ReportFilters,
  sort: ReportSort,
  warningDays: number
): ReexaminationReport[] {
  const words = plain(filters.search).split(/\s+/).filter(Boolean);
  const direction = sort.descending ? -1 : 1;
  const compare = (a: ReexaminationReport, b: ReexaminationReport) =>
    sort.key === 'name'
      ? byName(a.studentFullName, b.studentFullName)
      : sort.key === 'status'
        ? STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
        : sort.key === 'number'
          ? numberOf(a) - numberOf(b)
          : a.createdAt.localeCompare(b.createdAt);
  return reports
    .filter(
      (r) =>
        isInGroup(r, filters.group, warningDays) &&
        (!filters.specialization ||
          r.specialization === filters.specialization) &&
        (!filters.studyYear || r.studyYear === filters.studyYear) &&
        (!filters.session || r.targetSession === filters.session) &&
        matchesSearch(r, words)
    )
    .sort(
      (a, b) =>
        direction * compare(a, b) || a.createdAt.localeCompare(b.createdAt)
    );
}

/** Free numbers, after both the report count and the numbers in use. */
export function nextRegistrationNumbers(
  reports: ReexaminationReport[],
  count: number
): string[] {
  const last = reports.reduce(
    (max, r) =>
      Math.max(
        max,
        Number(/^R-(\d+)\//.exec(r.registrationNumber || '')?.[1] || 0)
      ),
    100 + reports.length
  );
  return Array.from({ length: count }, (_, i) => `R-${last + 1 + i}/FSSA`);
}

/** The words after a number: "1 raport", "5 rapoarte", "22 de rapoarte". */
export function counted(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`;
  const rest = n % 100;
  return n === 0 || (rest > 0 && rest < 20)
    ? `${n} ${many}`
    : `${n} de ${many}`;
}
