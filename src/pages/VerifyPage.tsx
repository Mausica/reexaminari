import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Search, ShieldAlert } from 'lucide-react';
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
      const data = await verifyPublicCodeDoc(trimmed);
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Codul de verificare nu a fost găsit.'
      );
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

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-xl font-bold text-slate-900">
          Verificare adeverință
        </h1>
        <p className="text-sm text-slate-600">
          Introduceți codul tipărit în subsolul documentului.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Ex: AFAHC-2026-0421-X8K2"
            className="w-full pl-9 pr-3 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !codeInput.trim()}
          className="px-5 py-2.5 bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 text-white text-sm font-medium rounded-lg whitespace-nowrap cursor-pointer"
        >
          {loading ? 'Se verifică...' : 'Verifică'}
        </button>
      </form>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 flex items-start gap-3 text-red-900">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {result && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
            <p className="text-sm font-bold text-emerald-800">
              Document valid și aprobat oficial
            </p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Titular</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {result.studentFullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Nr. înregistrare</dt>
              <dd className="font-semibold text-slate-900 tabular-nums mt-0.5">
                Nr. {result.registrationNumber} /{' '}
                {formatRomanianDate(result.issuedAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Program de studiu</dt>
              <dd className="text-slate-900 mt-0.5">
                Anul {result.studyYear} · {result.specialization}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tip adeverință</dt>
              <dd className="text-slate-900 mt-0.5">{result.certificateLabel}</dd>
            </div>
          </dl>
        </div>
      )}
    </main>
  );
}
