import type { AuthUser } from '../shared/types.ts';

export interface NavItem {
  id: string;
  label: string;
  href: string;
}

interface TopBarProps {
  user: AuthUser | null;
  navItems: NavItem[];
  activeRoute: string;
  onNavigate: (href: string) => void;
  onLogout: () => void;
}

export function TopBar({
  user,
  navItems,
  activeRoute,
  onNavigate,
  onLogout,
}: TopBarProps) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() =>
            onNavigate(
              user
                ? user.role === 'student'
                  ? '/reexaminare'
                  : '/reexaminare/flux'
                : '/'
            )
          }
          className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-[#1E3A5F] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E3A5F]"
        >
          <img
            src="/assets/aistudio/image_29b72cbc.png"
            alt="Stema AFAHC"
            className="h-8 w-auto object-contain"
          />
          <span>FSSA · Reexaminări</span>
        </button>

        <nav
          aria-label="Navigare principală"
          className="hidden md:flex items-center gap-6 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.href;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.href)}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#1E3A5F] text-[#1E3A5F]'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#152a45] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Deconectare
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#152a45] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Autentificare
            </button>
          )}
        </div>
      </div>

      {navItems.length > 0 && (
        <nav
          aria-label="Navigare mobilă"
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.href;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.href)}
                className={`text-xs font-medium py-1 border-b-2 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#1E3A5F] text-[#1E3A5F]'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
