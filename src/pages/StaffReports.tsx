import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { BulkApprove } from '../components/BulkApprove.tsx';
import { ReportCards, ReportTable } from '../components/ReportTable.tsx';
import {
  BackLink,
  Button,
  EmptyState,
  iconButtonClass,
  inputClass,
  Page,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { downloadTextFile } from '../lib/download.ts';
import { useRouter } from '../lib/router.tsx';
import {
  counted,
  isInGroup,
  REPORTS_PER_PAGE,
  selectReports,
  type ReportFilters,
  type ReportGroup,
  type ReportSort,
} from '../shared/reportList.ts';
import {
  buildReexamRegistryCsv,
  isReexamOpenStatus,
} from '../shared/reexamTemplate.ts';
import { FACULTY_SPECIALIZATIONS, STUDY_YEARS } from '../shared/validation.ts';
import { StaffReport } from './StaffReport.tsx';

type Mode = 'flux' | 'registru';

/** `tone`: the colour that the same status has everywhere else. */
const GROUPS: Record<
  Mode,
  Array<{ id: ReportGroup; label: string; tone?: string }>
> = {
  flux: [
    { id: 'all', label: 'Toate' },
    { id: 'la_titular', label: 'La titular', tone: 'bg-stage-titular' },
    { id: 'la_sme', label: 'La SME', tone: 'bg-stage-sme' },
    { id: 'la_decan', label: 'La decan', tone: 'bg-stage-decan' },
    { id: 'late', label: 'Întârziate' },
  ],
  registru: [
    { id: 'all', label: 'Toate' },
    { id: 'open', label: 'În lucru' },
    { id: 'aprobat', label: 'Aprobate', tone: 'bg-stage-approved' },
    { id: 'respins', label: 'Respinse', tone: 'bg-stage-rejected' },
    {
      id: 'respins_automat',
      label: 'Respinse automat',
      tone: 'bg-stage-rejected',
    },
  ],
};

/**
 * The work queue ("flux") and the full registry share one screen: a list built
 * for hundreds of reports, or one report opened from it. The list keeps its
 * filters, page and scroll position while a report is open.
 */
export function StaffReports({
  mode,
  reportId,
}: {
  mode: Mode;
  reportId?: string;
}) {
  const { user } = useAuth();
  const { reports, config, loading, reload } = useReexamData();
  const { navigate } = useRouter();
  const warningDays = config.slaWarningDays;

  const [filters, setFilters] = useState<ReportFilters>({
    group: mode === 'flux' && user?.role === 'dean' ? 'la_decan' : 'all',
    search: '',
    specialization: '',
    studyYear: '',
    session: '',
  });
  const [sort, setSort] = useState<ReportSort>({
    key: 'date',
    // The queue starts with the longest waiting, the registry with the newest.
    descending: mode === 'registru',
  });
  const [page, setPage] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [approving, setApproving] = useState(false);

  const change = (patch: Partial<ReportFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(0);
    setSelectedIds(new Set());
  };

  const base = mode === 'flux' ? '/reexaminare/flux' : '/reexaminare/registru';
  const inMode =
    mode === 'flux'
      ? reports.filter((r) => isReexamOpenStatus(r.status))
      : reports;
  const list = selectReports(inMode, filters, sort, warningDays);

  // A decided report can leave the list; the next one then takes its place.
  const position = list.findIndex((r) => r.id === reportId);
  const lastPosition = useRef(0);
  useEffect(() => {
    if (position >= 0) lastPosition.current = position;
  }, [position]);

  const listScroll = useRef(0);
  useLayoutEffect(() => {
    if (!reportId) window.scrollTo({ top: listScroll.current });
  }, [reportId]);

  if (reportId) {
    const report = reports.find((r) => r.id === reportId);
    const nextId = (
      position >= 0
        ? list[position + 1]
        : (list[lastPosition.current] ?? list[0])
    )?.id;
    const previousId = position > 0 ? list[position - 1].id : undefined;
    return (
      <main className="mx-auto w-full max-w-7xl px-5 pb-16 pt-6 sm:pt-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <BackLink
            to={base}
            label={mode === 'flux' ? 'De rezolvat' : 'Registru'}
            className="mb-0!"
          />
          {position >= 0 && list.length > 1 && (
            <div className="flex items-center gap-1.5">
              <span className="mr-2 hidden text-sm tabular-nums text-slate-600 sm:inline">
                {position + 1} din {list.length}
              </span>
              <button
                type="button"
                aria-label="Raportul anterior"
                title="Raportul anterior"
                disabled={!previousId}
                onClick={() => navigate(`${base}/${previousId}`)}
                className={iconButtonClass}
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Raportul următor"
                title="Raportul următor"
                disabled={!nextId}
                onClick={() => navigate(`${base}/${nextId}`)}
                className={iconButtonClass}
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        {report ? (
          <StaffReport
            key={report.id}
            report={report}
            base={base}
            nextId={
              mode === 'flux' && nextId !== report.id ? nextId : undefined
            }
          />
        ) : (
          <EmptyState>Raportul nu a fost găsit.</EmptyState>
        )}
      </main>
    );
  }

  const pageCount = Math.max(1, Math.ceil(list.length / REPORTS_PER_PAGE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * REPORTS_PER_PAGE;
  const visible = list.slice(start, start + REPORTS_PER_PAGE);

  // Each role approves together only the stage that is its own.
  const canApproveMany =
    mode === 'flux' &&
    filters.group === (user?.role === 'dean' ? 'la_decan' : 'la_sme');
  const selected = canApproveMany
    ? list.filter((r) => selectedIds.has(r.id))
    : [];

  const sessions = [...new Set(reports.map((r) => r.targetSession))].sort();
  const extraFilters = [
    filters.specialization,
    filters.studyYear,
    filters.session,
  ].filter(Boolean).length;
  const isFiltered = extraFilters > 0 || filters.search.trim() !== '';

  const exportCsv = () =>
    downloadTextFile(
      buildReexamRegistryCsv(list),
      `Registru-Reexaminari-FSSA-${config.academicYear}.csv`,
      'text/csv;charset=utf-8'
    );

  const goToPage = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0 });
  };

  const listProps = {
    reports: visible,
    mode,
    base,
    warningDays,
    onOpen: () => {
      listScroll.current = window.scrollY;
    },
  };

  return (
    <Page
      wide
      title={mode === 'flux' ? 'De rezolvat' : 'Registru'}
      aside={
        <div className="flex gap-1.5">
          {mode === 'registru' && list.length > 0 && (
            <button
              type="button"
              aria-label="Descarcă lista (Excel, CSV)"
              title="Descarcă lista (Excel, CSV)"
              onClick={exportCsv}
              className={iconButtonClass}
            >
              <Download className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label="Reîmprospătează"
            title="Reîmprospătează"
            disabled={loading}
            onClick={() => void reload()}
            className={iconButtonClass}
          >
            <RefreshCw
              className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      }
    >
      <div
        role="group"
        aria-label={mode === 'flux' ? 'Etapa' : 'Status'}
        className="mb-3 flex flex-wrap gap-1.5 lg:grid lg:grid-cols-5 lg:gap-3"
      >
        {GROUPS[mode].map(({ id, label, tone }) => {
          const count = inMode.filter((r) =>
            isInGroup(r, id, warningDays)
          ).length;
          const active = filters.group === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => change({ group: id })}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors lg:flex-col-reverse lg:items-start lg:gap-1.5 lg:rounded-2xl lg:px-6 lg:py-5 lg:text-base ${
                active
                  ? 'bg-brand text-on-brand'
                  : `${tone ?? 'bg-surface'} text-slate-700 hover:bg-raised`
              }`}
            >
              {label}
              <span
                className={`tabular-nums lg:font-display lg:text-4xl lg:font-semibold lg:leading-none ${
                  id === 'late' && count > 0 && !active
                    ? 'text-amber-800'
                    : active
                      ? ''
                      : 'text-slate-900'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="lg:rounded-2xl lg:bg-surface lg:pb-2">
        <div className="mb-2.5 rounded-2xl bg-surface p-3 lg:mb-0 lg:flex lg:gap-3 lg:p-4 lg:pb-0">
          <div className="flex flex-1 gap-2">
            <input
              type="search"
              aria-label="Caută"
              placeholder="Caută nume, disciplină, titular, număr"
              className={inputClass}
              value={filters.search}
              onChange={(e) => change({ search: e.target.value })}
            />
            <button
              type="button"
              aria-label="Filtre"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
              className={`lg:hidden ${iconButtonClass} ${
                extraFilters > 0 ? 'border-brand! bg-brand! text-on-brand!' : ''
              }`}
            >
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div
            className={`gap-2 lg:flex lg:gap-3 ${filtersOpen ? 'mt-2 grid' : 'hidden'}`}
          >
            <select
              aria-label="Specializarea"
              className={`${inputClass} truncate pr-10! lg:w-56`}
              value={filters.specialization}
              onChange={(e) => change({ specialization: e.target.value })}
            >
              <option value="">Toate specializările</option>
              {FACULTY_SPECIALIZATIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Anul de studiu"
              className={`${inputClass} pr-10! lg:w-36`}
              value={filters.studyYear}
              onChange={(e) => change({ studyYear: e.target.value })}
            >
              <option value="">Toți anii</option>
              {STUDY_YEARS.map((y) => (
                <option key={y} value={y}>
                  Anul {y}
                </option>
              ))}
            </select>
            {(sessions.length > 1 || filters.session) && (
              <select
                aria-label="Sesiunea"
                className={`${inputClass} truncate pr-10! lg:w-48`}
                value={filters.session}
                onChange={(e) => change({ session: e.target.value })}
              >
                <option value="">Toate sesiunile</option>
                {sessions.map((s) => (
                  <option key={s} value={s}>
                    {s
                      .replace(/^Sesiunea de /, '')
                      .replace(/^./, (c) => c.toUpperCase())}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {list.length === 0 ? (
          <div className="rounded-2xl bg-surface">
            <EmptyState>
              {isFiltered
                ? 'Niciun raport nu se potrivește.'
                : mode === 'flux'
                  ? 'Nimic de rezolvat aici.'
                  : 'Niciun raport.'}
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="hidden lg:block">
              {/* Stays in view, so the selection and the pages are always at hand. */}
              <div className="sticky top-0 z-30 bg-surface px-2 pt-2">
                <div
                  className={`flex h-14 items-center justify-between gap-4 rounded-lg px-4 ${
                    selected.length > 0
                      ? 'bg-accent pr-1.5 text-on-accent'
                      : 'pr-2'
                  }`}
                >
                  {selected.length > 0 ? (
                    <>
                      <p className="font-medium tabular-nums">
                        {counted(
                          selected.length,
                          'raport selectat',
                          'rapoarte selectate'
                        )}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          className="min-h-11!"
                          onClick={() => setSelectedIds(new Set())}
                        >
                          Renunță
                        </Button>
                        <Button
                          className="min-h-11!"
                          onClick={() => setApproving(true)}
                        >
                          {user?.role === 'dean' ? 'Aprobă' : 'Avizează'}{' '}
                          {selected.length}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="font-medium tabular-nums">
                        {counted(list.length, 'raport', 'rapoarte')}
                        {isFiltered && (
                          <button
                            type="button"
                            onClick={() =>
                              change({
                                search: '',
                                specialization: '',
                                studyYear: '',
                                session: '',
                              })
                            }
                            className="ml-4 cursor-pointer text-sm text-slate-600 underline underline-offset-4"
                          >
                            Șterge filtrele
                          </button>
                        )}
                      </p>
                      <Pager
                        start={start}
                        shown={visible.length}
                        total={list.length}
                        page={currentPage}
                        pageCount={pageCount}
                        onPage={goToPage}
                      />
                    </>
                  )}
                </div>
              </div>
              <ReportTable
                {...listProps}
                sort={sort}
                onSort={(next) => {
                  setSort(next);
                  setPage(0);
                }}
                selection={
                  canApproveMany
                    ? { ids: selectedIds, onChange: setSelectedIds }
                    : undefined
                }
              />
            </div>

            <div className="lg:hidden">
              <ReportCards {...listProps} />
              <div className="mt-3 flex justify-center">
                <Pager
                  start={start}
                  shown={visible.length}
                  total={list.length}
                  page={currentPage}
                  pageCount={pageCount}
                  onPage={goToPage}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {approving && (
        <BulkApprove
          selected={selected}
          onClose={() => {
            setApproving(false);
            setSelectedIds(new Set());
          }}
        />
      )}
    </Page>
  );
}

/** "51–100 din 340" with the two arrows; nothing when all fit on one page. */
function Pager({
  start,
  shown,
  total,
  page,
  pageCount,
  onPage,
}: {
  start: number;
  shown: number;
  total: number;
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
}) {
  if (pageCount === 1) return null;
  return (
    <div className="flex items-center gap-1.5">
      <span className="mr-2 text-sm tabular-nums text-slate-600">
        {start + 1}–{start + shown} din {total}
      </span>
      <button
        type="button"
        aria-label="Pagina anterioară"
        title="Pagina anterioară"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        className={iconButtonClass}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Pagina următoare"
        title="Pagina următoare"
        disabled={page === pageCount - 1}
        onClick={() => onPage(page + 1)}
        className={iconButtonClass}
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
