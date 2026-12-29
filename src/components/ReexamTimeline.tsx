import { Check, X } from 'lucide-react';
import { formatRomanianDateTime } from '../shared/reexamTemplate.ts';
import type { ReexaminationReport } from '../shared/types.ts';
import { REEXAM_MAX_PER_YEAR } from '../shared/validation.ts';

type StepState = 'done' | 'current' | 'rejected' | 'pending';

interface Step {
  label: string;
  state: StepState;
  detail?: string;
  meta?: string;
  comment?: string;
}

function buildSteps(report: ReexaminationReport): Step[] {
  const autoRejected = report.status === 'respins_automat';
  const total = report.disciplines.length;
  const approved = report.disciplines.filter(
    (d) => d.titularDecision === 'aprobat'
  ).length;
  const rejectedByTitular =
    !autoRejected &&
    report.disciplines.some((d) => d.titularDecision === 'respins');

  const steps: Step[] = [
    {
      label: 'Depus',
      state: 'done',
      meta: formatRomanianDateTime(
        report.auditTrail.find((e) => e.action === 'depus')?.timestamp ||
          report.createdAt
      ),
      detail: autoRejected
        ? undefined
        : `${report.yearlyCountAtSubmission + total} din ${REEXAM_MAX_PER_YEAR} reexaminări folosite în an`,
    },
  ];

  if (autoRejected) {
    steps.push({
      label: 'Respins automat',
      state: 'rejected',
      comment: report.auditTrail.find((e) => e.action === 'respins_automat')
        ?.comment,
    });
    return steps;
  }

  steps.push({
    label: 'Titular',
    state: rejectedByTitular
      ? 'rejected'
      : report.status === 'la_titular'
        ? 'current'
        : 'done',
    detail: rejectedByTitular
      ? 'Respins'
      : report.status === 'la_titular'
        ? total > 1
          ? `${approved} din ${total} avize primite`
          : 'Așteaptă avizul'
        : 'Avizat',
  });

  steps.push({
    label: 'SME',
    state:
      report.smeDecision === 'respins'
        ? 'rejected'
        : report.smeDecision === 'aprobat'
          ? 'done'
          : report.status === 'la_sme'
            ? 'current'
            : 'pending',
    detail:
      report.smeDecision === 'respins'
        ? 'Respins'
        : report.smeDecision === 'aprobat'
          ? `Avizat, nr. ${report.registrationNumber}`
          : report.status === 'la_sme'
            ? 'Așteaptă avizul'
            : undefined,
    meta: report.smeDecidedAt && formatRomanianDateTime(report.smeDecidedAt),
    comment: report.smeComment,
  });

  steps.push({
    label: 'Decan',
    state:
      report.deanDecision === 'respins'
        ? 'rejected'
        : report.deanDecision === 'aprobat' || report.status === 'aprobat'
          ? 'done'
          : report.status === 'la_decan'
            ? 'current'
            : 'pending',
    detail:
      report.deanDecision === 'respins'
        ? 'Respins'
        : report.status === 'aprobat'
          ? 'Aprobat'
          : report.status === 'la_decan'
            ? 'Așteaptă rezoluția'
            : undefined,
    meta: report.deanDecidedAt && formatRomanianDateTime(report.deanDecidedAt),
    comment: report.deanComment,
  });

  return steps;
}

const MARKER: Record<StepState, string> = {
  done: 'bg-emerald-600 text-white',
  rejected: 'bg-red-600 text-white',
  current: 'border-2 border-brand bg-white',
  pending: 'border-2 border-slate-300 bg-white',
};

const STATE_TEXT: Record<StepState, string> = {
  done: 'încheiat',
  rejected: 'respins',
  current: 'în curs',
  pending: 'urmează',
};

export function ReexamTimeline({ report }: { report: ReexaminationReport }) {
  const steps = buildSteps(report);
  return (
    <ol aria-label="Unde se află raportul">
      {steps.map((step, i) => (
        <li key={step.label} className="relative flex gap-4 pb-5 last:pb-0">
          {i < steps.length - 1 && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-3 top-6 w-px -translate-x-1/2 bg-slate-200"
            />
          )}
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${MARKER[step.state]}`}
          >
            {step.state === 'done' && (
              <Check className="h-4 w-4" aria-hidden="true" />
            )}
            {step.state === 'rejected' && (
              <X className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="sr-only">{STATE_TEXT[step.state]}</span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p
                className={`text-base ${
                  step.state === 'pending'
                    ? 'text-slate-500'
                    : 'font-medium text-slate-900'
                }`}
              >
                {step.label}
              </p>
              {step.meta && (
                <p className="text-sm tabular-nums text-slate-500">{step.meta}</p>
              )}
            </div>
            {step.detail && (
              <p className="text-sm text-slate-600">{step.detail}</p>
            )}
            {step.comment && (
              <p className="mt-1 break-words text-sm text-slate-600">
                „{step.comment}”
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
