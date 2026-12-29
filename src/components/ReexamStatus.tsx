import type { ReexamStatus as Status } from '../shared/types.ts';

const STATUS: Record<Status, { label: string; dot: string }> = {
  la_titular: { label: 'La titular', dot: 'bg-amber-500' },
  la_sme: { label: 'La SME', dot: 'bg-amber-500' },
  la_decan: { label: 'La decan', dot: 'bg-amber-500' },
  aprobat: { label: 'Aprobat', dot: 'bg-emerald-600' },
  respins: { label: 'Respins', dot: 'bg-red-600' },
  respins_automat: { label: 'Respins automat', dot: 'bg-red-600' },
};

export function ReexamStatus({ status }: { status: Status }) {
  const { label, dot } = STATUS[status];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-slate-700">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
