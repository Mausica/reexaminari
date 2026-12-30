import { useState } from 'react';
import { ArrowRight, Check, Copy, Mail } from 'lucide-react';
import { ReportDocument } from '../components/DocumentSheet.tsx';
import { ReexamStatus, stageTone } from '../components/ReexamStatus.tsx';
import { ReexamTimeline } from '../components/ReexamTimeline.tsx';
import { DisciplineList } from '../components/ReportParts.tsx';
import {
  Button,
  buttonClass,
  Disclosure,
  Field,
  inputClass,
  Notice,
  Section,
  Sheet,
  useToast,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { friendlyError } from '../lib/errors.ts';
import {
  decideDeanReexamDoc,
  decideSmeReexamDoc,
  decideTitularReexamDoc,
} from '../lib/reexamService.ts';
import { useRouter } from '../lib/router.tsx';
import {
  counted,
  isLate,
  nextRegistrationNumbers,
} from '../shared/reportList.ts';
import {
  buildNotificationDraft,
  getDaysSinceSubmission,
  isReexamOpenStatus,
} from '../shared/reexamTemplate.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type {
  ReexaminationReport,
  ReexamStatus as Status,
} from '../shared/types.ts';
import { REEXAM_MAX_PER_YEAR } from '../shared/validation.ts';

type Verdict = 'aprobat' | 'respins';
interface PendingDecision {
  verdict: Verdict;
  /** Set only for a titular decision. */
  disciplineIndex?: number;
}

/**
 * One report. Computers: what is asked on the left, the decision and the facts
 * always in view on the right. Phones: the same sections, one under another.
 */
export function StaffReport({
  report,
  base,
  nextId,
}: {
  report: ReexaminationReport;
  base: string;
  /** The report to solve after this one. */
  nextId?: string;
}) {
  const { user } = useAuth();
  const { config } = useReexamData();
  const { navigate } = useRouter();
  const [pending, setPending] = useState<PendingDecision | null>(null);
  const [justDecided, setJustDecided] = useState(false);

  const singleDecision =
    report.status === 'la_sme' || report.status === 'la_decan';
  const days = getDaysSinceSubmission(report.createdAt);

  const facts: Array<[string, string]> = [
    [
      'Depus',
      isReexamOpenStatus(report.status)
        ? `${formatRomanianDate(report.createdAt)}, ${
            days === 0 ? 'azi' : `acum ${counted(days, 'zi', 'zile')}`
          }`
        : formatRomanianDate(report.createdAt),
    ],
    ['Sesiunea', report.targetSession.replace(/^Sesiunea de /, '')],
    ['Număr', report.registrationNumber || 'Se dă la avizul SME'],
    [
      'Folosite înainte',
      `${report.yearlyCountAtSubmission} din ${REEXAM_MAX_PER_YEAR} reexaminări`,
    ],
    ['Email', report.studentEmail],
  ];

  return (
    <article>
      <header
        className={`relief rounded-2xl p-5 sm:p-6 lg:flex lg:items-end lg:justify-between lg:gap-6 ${stageTone(report.status)}`}
      >
        <div className="min-w-0">
          <h1 className="title-lg break-words text-3xl font-semibold leading-tight">
            {report.studentFullName}
          </h1>
          <p className="mt-1 text-base text-slate-700">
            Anul {report.studyYear}, {report.specialization}
          </p>
        </div>
        <div className="mt-5 flex shrink-0 flex-wrap gap-1.5 lg:mt-0">
          {isLate(report, config.slaWarningDays) && (
            <span className="inline-block rounded-lg bg-raised px-3 py-1 text-sm font-medium text-amber-800">
              Întârziat
            </span>
          )}
          <ReexamStatus status={report.status} onTone />
        </div>
      </header>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-3">
          <Section
            title={
              report.disciplines.length === 1 ? 'Disciplina' : 'Discipline'
            }
          >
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
                  <p className="mt-2 break-words text-sm text-amber-800">
                    Doar {d.titularEmail} poate aviza această disciplină.
                  </p>
                ) : (
                  <DecisionButtons
                    approveLabel="Avizează"
                    onDecide={(verdict) =>
                      setPending({ verdict, disciplineIndex: index })
                    }
                    className="mt-3 sm:max-w-sm"
                  />
                );
              }}
            />
          </Section>
          {report.studentNotes && (
            <Section title="Observația studentului">
              <p className="break-words text-base text-slate-700">
                {report.studentNotes}
              </p>
            </Section>
          )}
        </div>

        <div className="space-y-3 lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {singleDecision && !justDecided && (
            <Section
              title={
                report.status === 'la_sme' ? 'Avizul SME' : 'Decizia decanului'
              }
            >
              <DecisionButtons
                approveLabel={
                  report.status === 'la_sme' ? 'Avizează' : 'Aprobă'
                }
                onDecide={(verdict) => setPending({ verdict })}
              />
            </Section>
          )}

          {/* Right after a decision: tell the next person, then go on. */}
          {justDecided && (
            <Section title="Decizia a fost salvată">
              {nextId && (
                <Button
                  className="mb-5 w-full"
                  onClick={() => navigate(`${base}/${nextId}`)}
                >
                  Următorul raport
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
              )}
              <h3 className="text-base font-medium">
                {NOTIFY_TITLE[report.status]}
              </h3>
              <NotifyActions report={report} />
              {singleDecision && (
                <DecisionButtons
                  approveLabel={
                    report.status === 'la_sme' ? 'Avizează (SME)' : 'Aprobă'
                  }
                  onDecide={(verdict) => setPending({ verdict })}
                  className="mt-5 border-t border-slate-200 pt-5"
                />
              )}
            </Section>
          )}

          <Section title="Date">
            <dl className="divide-y divide-slate-200">
              {facts.map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0"
                >
                  <dt className="shrink-0 text-slate-500">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title="Istoric">
            <ReexamTimeline report={report} />
          </Section>
        </div>

        <div className="rounded-2xl bg-surface px-5 py-1 sm:px-6">
          <Disclosure title="Document">
            <ReportDocument report={report} />
          </Disclosure>
          {/* The dean needs no message to themselves. */}
          {!justDecided &&
            !(user?.role === 'dean' && report.status === 'la_decan') && (
              <Disclosure title={NOTIFY_TITLE[report.status]}>
                <NotifyActions report={report} />
              </Disclosure>
            )}
        </div>
      </div>

      {pending && (
        <DecisionSheet
          report={report}
          decision={pending}
          onClose={() => setPending(null)}
          onDone={() => {
            setPending(null);
            setJustDecided(true);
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
        className="flex-1 text-reject!"
        onClick={() => onDecide('respins')}
      >
        Respinge
      </Button>
      <Button className="flex-1" onClick={() => onDecide('aprobat')}>
        {approveLabel}
      </Button>
    </div>
  );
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
    () => report.registrationNumber || nextRegistrationNumbers(reports, 1)[0]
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
