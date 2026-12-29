import { Ban, CheckCircle2, Circle, Clock, XCircle } from 'lucide-react';
import { formatRomanianDateTime } from '../shared/reexamTemplate.ts';
import type { ReexaminationReport } from '../shared/types.ts';

type StepState = 'done' | 'current' | 'rejected' | 'pending';

interface StepDescriptor {
  label: string;
  subtitle: string;
  state: StepState;
  meta?: string;
}

export function ReexamFlowStepper({ report }: { report: ReexaminationReport }) {
  const submittedEntry = report.auditTrail.find((e) => e.action === 'depus');
  const autoRejectEntry = report.auditTrail.find(
    (e) => e.action === 'respins_automat'
  );
  const approvedTitulars = report.disciplines.filter(
    (d) => d.titularDecision === 'aprobat'
  ).length;
  const rejectedTitular = report.disciplines.some(
    (d) => d.titularDecision === 'respins'
  );
  const titularTotal = report.disciplines.length;

  let quotaState: StepState = 'done';
  if (report.status === 'respins_automat') quotaState = 'rejected';

  let titularState: StepState = 'pending';
  if (report.status === 'respins_automat') {
    titularState = 'pending';
  } else if (rejectedTitular) {
    titularState = 'rejected';
  } else if (report.status === 'la_titular') {
    titularState = 'current';
  } else {
    titularState = 'done';
  }

  let smeState: StepState = 'pending';
  if (report.smeDecision === 'respins') {
    smeState = 'rejected';
  } else if (report.smeDecision === 'aprobat') {
    smeState = 'done';
  } else if (report.status === 'la_sme') {
    smeState = 'current';
  }

  let deanState: StepState = 'pending';
  if (report.deanDecision === 'respins') {
    deanState = 'rejected';
  } else if (report.deanDecision === 'aprobat' || report.status === 'aprobat') {
    deanState = 'done';
  } else if (report.status === 'la_decan') {
    deanState = 'current';
  }

  const steps: StepDescriptor[] = [
    {
      label: '1. Student',
      subtitle: 'Depus electronic',
      state: 'done',
      meta: submittedEntry
        ? formatRomanianDateTime(submittedEntry.timestamp)
        : formatRomanianDateTime(report.createdAt),
    },
    {
      label: '2. Limită art. 40',
      subtitle:
        report.status === 'respins_automat'
          ? 'Depășită (max. 3/an)'
          : `${report.yearlyCountAtSubmission + titularTotal}/3 în an`,
      state: quotaState,
      meta: autoRejectEntry
        ? autoRejectEntry.stepId
        : 'Încadrat în limită',
    },
    {
      label: '3. Titular(i)',
      subtitle:
        report.status === 'respins_automat'
          ? 'Oprit automat'
          : rejectedTitular
            ? 'Respins la titular'
            : `${approvedTitulars}/${titularTotal} avizate`,
      state: titularState,
      meta:
        titularState === 'current'
          ? 'Așteaptă aviz'
          : rejectedTitular
            ? 'Circuit închis'
            : titularState === 'done'
              ? 'Aviz complet'
              : undefined,
    },
    {
      label: '4. SME',
      subtitle: report.registrationNumber
        ? `Nr. ${report.registrationNumber}`
        : smeState === 'rejected'
          ? 'Respins de SME'
          : smeState === 'current'
            ? 'Așteaptă aviz'
            : 'În așteptare',
      state: smeState,
      meta: report.smeDecidedAt
        ? formatRomanianDateTime(report.smeDecidedAt)
        : report.smeStepId,
    },
    {
      label: '5. Decan',
      subtitle:
        deanState === 'done'
          ? 'Aprobat final'
          : deanState === 'rejected'
            ? 'Respins final'
            : deanState === 'current'
              ? 'Așteaptă rezoluție'
              : 'Rezoluție finală',
      state: deanState,
      meta: report.deanDecidedAt
        ? formatRomanianDateTime(report.deanDecidedAt)
        : report.deanStepId,
    },
  ];

  const getVisuals = (state: StepState) => {
    if (state === 'done') {
      return {
        ring: 'border-emerald-300 bg-emerald-50/70',
        title: 'text-emerald-900',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />,
      };
    }
    if (state === 'current') {
      return {
        ring: 'border-[#1E3A5F] bg-[#1E3A5F]/5',
        title: 'text-[#1E3A5F]',
        icon: <Clock className="w-4 h-4 text-[#1E3A5F] shrink-0" />,
      };
    }
    if (state === 'rejected') {
      return {
        ring: 'border-red-300 bg-red-50/80',
        title: 'text-red-900',
        icon:
          report.status === 'respins_automat' ? (
            <Ban className="w-4 h-4 text-red-700 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-red-700 shrink-0" />
          ),
      };
    }
    return {
      ring: 'border-slate-200 bg-slate-50/50',
      title: 'text-slate-500',
      icon: <Circle className="w-4 h-4 text-slate-300 shrink-0" />,
    };
  };

  return (
    <div
      aria-label="Progresul circuitului electronic"
      className="grid grid-cols-1 sm:grid-cols-5 gap-2"
    >
      {steps.map((step) => {
        const visual = getVisuals(step.state);
        return (
          <div
            key={step.label}
            className={`border rounded-md px-2.5 py-2 transition-colors ${visual.ring}`}
          >
            <div className="flex items-center gap-1.5">
              {visual.icon}
              <span className={`text-[11px] font-bold truncate ${visual.title}`}>
                {step.label}
              </span>
            </div>
            <p className="text-[10.5px] text-slate-700 mt-1 leading-tight">
              {step.subtitle}
            </p>
            {step.meta && (
              <p className="text-[9.5px] font-mono text-slate-500 mt-0.5 truncate tabular-nums">
                {step.meta}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
