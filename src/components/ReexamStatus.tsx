import type { ReexamStatus as Status } from '../shared/types.ts';

const STATUS: Record<Status, { label: string; tone: string }> = {
  la_titular: { label: 'La titular', tone: 'bg-stage-titular' },
  la_sme: { label: 'La SME', tone: 'bg-stage-sme' },
  la_decan: { label: 'La decan', tone: 'bg-stage-decan' },
  aprobat: { label: 'Aprobat', tone: 'bg-stage-approved' },
  respins: { label: 'Respins', tone: 'bg-stage-rejected' },
  respins_automat: { label: 'Respins automat', tone: 'bg-stage-rejected' },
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
  const { label, tone } = STATUS[status];
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-lg px-3 py-1 text-sm font-medium text-slate-900 ${
        onTone ? 'bg-raised' : tone
      }`}
    >
      {label}
    </span>
  );
}
