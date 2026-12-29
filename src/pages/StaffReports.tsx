import { useState } from 'react';
import { Check, ChevronRight, Copy, Download, Mail, RefreshCw } from 'lucide-react';
import { ReportDocument } from '../components/DocumentSheet.tsx';
import { ReexamStatus } from '../components/ReexamStatus.tsx';
import { ReexamTimeline } from '../components/ReexamTimeline.tsx';
import { DisciplineList, PdfButton } from '../components/ReportParts.tsx';
import {
  BackLink,
  Button,
  buttonClass,
  CardArrow,
  Disclosure,
  EmptyState,
  Field,
  inputClass,
  listClass,
  Notice,
  Page,
  roundClass,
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

/** The word after a number of days: "1 zi", "5 zile", "22 de zile". */
function daysWord(n: number): string {
  if (n === 1) return 'zi';
  return n === 0 || (n % 100 > 0 && n % 100 < 20) ? 'zile' : 'de zile';
}

/**
 * The work queue ("flux") and the full registry share one screen. It shows
 * either the list or one report, in a single column on every device, so there
 * is only one thing to look at.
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

  const nextId = list.find((r) => r.id !== reportId)?.id;

  if (reportId) {
    const report = reports.find((r) => r.id === reportId);
    return (
      <main className="mx-auto w-full max-w-3xl px-5 pb-16 pt-4 sm:pt-8">
        <BackLink
          to={base}
          label={mode === 'flux' ? 'De rezolvat' : 'Registru'}
        />
        {report ? (
          <StaffReport
            key={report.id}
            report={report}
            base={base}
            nextId={mode === 'flux' ? nextId : undefined}
          />
        ) : (
          <EmptyState>Raportul nu a fost găsit.</EmptyState>
        )}
      </main>
    );
  }

  const exportCsv = () =>
    downloadTextFile(
      buildReexamRegistryCsv(reports),
      `Registru-Reexaminari-FSSA-${config.academicYear}.csv`,
      'text/csv;charset=utf-8'
    );

  return (
    <Page
      lead={mode === 'flux' ? 'Rapoarte' : 'Toate rapoartele'}
      title={mode === 'flux' ? 'De rezolvat' : 'Registru'}
      aside={
        <button
          type="button"
          aria-label="Reîmprospătează"
          title="Reîmprospătează"
          disabled={loading}
          onClick={() => void reload()}
          className={roundClass}
        >
          <RefreshCw
            className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
        </button>
      }
    >
      {mode === 'flux' ? (
        open.length > 0 && (
          <div
            role="group"
            aria-label="Etapa"
            className="mb-5 flex flex-wrap gap-1.5"
          >
            {STAGES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={stage === id}
                onClick={() => setStage(id)}
                className={`min-h-11 rounded-full px-3.5 text-sm font-medium transition-colors cursor-pointer sm:px-5 sm:text-base ${
                  stage === id
                    ? 'bg-brand text-on-brand'
                    : 'bg-surface text-slate-700 hover:bg-raised'
                }`}
              >
                {label}{' '}
                <span className="tabular-nums opacity-70">
                  {id === 'all'
                    ? open.length
                    : open.filter((r) => r.status === id).length}
                </span>
              </button>
            ))}
          </div>
        )
      ) : (
        <div className="mb-5 space-y-3">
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

      {list.length === 0 ? (
        <EmptyState>
          {mode === 'flux' ? 'Nimic de rezolvat aici.' : 'Niciun raport găsit.'}
        </EmptyState>
      ) : mode === 'flux' ? (
        <ul className="space-y-3">
          {list.map((r, index) => (
            <li key={r.id}>
              <QueueCard
                report={r}
                to={`${base}/${r.id}`}
                warningDays={config.slaWarningDays}
                first={index === 0}
              />
            </li>
          ))}
        </ul>
      ) : (
        <ul className={listClass}>
          {list.map((r) => (
            <li key={r.id}>
              <RegistryRow report={r} to={`${base}/${r.id}`} />
            </li>
          ))}
        </ul>
      )}

      {mode === 'registru' && reports.length > 0 && (
        <Button variant="quiet" className="mt-4" onClick={exportCsv}>
          <Download className="h-5 w-5" aria-hidden="true" />
          Descarcă registrul (Excel, CSV)
        </Button>
      )}
    </Page>
  );
}

/** A big number with a small caption: how long the report has been waiting. */
function WaitingDays({
  report,
  soft,
}: {
  report: ReexaminationReport;
  soft: string;
}) {
  const days = getDaysSinceSubmission(report.createdAt);
  return (
    <p>
      <span className="block font-display text-3xl font-bold leading-none tabular-nums">
        {days}
      </span>
      <span className={`mt-1 block whitespace-nowrap text-sm ${soft}`}>
        {daysWord(days)} de la depunere
      </span>
    </p>
  );
}

function LateTag() {
  return (
    <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800">
      Întârziat
    </span>
  );
}

/** One report to solve. The first, which waits the longest, gets the colour. */
function QueueCard({
  report,
  to,
  warningDays,
  first,
}: {
  report: ReexaminationReport;
  to: string;
  warningDays: number;
  first: boolean;
}) {
  const soft = first ? 'text-on-accent-soft' : 'text-slate-600';
  return (
    <Link
      to={to}
      className={`block rounded-2xl p-5 sm:p-6 ${
        first ? 'bg-accent text-on-accent' : 'bg-surface'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <WaitingDays report={report} soft={soft} />
        <CardArrow />
      </div>
      <p className="mt-6 break-words font-display text-xl font-bold leading-snug">
        {report.studentFullName}
      </p>
      <p className={`mt-0.5 break-words text-base ${soft}`}>
        {report.disciplines.map((d) => d.disciplineName).join(', ')}
      </p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <ReexamStatus status={report.status} />
        {getDaysSinceSubmission(report.createdAt) >= warningDays && <LateTag />}
      </div>
    </Link>
  );
}

function RegistryRow({
  report,
  to,
}: {
  report: ReexaminationReport;
  to: string;
}) {
  return (
    <Link to={to} className="flex items-center gap-3 py-4">
      <span className="min-w-0 flex-1">
        <span className="block break-words font-display text-lg font-semibold leading-snug">
          {report.studentFullName}
        </span>
        <span className="mt-0.5 block break-words text-sm text-slate-600">
          {report.disciplines.map((d) => d.disciplineName).join(', ')}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
          <ReexamStatus status={report.status} />
          <span className="tabular-nums">
            {report.registrationNumber
              ? `Nr. ${report.registrationNumber}`
              : formatRomanianDate(report.createdAt)}
          </span>
        </span>
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-slate-400"
        aria-hidden="true"
      />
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
  const late =
    isOpen && getDaysSinceSubmission(report.createdAt) >= config.slaWarningDays;
  const singleDecision =
    report.status === 'la_sme' || report.status === 'la_decan';

  return (
    <article>
      <header className="rounded-2xl bg-accent p-5 text-on-accent sm:p-6">
        <div className="mb-8 flex items-start justify-between gap-3">
          {isOpen ? (
            <WaitingDays report={report} soft="text-on-accent-soft" />
          ) : (
            <p className="text-sm text-on-accent-soft">
              Depus la {formatRomanianDate(report.createdAt)}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-1.5">
            {late && <LateTag />}
            <ReexamStatus status={report.status} />
          </div>
        </div>
        <h1 className="break-words text-3xl font-bold leading-tight tracking-tight">
          {report.studentFullName}
        </h1>
        <p className="mt-1 text-base text-on-accent-soft">
          Anul {report.studyYear}, {report.specialization}
        </p>
      </header>

      <section className="mt-3">
        <h2 className="sr-only">Discipline</h2>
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
        <p className="mt-3 px-5 text-sm text-slate-600 sm:px-6">
          {report.targetSession}
          {report.registrationNumber && `, nr. ${report.registrationNumber}`}.
          Înainte de acest raport: {report.yearlyCountAtSubmission} din{' '}
          {REEXAM_MAX_PER_YEAR} reexaminări folosite.
        </p>
        {report.studentNotes && (
          <p className="mt-3 break-words px-5 text-base text-slate-700 sm:px-6">
            Observația studentului: {report.studentNotes}
          </p>
        )}
      </section>

      {singleDecision && (
        <DecisionButtons
          approveLabel={
            report.status === 'la_sme' ? 'Avizează (SME)' : 'Aprobă'
          }
          onDecide={(verdict) => setPending({ verdict })}
          className="mt-6"
        />
      )}

      {/* Right after a decision the next person has to be told. */}
      {justDecided && (
        <section className="mt-3 rounded-2xl bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold">
            {NOTIFY_TITLE[report.status]}
          </h2>
          <NotifyActions report={report} />
        </section>
      )}

      <div className="mt-6 rounded-2xl bg-surface px-5 py-1 sm:px-6">
        <Disclosure title="Istoric">
          <p className="mb-4 break-words text-sm text-slate-600">
            {report.studentEmail}
          </p>
          <ReexamTimeline report={report} />
        </Disclosure>
        <Disclosure title="Document">
          <div className="mb-3">
            <PdfButton report={report} />
          </div>
          <ReportDocument report={report} />
        </Disclosure>
        {/* The dean needs no message to themselves. */}
        {!justDecided && !(user?.role === 'dean' && report.status === 'la_decan') && (
          <Disclosure title={NOTIFY_TITLE[report.status]}>
            <NotifyActions report={report} />
          </Disclosure>
        )}
      </div>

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
        className="flex-1 text-red-700! sm:flex-none sm:px-10"
        onClick={() => onDecide('respins')}
      >
        Respinge
      </Button>
      <Button
        className="flex-1 sm:flex-none sm:px-10"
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

function NotifyActions({ report }: { report: ReexaminationReport }) {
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
    <div>
      <p className="break-words text-sm text-slate-600">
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
    </div>
  );
}
