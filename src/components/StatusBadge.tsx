import { CheckCircle2, Clock, FileEdit, PenTool, XCircle } from 'lucide-react';
import type { RequestStatus } from '../shared/types.ts';
import { STATUS_LABELS } from '../shared/validation.ts';

export function StatusIndicator({ status }: { status: RequestStatus }) {
  const config: Record<
    RequestStatus,
    { text: string; colorClass: string; Icon: typeof Clock }
  > = {
    in_asteptare: {
      text: STATUS_LABELS.in_asteptare,
      colorClass: 'text-amber-700',
      Icon: Clock,
    },
    in_lucru: {
      text: STATUS_LABELS.in_lucru,
      colorClass: 'text-sky-700',
      Icon: FileEdit,
    },
    la_decan: {
      text: STATUS_LABELS.la_decan,
      colorClass: 'text-[#1E3A5F]',
      Icon: PenTool,
    },
    aprobata: {
      text: STATUS_LABELS.aprobata,
      colorClass: 'text-emerald-700',
      Icon: CheckCircle2,
    },
    respinsa: {
      text: STATUS_LABELS.respinsa,
      colorClass: 'text-red-700',
      Icon: XCircle,
    },
  };

  const { text, colorClass, Icon } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
