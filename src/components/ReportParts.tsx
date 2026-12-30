import { useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { friendlyError } from '../lib/errors.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type {
  ReexamDisciplineItem,
  ReexaminationReport,
} from '../shared/types.ts';
import { Button, useToast } from './ui.tsx';

export function PdfButton({ report }: { report: ReexaminationReport }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      // Large (fonts and PDF library), so phones load it only when needed.
      const { downloadReexamPdf } =
        await import('../utils/reexamPdfGenerator.ts');
      await downloadReexamPdf(report);
    } catch (err) {
      toast(friendlyError(err, 'Fișierul PDF nu a putut fi generat.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="secondary" disabled={busy} onClick={() => void download()}>
      <Download className="h-5 w-5" aria-hidden="true" />
      {busy ? 'Se generează...' : 'Descarcă PDF'}
    </Button>
  );
}

const DECISION = {
  aprobat: { label: 'Avizat', className: 'text-emerald-700' },
  respins: { label: 'Respins', className: 'text-red-700' },
  in_asteptare: { label: 'Fără aviz încă', className: 'text-slate-500' },
} as const;

/** Each discipline is a lighter tile, to be placed inside a section. */
export function DisciplineList({
  disciplines,
  examDateMeaning,
  showDecision = true,
  renderActions,
}: {
  disciplines: ReexamDisciplineItem[];
  examDateMeaning: ReexaminationReport['examDateMeaning'];
  showDecision?: boolean;
  renderActions?: (item: ReexamDisciplineItem, index: number) => ReactNode;
}) {
  return (
    <ul className="space-y-2.5">
      {disciplines.map((d, index) => {
        const decision = DECISION[d.titularDecision];
        return (
          <li
            key={`${d.disciplineId}-${index}`}
            className="rounded-xl bg-raised p-4"
          >
            <p className="break-words font-display text-lg font-semibold leading-snug">
              {d.disciplineName}
            </p>
            <p className="mt-1 text-base tabular-nums text-slate-700">
              Nota {d.currentGrade},{' '}
              {examDateMeaning === 'data_dorita' ? 'data dorită' : 'examen din'}{' '}
              {formatRomanianDate(d.examDate)}
            </p>
            <p className="break-words text-sm text-slate-600">
              {d.titularName}
            </p>
            {showDecision && (
              <p className={`mt-1 text-sm font-medium ${decision.className}`}>
                {decision.label}
              </p>
            )}
            {d.titularComment && (
              <p className="mt-1 break-words text-sm text-slate-600">
                „{d.titularComment}”
              </p>
            )}
            {renderActions?.(d, index)}
          </li>
        );
      })}
    </ul>
  );
}
