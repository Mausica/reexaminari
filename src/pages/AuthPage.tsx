import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button, Heading, iconButtonClass, Notice } from '../components/ui.tsx';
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
 * The first page: a panel that says who it is from and one with the only
 * button. They stand side by side when there is room. On a phone the picture
 * takes the height that is left, so the page never has to scroll.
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
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col p-3 sm:p-5 md:justify-center">
      <div className="relative flex flex-1 flex-col gap-3 md:grid md:flex-none md:grid-cols-2">
        <section className="sky relief min-h-52 flex-1 rounded-2xl text-white md:min-h-[min(38rem,calc(100dvh-2.5rem))]">
          <img
            src="/assets/f16.webp"
            alt=""
            width="1700"
            height="1321"
            className="sky-jet"
          />
          <a
            href={academyUrl(theme)}
            className="absolute left-4 right-20 top-4 flex min-h-12 items-center gap-3 text-[clamp(0.75rem,3.6vw,0.875rem)] font-semibold leading-tight underline-offset-4 hover:underline lg:left-6 lg:right-6 lg:top-6 lg:text-base lg:leading-tight"
          >
            <img
              src="/assets/stema-afahc.svg"
              alt=""
              className="h-12 w-auto lg:h-14"
            />
            <span>
              Academia Forțelor Aeriene
              <br />
              „Henri Coandă”
            </span>
          </a>
          <p className="cut-label absolute bottom-0 left-0 bg-label py-2.5 pl-4 pr-8 text-[clamp(0.75rem,3.6vw,0.875rem)] font-semibold text-on-label lg:pl-6 lg:pr-10 lg:text-base">
            Facultatea de Sisteme de Securitate Aeriană
          </p>
        </section>

        <section className="flex flex-col rounded-2xl bg-surface p-5 md:p-6 lg:p-10">
          <Heading lead="Raportul tău de" title="Reexaminare" />
          <p className="mt-3 max-w-sm text-base text-slate-600 lg:text-lg">
            Ceri mărirea notei, semnezi cu contul academiei și vezi aici când
            este avizat.
          </p>

          <div className="mt-auto pt-6">
            {authError && (
              <div className="mb-4">
                <Notice tone="error">
                  {friendlyError(
                    new Error(authError),
                    'Conectarea nu a reușit. Încercați din nou.'
                  )}
                </Notice>
              </div>
            )}
            <Button
              className="min-h-14! w-full"
              disabled={submitting}
              onClick={() => void handleSignIn()}
            >
              <GoogleLogo />
              {submitting ? 'Se conectează...' : 'Intră cu contul Google'}
            </Button>
            <p className="mt-3 text-center text-sm text-slate-500">
              Folosește contul instituțional @afahc.ro
            </p>
          </div>
        </section>

        <div className="absolute right-3 top-3 md:right-[calc(50%+1.125rem)] lg:right-5 lg:top-5">
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            title={themeLabel}
            className={iconButtonClass}
          >
            <ThemeIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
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
