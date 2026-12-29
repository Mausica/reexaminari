import type { ReexamStatus as Status } from '../shared/types.ts';

const STATUS: Record<Status, { label: string; tone: string }> = {
  la_titular: { label: 'La titular', tone: 'bg-titular-soft text-titular' },
  la_sme: { label: 'La SME', tone: 'bg-sme-soft text-sme' },
  la_decan: { label: 'La decan', tone: 'bg-decan-soft text-decan' },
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
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium ${tone}`}
    >
      {label}
    </span>
  );
}
