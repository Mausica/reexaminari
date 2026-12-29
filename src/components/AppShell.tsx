import type { ReactNode } from 'react';
import { Moon, Sun, type LucideIcon } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { useTheme } from '../lib/theme.ts';

export interface NavItem {
  label: string;
  href: string;
  Icon: LucideIcon;
  active: boolean;
  count?: number;
}

/**
 * Phones: slim header and a tab bar within thumb reach.
 * Computers: the same destinations sit in the header.
 * `focused` hides the tab bar on pages that have their own main action.
 */
export function AppShell({
  navItems = [],
  homeHref = '/',
  focused = false,
  onLogout,
  children,
}: {
  navItems?: NavItem[];
  homeHref?: string;
  focused?: boolean;
  onLogout?: () => void;
  children: ReactNode;
}) {
  const showTabs = navItems.length > 0 && !focused;
  const { theme, toggle } = useTheme();
  const themeLabel = theme === 'dark' ? 'Mod luminos' : 'Mod întunecat';

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-gold bg-band text-white">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-5 px-5">
          <Link to={homeHref} className="flex items-center gap-3">
            <img
              src="/assets/stema-afahc.svg"
              alt=""
              className="h-11 w-auto"
            />
            <span className="leading-tight">
              <span className="block text-base font-semibold">Reexaminări</span>
              <span className="block text-xs text-white/75">AFAHC, FSSA</span>
            </span>
          </Link>
          <nav aria-label="Navigare" className="hidden flex-1 gap-1 self-stretch md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`-mb-0.5 flex items-center border-b-2 px-3 text-base ${
                  item.active
                    ? 'border-gold bg-white/10 font-medium text-white'
                    : 'border-transparent text-white/75 hover:text-white'
                }`}
              >
                {item.label}
                {item.count ? (
                  <span className="ml-2 tabular-nums text-gold">
                    {item.count}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            title={themeLabel}
            className="-mr-3 ml-auto flex h-11 w-11 items-center justify-center text-white/75 hover:text-white cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="-mr-2 min-h-11 px-2 text-base text-white/75 hover:text-white cursor-pointer"
            >
              Ieșire
            </button>
          )}
        </div>
      </header>

      <div className={`flex-1 ${showTabs ? 'pb-20 md:pb-0' : ''}`}>
        {children}
      </div>

      {showTabs && (
        <nav
          aria-label="Navigare"
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-300 bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {navItems.map(({ href, label, Icon, active, count }) => (
            <Link
              key={href}
              to={href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 border-t-2 text-xs ${
                active ? 'border-brand font-semibold text-brand'
                  : 'border-transparent text-slate-600'
              }`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
              {label}
              {count ? (
                <span className="absolute left-1/2 top-1 ml-2 min-w-5 rounded-full bg-brand px-1.5 text-center text-xs font-semibold leading-5 text-on-brand tabular-nums">
                  {count}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
