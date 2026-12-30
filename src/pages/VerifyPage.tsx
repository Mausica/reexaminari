import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  Button,
  cardClass,
  Field,
  inputClass,
  Notice,
  Page,
} from '../components/ui.tsx';
import { friendlyError } from '../lib/errors.ts';
import { verifyPublicCodeDoc } from '../lib/firestoreService.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type { VerificationResult } from '../shared/types.ts';

interface VerifyPageProps {
  initialCode?: string;
}

export function VerifyPage({ initialCode = '' }: VerifyPageProps) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runVerification = async (targetCode: string) => {
    const trimmed = targetCode.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(await verifyPublicCodeDoc(trimmed));
    } catch (err) {
      setError(friendlyError(err, 'Codul nu a putut fi verificat.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCodeInput(initialCode);
      void runVerification(initialCode);
    }
  }, [initialCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runVerification(codeInput);
  };

  const rows: Array<[string, string]> = result
    ? [
        ['Titular', result.studentFullName],
        [
          'Număr de înregistrare',
          `${result.registrationNumber} din ${formatRomanianDate(result.issuedAt)}`,
        ],
        [
          'Program de studiu',
          `Anul ${result.studyYear}, ${result.specialization}`,
        ],
        ['Tip adeverință', result.certificateLabel],
      ]
    : [];

  return (
    <Page title="Verificare adeverință">
      <form onSubmit={handleSubmit} className={`space-y-5 ${cardClass}`}>
        <Field
          label="Codul din subsolul documentului"
          htmlFor="verification-code"
        >
          <input
            id="verification-code"
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="AFAHC-2026-0421-X8K2"
            className={inputClass}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
          />
        </Field>
        <Button
          type="submit"
          disabled={loading || !codeInput.trim()}
          className="w-full sm:w-auto"
        >
          {loading ? 'Se verifică...' : 'Verifică'}
        </Button>
      </form>

      {error && (
        <div className="mt-6">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {result && (
        <section className="mt-8">
          <p className="flex items-center gap-2 text-lg font-semibold text-emerald-800">
            <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
            Document valid
          </p>
          <dl className="mt-4 divide-y divide-slate-200 rounded-2xl bg-surface px-5 py-1 sm:px-6">
            {rows.map(([label, value]) => (
              <div key={label} className="py-3">
                <dt className="text-sm text-slate-500">{label}</dt>
                <dd className="break-words text-base font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </Page>
  );
}
