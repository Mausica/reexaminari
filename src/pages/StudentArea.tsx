import { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { ReportDocument } from '../components/DocumentSheet.tsx';
import { ReexamStatus } from '../components/ReexamStatus.tsx';
import { ReexamTimeline } from '../components/ReexamTimeline.tsx';
import { DisciplineList, PdfButton } from '../components/ReportParts.tsx';
import {
  BackLink,
  buttonClass,
  Disclosure,
  EmptyState,
  listClass,
  Notice,
  Page,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { Link } from '../lib/router.tsx';
import { countUsedReexamQuota } from '../shared/reexamTemplate.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type { ReexaminationReport } from '../shared/types.ts';
import { REEXAM_MAX_PER_YEAR } from '../shared/validation.ts';
import { emptyDraft, NewReport, SignReport } from './NewReport.tsx';
import { ProfilePage } from './ProfilePage.tsx';

/** Everything under /reexaminare for the person who submits a report. */
export function StudentArea({ path }: { path: string }) {
  const { user } = useAuth();
  const { reports } = useReexamData();
  // Kept here so that going back from the signing step loses nothing.
  const [draft, setDraft] = useState(emptyDraft);

  if (path.startsWith('/reexaminare/nou')) {
    if (user?.role === 'student' && !user.profile?.profileCompleted) {
      return <ProfilePage gate />;
    }
    return path === '/reexaminare/nou/semneaza' ? (
      <SignReport draft={draft} onDraft={setDraft} />
    ) : (
      <NewReport draft={draft} onDraft={setDraft} />
    );
  }

  const reportId = path.match(/^\/reexaminare\/raport\/([^/]+)$/)?.[1];
  if (reportId) {
    const report = reports.find((r) => r.id === reportId);
    return report ? (
      <MyReport report={report} />
    ) : (
      <Page title="Raport" back={{ to: '/reexaminare', label: 'Rapoarte' }}>
        <EmptyState>Raportul nu a fost găsit.</EmptyState>
      </Page>
    );
  }

  return <MyReports />;
}

function MyReports() {
  const { user } = useAuth();
  const { reports, config } = useReexamData();
  const used = countUsedReexamQuota(
    reports,
    user?.id || '',
    config.academicYear
  );

  return (
    <Page
      lead="Rapoartele mele de"
      title="Reexaminare"
      back={
        user?.role === 'student'
          ? undefined
          : { to: '/reexaminare/setari', label: 'Setări' }
      }
    >
      <section className="rounded-2xl bg-accent p-5 text-on-accent sm:p-6">
        <p>
          <span className="block font-display text-4xl font-bold leading-none tabular-nums">
            {used} din {REEXAM_MAX_PER_YEAR}
          </span>
          <span className="mt-1.5 block text-base text-on-accent-soft">
            reexaminări folosite în {config.academicYear}
          </span>
        </p>
        <Link
          to="/reexaminare/nou"
          className={buttonClass('primary', 'mt-8 w-full sm:w-auto')}
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          Raport nou
        </Link>
      </section>

      {reports.length === 0 ? (
        <EmptyState>Nu ai depus încă niciun raport.</EmptyState>
      ) : (
        <ul className={`mt-3 ${listClass}`}>
          {reports.map((r) => (
            <li key={r.id}>
              <Link
                to={`/reexaminare/raport/${r.id}`}
                className="flex items-center gap-3 py-4"
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-display text-lg font-semibold leading-snug">
                    {r.disciplines.map((d) => d.disciplineName).join(', ')}
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                    <ReexamStatus status={r.status} />
                    <span className="tabular-nums">
                      {formatRomanianDate(r.createdAt)}
                    </span>
                  </span>
                </span>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

function MyReport({ report }: { report: ReexaminationReport }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 pb-16 pt-4 sm:pt-8">
      <BackLink to="/reexaminare" label="Rapoarte" />
      <header className="rounded-2xl bg-accent p-5 text-on-accent sm:p-6">
        <ReexamStatus status={report.status} />
        <h1 className="mt-8 break-words text-3xl font-bold leading-tight tracking-tight">
          {report.registrationNumber
            ? `Raport nr. ${report.registrationNumber}`
            : 'Raport de reexaminare'}
        </h1>
        <p className="mt-1 text-base text-on-accent-soft">
          {report.targetSession}
        </p>
      </header>

      {report.status === 'respins_automat' && (
        <div className="mt-5">
          <Notice tone="error">
            Raportul depășește limita de {REEXAM_MAX_PER_YEAR} reexaminări pe an
            și a fost respins automat. Justificarea apare în PDF.
          </Notice>
        </div>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-lg font-semibold">Unde se află</h2>
        <div className="rounded-2xl bg-surface p-5 sm:p-6">
          <ReexamTimeline report={report} />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Discipline</h2>
        <DisciplineList
          disciplines={report.disciplines}
          examDateMeaning={report.examDateMeaning}
          showDecision={report.status !== 'respins_automat'}
        />
        {report.studentNotes && (
          <p className="mt-3 break-words text-base text-slate-600">
            Observația ta: {report.studentNotes}
          </p>
        )}
      </section>

      <div className="mt-6 rounded-2xl bg-surface px-5 py-1 sm:px-6">
        <Disclosure title="Document">
          <div className="mb-3">
            <PdfButton report={report} />
          </div>
          <ReportDocument report={report} />
        </Disclosure>
      </div>
    </main>
  );
}
