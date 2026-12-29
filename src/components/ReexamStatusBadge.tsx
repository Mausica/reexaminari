import {
  Ban,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  PenTool,
  XCircle,
} from 'lucide-react';
import type { ReexamStatus } from '../shared/types.ts';
import { REEXAM_STATUS_LABELS } from '../shared/validation.ts';

export function ReexamStatusBadge({ status }: { status: ReexamStatus }) {
  const map: Record<
    ReexamStatus,
    { colorClass: string; Icon: typeof Clock }
  > = {
    la_titular: { colorClass: 'text-amber-700', Icon: Clock },
    la_sme: { colorClass: 'text-sky-700', Icon: ClipboardCheck },
    la_decan: { colorClass: 'text-[#1E3A5F]', Icon: PenTool },
    aprobat: { colorClass: 'text-emerald-700', Icon: CheckCircle2 },
    respins: { colorClass: 'text-red-700', Icon: XCircle },
    respins_automat: { colorClass: 'text-red-700', Icon: Ban },
  };

  const { colorClass, Icon } = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{REEXAM_STATUS_LABELS[status] || status}</span>
    </span>
  );
}
