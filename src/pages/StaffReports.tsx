import { useState } from 'react';
import { Check, Copy, Download, Mail, RefreshCw } from 'lucide-react';
import { ReportDocument } from '../components/DocumentSheet.tsx';
import { ReexamStatus } from '../components/ReexamStatus.tsx';
import { ReexamTimeline } from '../components/ReexamTimeline.tsx';
import { DisciplineList, PdfButton } from '../components/ReportParts.tsx';
import {
  BackLink,
  Button,
  buttonClass,
  Disclosure,
  EmptyState,
  Field,
  inputClass,
  Notice,
  Sheet,
  useToast,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { downloadTextFile } from '../lib/download.ts';
import { friendlyError } from '../lib/errors.ts';
import {
  decideDeanReexamDoc,
  decideSmeReexamDoc,
  decideTitularReexamDoc,
} from '../lib/reexamService.ts';
import { Link, useRouter } from '../lib/router.tsx';
import {
  buildNotificationDraft,
  buildReexamRegistryCsv,
  getDaysSinceSubmission,
  isReexamOpenStatus,
} from '../shared/reexamTemplate.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type { ReexaminationReport, ReexamStatus as Status } from '../shared/types.ts';
import { REEXAM_MAX_PER_YEAR, REEXAM_STATUS_LABELS } from '../shared/validation.ts';

type Mode = 'flux' | 'registru';

const STAGES: Array<{ id: 'all' | Status; label: string }> = [
  { id: 'all', label: 'Toate' },
  { id: 'la_titular', label: 'Titular' },
  { id: 'la_sme', label: 'SME' },
  { id: 'la_decan', label: 'Decan' },
];

function formatDays(n: number): string {
  if (n === 1) return '1 zi';
  return n === 0 || (n % 100 > 0 && n % 100 < 20) ? `${n} zile` : `${n} de zile`;
}

/**
 * The work queue ("flux") and the full registry share one screen:
 * phones show either the list or one report, computers show both.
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
  const [stage, setStage] = useState<'all' | Status>(
    user?.role === 'dean' ? 'la_decan' : 'all'
  );
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const base =
    mode === 'flux' ? '/reexaminare/flux' : '/reexaminare/registru';
  const open = reports.filter((r) => isReexamOpenStatus(r.status));
  const late = open.filter(
    (r) => getDaysSinceSubmission(r.createdAt) >= config.slaWarningDays
  );

  const query = search.trim().toLowerCase();
  const list =
    mode === 'flux'
      ? open
          .filter((r) => stage === 'all' || r.status === stage)
          // The longest waiting comes first.
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      : reports.filter(
          (r) =>
            (status === 'all' || r.status === status) &&
            (!query ||
              [
                r.studentFullName,
                r.studentEmail,
                r.registrationNumber || '',
                r.targetSession,
                ...r.disciplines.map((d) => d.disciplineName),
              ].some((text) => text.toLowerCase().includes(query)))
        );

  const selected = reportId
    ? reports.find((r) => r.id === reportId)
    : list[0];
  const next = list.find((r) => r.id !== selected?.id);

  const exportCsv = () =>
    downloadTextFile(
      buildReexamRegistryCsv(reports),
      `Registru-Reexaminari-FSSA-${config.academicYear}.csv`,
      'text/csv;charset=utf-8'
    );

  return (
    <main className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:py-10">
      <section className={reportId ? 'hidden lg:block' : ''}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {mode === 'flux' ? 'De rezolvat' : 'Registru'}
          </h1>
          <div className="-mr-2 flex">
            {mode === 'registru' && reports.length > 0 && (
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-base text-brand hover:bg-slate-100 cursor-pointer"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                Excel (CSV)
              </button>
            )}
            <button
              type="button"
              aria-label="Reîmprospătează"
              title="Reîmprospătează"
              disabled={loading}
              onClick={() => void reload()}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-brand hover:bg-slate-100 cursor-pointer"
            >
              <RefreshCw
                className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {mode === 'flux' ? (
          <div role="group" aria-label="Etapa" className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1">
            {STAGES.map(({ id, label }) => {
              const count =
                id === 'all'
                  ? open.length
                  : open.filter((r) => r.status === id).length;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={stage === id}
                  onClick={() => setStage(id)}
                  className={`min-h-11 flex-1 whitespace-nowrap rounded-lg text-sm cursor-pointer ${
                    stage === id
                      ? 'bg-white font-semibold text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {label} <span className="tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mb-4 space-y-3">
            <input
              type="search"
              aria-label="Caută în registru"
              placeholder="Caută nume, număr, disciplină"
              className={inputClass}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Status"
              className={inputClass}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">Toate statusurile</option>
              {Object.entries(REEXAM_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === 'flux' && late.length > 0 && (
          <div className="mb-4">
            <Notice tone="warning">
              {late.length === 1
                ? 'Un raport așteaptă'
                : `${late.length} rapoarte așteaptă`}{' '}
              de cel puțin {formatDays(config.slaWarningDays)}. Termenul este de
              30 de zile.
            </Notice>
          </div>
        )}

        {list.length === 0 ? (
          <EmptyState>
            {mode === 'flux'
              ? 'Nimic de rezolvat aici.'
              : 'Niciun raport găsit.'}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {list.map((r) => (
              <li key={r.id}>
                <ReportRow
                  report={r}
                  to={`${base}/${r.id}`}
                  current={r.id === selected?.id}
                  warningDays={config.slaWarningDays}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={reportId ? 'lg:mt-1.5' : 'hidden lg:mt-1.5 lg:block'}>
        <BackLink
          to={base}
          label={mode === 'flux' ? 'De rezolvat' : 'Registru'}
          className="lg:hidden"
        />
        {selected ? (
          <StaffReport
            key={selected.id}
            report={selected}
            base={base}
            nextId={mode === 'flux' ? next?.id : undefined}
          />
        ) : (
          reportId && <EmptyState>Raportul nu a fost găsit.</EmptyState>
        )}
      </section>
    </main>
  );
}

function ReportRow({
  report,
  to,
  current,
  warningDays,
}: {
  report: ReexaminationReport;
  to: string;
  current: boolean;
  warningDays: number;
}) {
  const days = getDaysSinceSubmission(report.createdAt);
  const late = isReexamOpenStatus(report.status) && days >= warningDays;
  return (
    <Link
      to={to}
      aria-current={current ? 'true' : undefined}
      className={`block py-4 lg:-mx-3 lg:rounded-lg lg:px-3 lg:hover:bg-slate-50 ${
        current ? 'lg:bg-slate-100 lg:hover:bg-slate-100' : ''
      }`}
    >
      <span className="block break-words text-base font-medium">
        {report.studentFullName}
      </span>
      <span className="mt-0.5 block break-words text-sm text-slate-600">
        {report.disciplines.map((d) => d.disciplineName).join(', ')}
      </span>
      <span className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 text-sm text-slate-500">
        <ReexamStatus status={report.status} />
        <span
          className={`tabular-nums ${late ? 'font-medium text-amber-800' : ''}`}
        >
          {late
            ? `așteaptă de ${formatDays(days)}`
            : report.registrationNumber
              ? `Nr. ${report.registrationNumber}`
              : formatRomanianDate(report.createdAt)}
        </span>
      </span>
    </Link>
  );
}

/* ---------- One report ---------- */

type Verdict = 'aprobat' | 'respins';
interface PendingDecision {
  verdict: Verdict;
  /** Set only for a titular decision. */
  disciplineIndex?: number;
}

function StaffReport({
  report,
  base,
  nextId,
}: {
  report: ReexaminationReport;
  base: string;
  nextId?: string;
}) {
  const { user } = useAuth();
  const { config } = useReexamData();
  const { navigate } = useRouter();
  const [pending, setPending] = useState<PendingDecision | null>(null);
  const [justDecided, setJustDecided] = useState(false);

  const isOpen = isReexamOpenStatus(report.status);
  const days = getDaysSinceSubmission(report.createdAt);
  const singleDecision =
    report.status === 'la_sme' || report.status === 'la_decan';

  return (
    <article>
      <h2 className="break-words text-2xl font-semibold tracking-tight">
        {report.studentFullName}
      </h2>
      <p className="mt-1 text-base text-slate-600">
        Anul {report.studyYear}, {report.specialization}
      </p>
      <p className="break-words text-base text-slate-600">
        {report.studentEmail}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600">
        <ReexamStatus status={report.status} />
        {report.registrationNumber && (
          <span className="tabular-nums">Nr. {report.registrationNumber}</span>
        )}
        {isOpen && (
          <span
            className={`tabular-nums ${
              days >= config.slaWarningDays ? 'font-medium text-amber-800' : ''
            }`}
          >
            {days >= config.slaWarningDays
              ? `Așteaptă de ${formatDays(days)}, din 30`
              : days === 0
                ? 'Depus azi'
                : `Depus acum ${formatDays(days)}`}
          </span>
        )}
      </div>

      <section className="mt-7">
        <h3 className="mb-1 text-lg font-semibold">Discipline</h3>
        <p className="mb-3 text-sm text-slate-600">
          {report.targetSession}. Folosite înainte:{' '}
          {report.yearlyCountAtSubmission} din {REEXAM_MAX_PER_YEAR} pe an.
        </p>
        <DisciplineList
          disciplines={report.disciplines}
          examDateMeaning={report.examDateMeaning}
          showDecision={report.status !== 'respins_automat'}
          renderActions={(d, index) => {
            if (
              report.status !== 'la_titular' ||
              d.titularDecision !== 'in_asteptare'
            ) {
              return null;
            }
            const locked =
              config.enforceStrictTitularEmail &&
              Boolean(d.titularEmail) &&
              user?.email.toLowerCase() !== d.titularEmail.toLowerCase();
            return locked ? (
              <p className="mt-2 break-words text-sm text-amber-900">
                Doar {d.titularEmail} poate aviza această disciplină.
              </p>
            ) : (
              <DecisionButtons
                approveLabel="Avizează"
                onDecide={(verdict) =>
                  setPending({ verdict, disciplineIndex: index })
                }
                className="mt-3"
              />
            );
          }}
        />
        {report.studentNotes && (
          <p className="mt-3 break-words text-base text-slate-600">
            Observația studentului: {report.studentNotes}
          </p>
        )}
      </section>

      <section className="mt-8">
        <h3 className="mb-4 text-lg font-semibold">Unde se află</h3>
        <ReexamTimeline report={report} />
      </section>

      <NotifySection report={report} />

      <div className="mb-3 mt-6">
        <PdfButton report={report} />
      </div>
      <Disclosure title="Vezi documentul">
        <ReportDocument report={report} />
      </Disclosure>

      {singleDecision && (
        <div className="sticky bottom-0 -mx-5 mt-6 border-t border-slate-200 bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:mx-0 lg:px-0">
          <DecisionButtons
            approveLabel={
              report.status === 'la_sme' ? 'Avizează (SME)' : 'Aprobă'
            }
            onDecide={(verdict) => setPending({ verdict })}
          />
        </div>
      )}

      {justDecided && nextId && !singleDecision && (
        <Button
          className="mt-6 w-full sm:w-auto"
          onClick={() => navigate(`${base}/${nextId}`)}
        >
          Următorul de rezolvat
        </Button>
      )}

      {pending && (
        <DecisionSheet
          report={report}
          decision={pending}
          onClose={() => setPending(null)}
          onDone={() => {
            setPending(null);
            setJustDecided(true);
            // Keep this report open although it has left the queue.
            navigate(`${base}/${report.id}`);
          }}
        />
      )}
    </article>
  );
}

function DecisionButtons({
  approveLabel,
  onDecide,
  className = '',
}: {
  approveLabel: string;
  onDecide: (verdict: Verdict) => void;
  className?: string;
}) {
  return (
    <div className={`flex gap-3 ${className}`}>
      <Button
        variant="secondary"
        className="flex-1 text-red-700! sm:flex-none"
        onClick={() => onDecide('respins')}
      >
        Respinge
      </Button>
      <Button
        className="flex-1 sm:flex-none"
        onClick={() => onDecide('aprobat')}
      >
        {approveLabel}
      </Button>
    </div>
  );
}

/** Next free number after both the report count and the numbers in use. */
function suggestNumber(reports: ReexaminationReport[]): string {
  const used = reports.map((r) =>
    Number(/^R-(\d+)\//.exec(r.registrationNumber || '')?.[1] || 0)
  );
  return `R-${Math.max(100 + reports.length, ...used) + 1}/FSSA`;
}

function DecisionSheet({
  report,
  decision,
  onClose,
  onDone,
}: {
  report: ReexaminationReport;
  decision: PendingDecision;
  onClose: () => void;
  onDone: () => void;
}) {
  const { user } = useAuth();
  const { reports, putReport } = useReexamData();
  const toast = useToast();
  const [comment, setComment] = useState('');
  const [number, setNumber] = useState(
    () => report.registrationNumber || suggestNumber(reports)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { verdict, disciplineIndex } = decision;
  const approve = verdict === 'aprobat';
  const isSme = disciplineIndex === undefined && report.status === 'la_sme';
  const verb = !approve
    ? 'Respinge'
    : report.status === 'la_decan'
      ? 'Aprobă'
      : 'Avizează';

  const consequence =
    disciplineIndex !== undefined
      ? approve
        ? report.disciplines[disciplineIndex].disciplineName
        : report.disciplines.length > 1
          ? `${report.disciplines[disciplineIndex].disciplineName}. Respingerea închide întregul raport, cu toate disciplinele.`
          : `${report.disciplines[disciplineIndex].disciplineName}. Raportul se închide ca respins.`
      : approve
        ? isSme
          ? 'Raportul merge la decan.'
          : 'Este decizia finală. Raportul devine aprobat.'
        : 'Raportul se închide ca respins.';

  const confirm = async () => {
    if (!user) return;
    if (
      isSme &&
      reports.some(
        (r) => r.id !== report.id && r.registrationNumber === number.trim()
      )
    ) {
      setError('Numărul de înregistrare este deja folosit la alt raport.');
      return;
    }
    setSaving(true);
    setError(null);
    const common = {
      report,
      decision: verdict,
      comment,
      actorName: user.displayName || user.email,
      actorEmail: user.email,
    };
    try {
      const updated =
        disciplineIndex !== undefined
          ? await decideTitularReexamDoc({ ...common, disciplineIndex })
          : isSme
            ? await decideSmeReexamDoc({
                ...common,
                registrationNumber: number,
              })
            : await decideDeanReexamDoc(common);
      putReport(updated);
      toast(
        updated.status === 'respins'
          ? 'Raportul a fost respins.'
          : updated.status === 'aprobat'
            ? 'Raportul a fost aprobat.'
            : updated.status === 'la_decan'
              ? 'Raportul a fost trimis la decan.'
              : updated.status === 'la_sme'
                ? 'Raportul a fost trimis la SME.'
                : 'Avizul a fost salvat.'
      );
      onDone();
    } catch (err) {
      setError(friendlyError(err, 'Decizia nu a putut fi salvată.'));
      setSaving(false);
    }
  };

  return (
    <Sheet title={verb} onClose={onClose}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
        className="space-y-5"
      >
        <p className="text-base text-slate-600">
          {report.studentFullName}. {consequence}
        </p>
        {isSme && (
          <Field label="Număr de înregistrare" htmlFor="reg-number">
            <input
              id="reg-number"
              maxLength={60}
              className={inputClass}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
            />
          </Field>
        )}
        <Field
          label={approve ? 'Observații (opțional)' : 'Motivul (opțional)'}
          htmlFor="decision-comment"
          hint="Apare în document și îl vede studentul."
        >
          <textarea
            id="decision-comment"
            rows={3}
            maxLength={400}
            className={inputClass}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button
          type="submit"
          variant={approve ? 'primary' : 'danger'}
          disabled={saving}
          className="w-full"
        >
          {saving ? 'Se salvează...' : verb}
        </Button>
        <p className="text-center text-sm text-slate-500">
          Semnezi electronic cu {user?.email}
        </p>
      </form>
    </Sheet>
  );
}

const NOTIFY_TITLE: Record<Status, string> = {
  la_titular: 'Anunță titularul',
  la_sme: 'Anunță SME',
  la_decan: 'Anunță decanul',
  aprobat: 'Anunță studentul',
  respins: 'Anunță studentul',
  respins_automat: 'Anunță studentul',
};

function NotifySection({ report }: { report: ReexaminationReport }) {
  const { config } = useReexamData();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const draft = buildNotificationDraft(report, config);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        `Către: ${draft.to}\nSubiect: ${draft.subject}\n\n${draft.body}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Textul nu a putut fi copiat.');
    }
  };

  return (
    <section className="mt-8">
      <h3 className="text-lg font-semibold">{NOTIFY_TITLE[report.status]}</h3>
      <p className="mt-1 break-words text-sm text-slate-600">
        {draft.to
          ? `Mesaj pregătit pentru ${draft.to}`
          : 'Raportul nu are adresa de email a titularului.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {draft.to && (
          <a
            href={`mailto:${encodeURIComponent(draft.to)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}
            className={buttonClass('secondary')}
          >
            <Mail className="h-5 w-5" aria-hidden="true" />
            Scrie email
          </a>
        )}
        <Button variant="quiet" onClick={() => void copy()}>
          {copied ? (
            <Check className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Copy className="h-5 w-5" aria-hidden="true" />
          )}
          {copied ? 'Copiat' : 'Copiază textul'}
        </Button>
      </div>
    </section>
  );
}
