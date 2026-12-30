import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { getDaysSinceSubmission } from '../shared/reexamTemplate.ts';
import {
  counted,
  isLate,
  type ReportSort,
  type SortKey,
} from '../shared/reportList.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type { ReexaminationReport } from '../shared/types.ts';
import { ReexamStatus } from './ReexamStatus.tsx';

interface ListProps {
  reports: ReexaminationReport[];
  /** "flux" shows how long a report waits, "registru" its number and date. */
  mode: 'flux' | 'registru';
  base: string;
  warningDays: number;
  /** Called right before a report opens. */
  onOpen: () => void;
}

export interface Selection {
  ids: Set<string>;
  onChange: (ids: Set<string>) => void;
}

const disciplineNames = (r: ReexaminationReport) =>
  r.disciplines.map((d) => d.disciplineName).join(', ');

const titularNames = (r: ReexaminationReport) =>
  [...new Set(r.disciplines.map((d) => d.titularName))].join(', ');

/** Days waited; amber once the report is late. */
function Days({
  report,
  late,
}: {
  report: ReexaminationReport;
  late: boolean;
}) {
  return (
    <span
      title={late ? 'Întârziat' : undefined}
      className={`inline-block min-w-11 rounded-lg px-2.5 py-1 text-center font-semibold tabular-nums ${
        late ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-700'
      }`}
    >
      {getDaysSinceSubmission(report.createdAt)}
      {late && <span className="sr-only"> (întârziat)</span>}
    </span>
  );
}

/* ---------- Computers: a table ---------- */

export function ReportTable({
  reports,
  mode,
  base,
  warningDays,
  onOpen,
  sort,
  onSort,
  selection,
}: ListProps & {
  sort: ReportSort;
  onSort: (sort: ReportSort) => void;
  /** Set only when several reports can be approved together. */
  selection?: Selection;
}) {
  const allSelected =
    selection !== undefined && reports.every((r) => selection.ids.has(r.id));

  const toggle = (ids: string[], on: boolean) => {
    if (!selection) return;
    const next = new Set(selection.ids);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    selection.onChange(next);
  };

  const heading = (
    label: string,
    key: SortKey,
    className = '',
    // The column shows days, which grow as the date gets older.
    inverted = false
  ) => {
    const active = sort.key === key;
    const down = sort.descending !== inverted;
    const Arrow = down ? ArrowDown : ArrowUp;
    return (
      <Th
        className={className}
        sort={active ? (down ? 'descending' : 'ascending') : 'none'}
      >
        <button
          type="button"
          onClick={() =>
            onSort({ key, descending: active ? !sort.descending : false })
          }
          className={`-mx-2 inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 hover:bg-slate-100 ${
            active ? 'text-slate-900' : ''
          }`}
        >
          {label}
          {active && <Arrow className="h-4 w-4" aria-hidden="true" />}
        </button>
      </Th>
    );
  };

  return (
    <table className="w-full table-fixed text-left text-sm">
      <thead>
        <tr>
          {selection && (
            <Th className="w-14">
              <label className="-m-2 inline-flex cursor-pointer p-2 align-middle">
                <input
                  type="checkbox"
                  aria-label="Selectează toată pagina"
                  className="h-5 w-5 cursor-pointer accent-brand"
                  checked={allSelected}
                  onChange={(e) =>
                    toggle(
                      reports.map((r) => r.id),
                      e.target.checked
                    )
                  }
                />
              </label>
            </Th>
          )}
          {mode === 'flux'
            ? heading('Zile', 'date', 'w-24', true)
            : heading('Număr', 'number', 'w-32')}
          {heading('Student', 'name', 'w-[32%]')}
          <Th>Discipline și titular</Th>
          {heading(mode === 'flux' ? 'Etapa' : 'Status', 'status', 'w-40')}
          {mode === 'registru' && heading('Depus', 'date', 'w-32')}
          <Th className="w-12">
            <span className="sr-only">Deschide</span>
          </Th>
        </tr>
      </thead>
      <tbody>
        {reports.map((r) => {
          const selected = selection?.ids.has(r.id) ?? false;
          return (
            <tr
              key={r.id}
              className={`relative border-t border-slate-200 ${
                selected ? 'bg-accent/30' : 'hover:bg-raised'
              }`}
            >
              {selection && (
                <Td>
                  {/* Above the link that covers the row. */}
                  <label className="relative z-10 -m-2 inline-flex cursor-pointer p-2 align-middle">
                    <input
                      type="checkbox"
                      aria-label={`Selectează ${r.studentFullName}`}
                      className="h-5 w-5 cursor-pointer accent-brand"
                      checked={selected}
                      onChange={(e) => toggle([r.id], e.target.checked)}
                    />
                  </label>
                </Td>
              )}
              <Td className="tabular-nums">
                {mode === 'flux' ? (
                  <Days report={r} late={isLate(r, warningDays)} />
                ) : (
                  r.registrationNumber || (
                    <span className="text-slate-500">Fără</span>
                  )
                )}
              </Td>
              <Td>
                <Link
                  to={`${base}/${r.id}`}
                  onClick={onOpen}
                  className="block truncate text-base font-semibold after:absolute after:inset-0"
                >
                  {r.studentFullName}
                </Link>
                <span className="block truncate text-slate-500">
                  Anul {r.studyYear}, {r.specialization}
                </span>
              </Td>
              <Td>
                <span className="block truncate text-base">
                  {disciplineNames(r)}
                </span>
                <span className="block truncate text-slate-500">
                  {titularNames(r)}
                </span>
              </Td>
              <Td>
                <ReexamStatus status={r.status} />
              </Td>
              {mode === 'registru' && (
                <Td className="tabular-nums">
                  {formatRomanianDate(r.createdAt)}
                </Td>
              )}
              <Td>
                <ChevronRight
                  className="h-5 w-5 text-slate-400"
                  aria-hidden="true"
                />
              </Td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The column names stay in view, right under the bar above the table. */
function Th({
  className = '',
  sort,
  children,
}: {
  className?: string;
  sort?: 'ascending' | 'descending' | 'none';
  children: ReactNode;
}) {
  return (
    <th
      scope="col"
      aria-sort={sort}
      className={`sticky top-16 z-20 h-11 bg-surface px-3 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-slate-200 font-medium text-slate-500 first:pl-6 last:pr-6 ${className}`}
    >
      {children}
    </th>
  );
}

function Td({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <td className={`px-3 py-2 first:pl-6 last:pr-6 ${className}`}>
      {children}
    </td>
  );
}

/* ---------- Phones: one card for each report ---------- */

export function ReportCards({
  reports,
  mode,
  base,
  warningDays,
  onOpen,
}: ListProps) {
  return (
    <ul className="space-y-2.5">
      {reports.map((r) => {
        const late = isLate(r, warningDays);
        const days = getDaysSinceSubmission(r.createdAt);
        return (
          <li key={r.id}>
            <Link
              to={`${base}/${r.id}`}
              onClick={onOpen}
              className="flex items-center gap-3 rounded-2xl bg-surface p-5"
            >
              <span className="min-w-0 flex-1">
                <span className="block break-words font-display text-lg font-semibold leading-snug">
                  {r.studentFullName}
                </span>
                <span className="mt-0.5 block break-words text-sm text-slate-600">
                  {disciplineNames(r)}
                </span>
                <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm tabular-nums">
                  <ReexamStatus status={r.status} />
                  {mode === 'registru' ? (
                    <span className="text-slate-500">
                      {r.registrationNumber
                        ? `Nr. ${r.registrationNumber}`
                        : formatRomanianDate(r.createdAt)}
                    </span>
                  ) : (
                    <span
                      className={
                        late ? 'font-medium text-amber-800' : 'text-slate-500'
                      }
                    >
                      {days === 0 ? 'depus azi' : counted(days, 'zi', 'zile')}
                      {late && ', întârziat'}
                    </span>
                  )}
                </span>
              </span>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-slate-400"
                aria-hidden="true"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
