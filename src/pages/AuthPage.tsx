import { useState } from 'react';
import { Button, Notice } from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { friendlyError } from '../lib/errors.ts';

export function AuthPage() {
  const { signInWithGoogle, authError, clearError } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    clearError();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      // Shown below through authError
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-10">
      <div className="text-center">
        <img
          src="/assets/stema-afahc.svg"
          alt="Stema Academiei Forțelor Aeriene „Henri Coandă”"
          className="mx-auto h-28 w-auto"
        />
        <p className="mt-5 text-sm leading-snug text-slate-600">
          Academia Forțelor Aeriene „Henri Coandă”
          <br />
          Facultatea de Sisteme și Securitate Aeriană
        </p>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">
          Reexaminări
        </h1>
        <p className="mt-2 text-base text-slate-600">
          Raportul pentru mărirea notei, depus și avizat online.
        </p>
      </div>

      {authError && (
        <Notice tone="error">
          {friendlyError(
            new Error(authError),
            'Conectarea nu a reușit. Încercați din nou.'
          )}
        </Notice>
      )}

      <div>
        <Button
          className="w-full"
          disabled={submitting}
          onClick={() => void handleSignIn()}
        >
          {submitting ? 'Se conectează...' : 'Intră cu contul Google'}
        </Button>
        <p className="mt-3 text-center text-sm text-slate-500">
          Folosește contul instituțional @afahc.ro
        </p>
      </div>
    </main>
  );
}
