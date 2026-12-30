import type { ReexamStatus as Status } from '../shared/types.ts';

const REJECTED = {
  tone: 'bg-stage-rejected',
  chip: 'bg-chip-rejected text-slate-900',
};

/** `tone` is for large areas, `chip` for the small label. */
const STATUS: Record<Status, { label: string; tone: string; chip: string }> = {
  la_titular: {
    label: 'La titular',
    tone: 'bg-stage-titular',
    chip: 'bg-chip-titular text-slate-900',
  },
  la_sme: {
    label: 'La SME',
    tone: 'bg-stage-sme',
    chip: 'bg-chip-sme text-slate-900',
  },
  la_decan: {
    label: 'La decan',
    tone: 'bg-stage-decan',
    chip: 'bg-chip-decan text-slate-900',
  },
  aprobat: {
    label: 'Aprobat',
    tone: 'bg-stage-approved',
    chip: 'bg-chip-approved text-on-chip-approved',
  },
  respins: { label: 'Respins', ...REJECTED },
  respins_automat: { label: 'Respins automat', ...REJECTED },
};

/** The colour of a status, for a card that shows a single report. */
export const stageTone = (status: Status) => STATUS[status].tone;

export function ReexamStatus({
  status,
  onTone = false,
}: {
  status: Status;
  /** On a card that already has the colour of the status. */
  onTone?: boolean;
}) {
  const { label, chip } = STATUS[status];
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-lg px-3 py-1 text-sm font-medium ${
        onTone ? 'bg-raised text-slate-900' : chip
      }`}
    >
      {label}
    </span>
  );
}
