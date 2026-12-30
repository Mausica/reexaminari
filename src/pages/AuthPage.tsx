import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button, Notice } from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { friendlyError } from '../lib/errors.ts';
import { useTheme } from '../lib/theme.ts';

/** The academy site, a separate project. It opens in the theme used here. */
function academyUrl(theme: string): string {
  const url = new URL(
    (import.meta.env.VITE_ACADEMY_URL as string | undefined) ||
      'https://www.afahc.ro/'
  );
  url.searchParams.set('tema', theme);
  return url.href;
}

/**
 * The first page, built like the home page of the academy: the name over the
 * sky with a jet in front of it, and one dark band with the only button. The
 * scene takes the height that is left, so a phone never has to scroll.
 */
export function AuthPage() {
  const { signInWithGoogle, authError, clearError } = useAuth();
  const { theme, toggle } = useTheme();
  const themeLabel = theme === 'dark' ? 'Mod luminos' : 'Mod întunecat';
  const ThemeIcon = theme === 'dark' ? Sun : Moon;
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
    <main className="flex min-h-dvh flex-col">
      <section className="sky relief flex flex-1 flex-col text-white">
        <header className="flex items-center justify-between gap-4 px-5 pt-4 sm:px-10 sm:pt-6 lg:px-16">
          <a
            href={academyUrl(theme)}
            className="flex min-h-12 items-center gap-3 text-sm font-semibold leading-tight underline-offset-4 hover:underline sm:text-base sm:leading-tight"
          >
            <img
              src="/assets/stema-afahc.svg"
              alt=""
              className="h-12 w-auto sm:h-14"
            />
            <span>
              Academia Forțelor Aeriene
              <br />
              „Henri Coandă”
            </span>
          </a>
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            title={themeLabel}
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-white/15"
          >
            <ThemeIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="sky-scene">
          <h1 className="sky-title">Reexaminare</h1>
          <img
            src="/assets/f16.webp"
            alt=""
            width="1700"
            height="1321"
            className="sky-jet"
          />
          <p className="cut-label absolute bottom-0 left-0 bg-paper py-2.5 pl-5 pr-10 text-sm font-semibold text-band sm:pl-10 sm:text-base lg:pl-16">
            Facultatea de Sisteme de Securitate Aeriană
          </p>
        </div>
      </section>

      <section className="bg-band px-5 pb-6 pt-5 text-white sm:px-10 sm:py-8 lg:px-16">
        {authError && (
          <div className="mb-5">
            <Notice tone="error">
              {friendlyError(
                new Error(authError),
                'Conectarea nu a reușit. Încercați din nou.'
              )}
            </Notice>
          </div>
        )}
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-10">
          <div className="max-w-xl">
            <p className="font-display text-xl font-semibold leading-snug sm:text-2xl">
              Raportul tău pentru mărirea notei
            </p>
            <p className="mt-1 text-base text-on-band">
              Îl depui, îl semnezi și vezi la cine a ajuns.
            </p>
          </div>
          <div className="md:w-80 md:shrink-0">
            <Button
              variant="onDark"
              className="min-h-14! w-full"
              disabled={submitting}
              onClick={() => void handleSignIn()}
            >
              <GoogleLogo />
              {submitting ? 'Se conectează...' : 'Intră cu contul Google'}
            </Button>
            <p className="mt-2 text-center text-sm text-on-band">
              Folosește contul instituțional @afahc.ro
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="mr-1 h-5 w-5" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
