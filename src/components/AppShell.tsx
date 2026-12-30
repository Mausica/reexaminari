import { useEffect, useState, type ReactNode } from 'react';
import { LogOut, Menu, Moon, Sun, X, type LucideIcon } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';
import { useTheme } from '../lib/theme.ts';
import { iconButtonClass } from './ui.tsx';

export interface NavItem {
  label: string;
  href: string;
  Icon: LucideIcon;
  active: boolean;
  count?: number;
}

const groupClass = 'gap-1 rounded-xl bg-surface p-1';
const toolClass =
  'flex h-12 w-12 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-raised';
const menuRow =
  'flex min-h-14 w-full items-center gap-4 rounded-lg px-5 text-lg cursor-pointer';

/**
 * A website header that scrolls away with the page: the crest, the pages in one
 * group, the tools in another. Phones get one menu button for both groups.
 */
export function AppShell({
  navItems = [],
  homeHref = '/',
  onLogout,
  wide = false,
  children,
}: {
  navItems?: NavItem[];
  homeHref?: string;
  onLogout?: () => void;
  /** Staff pages use the whole width of a computer screen. */
  wide?: boolean;
  children: ReactNode;
}) {
  const { path } = useRouter();
  const { theme, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const themeLabel = theme === 'dark' ? 'Mod luminos' : 'Mod întunecat';
  const ThemeIcon = theme === 'dark' ? Sun : Moon;
  const hasMenu = navItems.length > 0 || Boolean(onLogout);

  useEffect(() => setMenuOpen(false), [path]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-dvh">
      <header
        className={`relative z-40 mx-auto flex items-center gap-3 px-5 py-3 md:grid md:grid-cols-[1fr_auto_1fr] md:py-5 ${
          wide ? 'max-w-7xl' : 'max-w-3xl'
        }`}
      >
        <Link
          to={homeHref}
          className="flex items-center gap-3 justify-self-start font-display text-lg font-semibold"
        >
          <img src="/assets/stema-afahc.svg" alt="" className="h-12 w-auto" />
          Reexaminări
        </Link>

        {navItems.length > 0 && (
          <nav
            aria-label="Navigare"
            className={`hidden md:col-start-2 md:flex ${groupClass}`}
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`flex min-h-12 items-center rounded-lg px-5 text-base font-medium transition-colors lg:px-6 ${
                  item.active
                    ? 'bg-brand text-on-brand'
                    : 'text-slate-700 hover:bg-raised'
                }`}
              >
                {item.label}
                {item.count ? (
                  <span className="ml-2 tabular-nums opacity-70">
                    {item.count}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        )}

        <div
          className={`ml-auto md:col-start-3 md:justify-self-end ${groupClass} ${
            hasMenu ? 'hidden md:flex' : 'flex'
          }`}
        >
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            title={themeLabel}
            className={toolClass}
          >
            <ThemeIcon className="h-5 w-5" aria-hidden="true" />
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Ieșire"
              title="Ieșire"
              className={toolClass}
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {hasMenu && (
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Închide meniul' : 'Meniu'}
            aria-expanded={menuOpen}
            className={`ml-auto md:hidden ${iconButtonClass}`}
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        )}

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 -z-10 bg-black/40 md:hidden"
              onClick={() => setMenuOpen(false)}
            />
            <nav
              aria-label="Meniu"
              className="absolute inset-x-5 top-full rounded-2xl bg-surface p-3 md:hidden"
            >
              {navItems.map(({ href, label, Icon, active, count }) => (
                <Link
                  key={href}
                  to={href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`${menuRow} ${
                    active ? 'bg-brand font-medium text-on-brand' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {label}
                  {count ? (
                    <span className="ml-auto tabular-nums">{count}</span>
                  ) : null}
                </Link>
              ))}
              <button type="button" onClick={toggle} className={menuRow}>
                <ThemeIcon className="h-5 w-5" aria-hidden="true" />
                {themeLabel}
              </button>
              {onLogout && (
                <button type="button" onClick={onLogout} className={menuRow}>
                  <LogOut className="h-5 w-5" aria-hidden="true" />
                  Ieșire
                </button>
              )}
            </nav>
          </>
        )}
      </header>

      {children}
    </div>
  );
}
