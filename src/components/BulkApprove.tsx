import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { friendlyError } from '../lib/errors.ts';
import {
  decideDeanReexamDoc,
  decideSmeReexamDoc,
} from '../lib/reexamService.ts';
import { counted, nextRegistrationNumbers } from '../shared/reportList.ts';
import type { ReexaminationReport } from '../shared/types.ts';
import { Button, Notice, Sheet, useToast } from './ui.tsx';

/**
 * Approves several reports of the same stage, one after another. Each report
 * gets its own signature, step ID and history entry, as if approved alone.
 * Rejections are left out on purpose: they need a reason for each student.
 */
export function BulkApprove({
  selected,
  onClose,
}: {
  selected: ReexaminationReport[];
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { reports, putReport } = useReexamData();
  const toast = useToast();
  // Fixed when the dialog opens: approved reports leave the list meanwhile.
  const [items] = useState(selected);
  const isSme = items[0]?.status === 'la_sme';
  const [numbers] = useState(() => {
    const free = nextRegistrationNumbers(reports, items.length);
    return items.map((r) => r.registrationNumber || free.shift()!);
  });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (!user) return;
    setSaving(true);
    const notSaved: string[] = [];
    let reason = '';
    for (const [i, report] of items.entries()) {
      const common = {
        report,
        decision: 'aprobat' as const,
        actorName: user.displayName || user.email,
        actorEmail: user.email,
      };
      try {
        putReport(
          isSme
            ? await decideSmeReexamDoc({
                ...common,
                registrationNumber: numbers[i],
              })
            : await decideDeanReexamDoc(common)
        );
      } catch (err) {
        notSaved.push(report.studentFullName);
        reason = friendlyError(err, 'Decizia nu a putut fi salvată.');
      }
      setDone(i + 1);
    }
    setSaving(false);
    if (notSaved.length === 0) {
      toast(
        isSme
          ? `Trimise la decan: ${counted(items.length, 'raport', 'rapoarte')}.`
          : `Aprobate: ${counted(items.length, 'raport', 'rapoarte')}.`
      );
      onClose();
    } else {
      setFailed(notSaved);
      setError(reason);
    }
  };

  const verb = isSme ? 'Avizează' : 'Aprobă';

  return (
    <Sheet
      title={`${verb} ${counted(items.length, 'raport', 'rapoarte')}`}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      {failed.length > 0 ? (
        <div className="space-y-5">
          <Notice tone="error">
            {counted(
              items.length - failed.length,
              'raport salvat',
              'rapoarte salvate'
            )}
            . Nu s-au salvat și au rămas în listă: {failed.join(', ')}. {error}
          </Notice>
          <Button className="w-full" onClick={onClose}>
            Am înțeles
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-base text-slate-600">
            {isSme
              ? 'Rapoartele merg la decan, cu numerele de mai jos.'
              : 'Este decizia finală. Rapoartele devin aprobate.'}
          </p>
          <ul className="max-h-72 divide-y divide-slate-200 overflow-y-auto rounded-xl bg-raised px-4 py-1">
            {items.map((r, i) => (
              <li key={r.id} className="flex justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="block break-words font-medium">
                    {r.studentFullName}
                  </span>
                  <span className="block break-words text-sm text-slate-500">
                    {r.disciplines
                      .map(
                        (d) => `${d.disciplineName} (nota ${d.currentGrade})`
                      )
                      .join(', ')}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-slate-500">
                  {numbers[i]}
                </span>
              </li>
            ))}
          </ul>
          <Button
            className="w-full"
            disabled={saving}
            onClick={() => void confirm()}
          >
            {saving
              ? `Se salvează ${Math.min(done + 1, items.length)} din ${items.length}...`
              : `${verb} ${items.length === 1 ? 'raportul' : `toate ${items.length}`}`}
          </Button>
          <p className="text-center text-sm text-slate-500">
            Semnezi electronic cu {user?.email}
          </p>
        </div>
      )}
    </Sheet>
  );
}
