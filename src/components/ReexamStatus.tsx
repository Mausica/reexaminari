import type { ReexamStatus as Status } from '../shared/types.ts';

/** Colour is kept for the final answer; an open report only names its place. */
const OPEN = 'bg-raised text-slate-700';

const STATUS: Record<Status, { label: string; tone: string }> = {
  la_titular: { label: 'La titular', tone: OPEN },
  la_sme: { label: 'La SME', tone: OPEN },
  la_decan: { label: 'La decan', tone: OPEN },
  aprobat: { label: 'Aprobat', tone: 'bg-emerald-50 text-emerald-700' },
  respins: { label: 'Respins', tone: 'bg-red-50 text-red-700' },
  respins_automat: {
    label: 'Respins automat',
    tone: 'bg-red-50 text-red-700',
  },
};

export function ReexamStatus({ status }: { status: Status }) {
  const { label, tone } = STATUS[status];
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium ${tone}`}
    >
      {label}
    </span>
  );
}
