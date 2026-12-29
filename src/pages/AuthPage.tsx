import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function AuthPage() {
  const { signInWithGoogle, authError, clearError } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    clearError();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-7 shadow-sm">
        <div className="space-y-3 text-center">
          <img
            src="/assets/aistudio/image_29b72cbc.png"
            alt="Stema Academiei Forțelor Aeriene „Henri Coandă”"
            className="h-14 w-auto object-contain mx-auto"
          />
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Academia Forțelor Aeriene „Henri Coandă” · FSSA
            </p>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight text-balance">
              Reexaminare (Anexa nr. 1)
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Depunerea și avizarea electronică a raportului de reexaminare în vederea măririi notei (art. 40).
            </p>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        <div className="space-y-4">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-3 px-4 bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-3 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>
              {submitting ? 'Se conectează...' : 'Continuă cu contul Google'}
            </span>
          </button>

          <p className="text-center text-xs text-slate-500 leading-relaxed">
            Acces cu contul instituțional (<span className="font-mono">@afahc.ro</span>).
          </p>
        </div>
      </div>
    </main>
  );
}
