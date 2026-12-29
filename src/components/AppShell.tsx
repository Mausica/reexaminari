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
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-surface">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-5 px-5">
          <Link to={homeHref} className="flex items-center gap-2.5 font-semibold">
            <img
              src="/assets/stema-afahc.svg"
              alt=""
              className="h-9 w-auto"
            />
            Reexaminări
          </Link>
          <nav aria-label="Navigare" className="hidden flex-1 gap-1 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`rounded-full px-4 py-2 text-base ${
                  item.active
                    ? 'bg-tint font-medium text-brand'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {item.count ? (
                  <span className="ml-2 tabular-nums text-brand">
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
            className="-mr-3 ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer"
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
              className="-mr-2 min-h-11 px-2 text-base text-slate-600 hover:text-slate-900 cursor-pointer"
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
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {navItems.map(({ href, label, Icon, active, count }) => (
            <Link
              key={href}
              to={href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs ${
                active ? 'font-semibold text-brand' : 'text-slate-500'
              }`}
            >
              <span
                className={`rounded-full px-5 py-1 ${active ? 'bg-tint' : ''}`}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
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
