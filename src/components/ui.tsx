import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Link, useRouter } from '../lib/router.tsx';

/* ---------- Buttons ---------- */

type Variant = 'primary' | 'secondary' | 'danger' | 'quiet' | 'onDark';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-dark',
  secondary:
    'border border-slate-300 bg-raised text-slate-900 hover:bg-slate-50',
  danger: 'bg-danger text-white hover:bg-danger-dark',
  quiet: 'text-brand hover:bg-slate-100',
  // For a band that is dark in both themes.
  onDark: 'bg-paper text-band hover:bg-white',
};

export function buttonClass(variant: Variant = 'primary', extra = ''): string {
  return `inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-6 text-base font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default ${VARIANTS[variant]} ${extra}`;
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: { variant?: Variant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass(variant, className)} {...rest} />
  );
}

/** A square, light button that holds a single icon. */
export const iconButtonClass =
  'flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-raised text-slate-900 transition-colors hover:bg-slate-50 cursor-pointer disabled:cursor-default disabled:opacity-40';

/** One section of a page. */
export const cardClass = 'rounded-2xl bg-surface p-5 sm:p-6';

/** A section that groups rows of the same kind. */
export const listClass =
  'divide-y divide-slate-200 rounded-2xl bg-surface px-5 py-1 sm:px-6';

/* ---------- Form fields ---------- */

// 16px text: anything smaller makes iPhones zoom in when the field is focused.
export const inputClass =
  'w-full min-h-12 rounded-lg border border-slate-300 bg-raised px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400';

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-sm text-slate-500">{hint}</p>
      )}
    </div>
  );
}

/* ---------- Page structure ---------- */

/** One section of a page: a card with its name on top. */
export function Section({
  title,
  className = '',
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`${cardClass} ${className}`}>
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Two lines, the second one stronger. */
export function Heading({ lead, title }: { lead?: string; title: string }) {
  return (
    <h1 className="title-lg min-w-0 break-words text-3xl leading-tight sm:text-4xl sm:leading-tight">
      {lead && <span className="block font-normal">{lead}</span>}
      <span className="block font-semibold">{title}</span>
    </h1>
  );
}

export function Page({
  lead,
  title,
  back,
  aside,
  wide = false,
  children,
}: {
  lead?: string;
  title: string;
  back?: { to: string; label: string };
  aside?: ReactNode;
  /** For lists that use the whole width of a computer screen. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      className={`mx-auto w-full px-5 pb-16 pt-6 sm:pt-8 ${wide ? 'max-w-7xl' : 'max-w-3xl'}`}
    >
      {back && <BackLink {...back} />}
      <div className="mb-6 flex items-end justify-between gap-4">
        <Heading lead={lead} title={title} />
        {aside}
      </div>
      {children}
    </main>
  );
}

export function BackLink({
  to,
  label,
  className = '',
}: {
  to: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={`mb-5 inline-flex items-center gap-3 pr-3 text-base font-medium ${className}`}
    >
      <span className={iconButtonClass}>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </span>
      {label}
    </Link>
  );
}

/** A section that is one large link. */
export function TileLink({
  to,
  title,
  detail,
}: {
  to: string;
  title: string;
  detail?: string;
}) {
  return (
    <Link
      to={to}
      className="fill-row flex items-center gap-3 rounded-2xl bg-surface p-5 sm:p-6"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-semibold leading-snug">
          {title}
        </span>
        {detail && (
          <span className="mt-1 block text-sm text-slate-600">{detail}</span>
        )}
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-slate-400"
        aria-hidden="true"
      />
    </Link>
  );
}

export function Disclosure({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  // The content is mounted only while open, so a closed document never prints.
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      open={open}
      className="group border-b border-slate-200 last:border-b-0"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-base font-medium">
        {title}
        <ChevronRight
          className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
      </summary>
      {open && <div className="pb-5">{children}</div>}
    </details>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="py-12 text-center text-base text-slate-500">{children}</p>
  );
}

export function Loading() {
  return <EmptyState>Se încarcă...</EmptyState>;
}

/* ---------- Messages ---------- */

export function Notice({
  tone,
  children,
}: {
  tone: 'error' | 'warning';
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl px-4 py-3 text-base ${
        tone === 'error'
          ? 'bg-red-50 text-red-900'
          : 'bg-amber-50 text-amber-950'
      }`}
    >
      {children}
    </div>
  );
}

const ToastContext = createContext<(message: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const { path } = useRouter();
  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null
  );
  const show = useCallback(
    (message: string) => setToast({ id: Date.now(), message }),
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // A message belongs to the page it appeared on. One shown together with a
  // page change (such as "sent") is kept.
  useEffect(() => {
    setToast((t) => (t && Date.now() - t.id > 500 ? null : t));
  }, [path]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      >
        {toast && (
          <p
            key={toast.id}
            className="max-w-md rounded-xl bg-toast px-5 py-3 text-base text-white shadow-lg"
          >
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ---------- Dialog ---------- */

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="sheet"
    >
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide"
            className={iconButtonClass}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
