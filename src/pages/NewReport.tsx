import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { DocumentSheet } from '../components/DocumentSheet.tsx';
import { DisciplineList } from '../components/ReportParts.tsx';
import {
  Button,
  cardClass,
  Disclosure,
  Field,
  inputClass,
  Notice,
  Page,
  Section,
  useToast,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { friendlyError } from '../lib/errors.ts';
import { createReexamReportDoc } from '../lib/reexamService.ts';
import { Link, useRouter } from '../lib/router.tsx';
import {
  countUsedReexamQuota,
  REEXAM_SESSIONS,
} from '../shared/reexamTemplate.ts';
import { formatStudentFullName } from '../shared/templateEngine.ts';
import type {
  AuthUser,
  ReexamDiscipline,
  ReexamDisciplineItem,
  ReexamExamDateMeaning,
  StudyYear,
} from '../shared/types.ts';
import {
  createReexamReportSchema,
  FACULTY_SPECIALIZATIONS,
  REEXAM_DECLARATION_TEXT,
  REEXAM_EXAM_DATE_MEANING_LABELS,
  REEXAM_MAX_PER_YEAR,
} from '../shared/validation.ts';

const MANUAL = 'manual';
const GRADES = [5, 6, 7, 8, 9];

interface DraftRow {
  key: number;
  /** Id from the catalogue, MANUAL when typed by hand, '' when not chosen. */
  choice: string;
  name: string;
  titularName: string;
  titularEmail: string;
  examDate: string;
  grade: number | null;
}

export interface ReportDraft {
  session: string;
  rows: DraftRow[];
  notes: string;
}

let nextKey = 0;
const emptyRow = (): DraftRow => ({
  key: nextKey++,
  choice: '',
  name: '',
  titularName: '',
  titularEmail: '',
  examDate: '',
  grade: null,
});

export const emptyDraft = (): ReportDraft => ({
  session: REEXAM_SESSIONS[0],
  rows: [emptyRow()],
  notes: '',
});

interface StepProps {
  draft: ReportDraft;
  onDraft: (next: ReportDraft) => void;
}

type RowErrors = Partial<
  Record<
    'choice' | 'name' | 'titularName' | 'titularEmail' | 'examDate' | 'grade',
    string
  >
>;

function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function checkRows(
  rows: DraftRow[],
  dateMeaning: ReexamExamDateMeaning
): RowErrors[] {
  const seen = new Set<string>();
  const today = localToday();
  return rows.map((row) => {
    const errors: RowErrors = {};
    if (!row.choice) {
      errors.choice = 'Alege disciplina.';
    } else {
      const name = row.name.trim().toLowerCase();
      if (name.length < 2) errors.name = 'Scrie denumirea disciplinei.';
      else if (seen.has(name)) {
        errors[row.choice === MANUAL ? 'name' : 'choice'] =
          'Disciplina este deja în raport.';
      }
      seen.add(name);
      if (row.titularName.trim().length < 2) {
        errors.titularName = 'Scrie numele titularului.';
      }
      if (
        row.titularEmail.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.titularEmail.trim())
      ) {
        errors.titularEmail = 'Adresa de email nu este validă.';
      }
    }
    if (!row.examDate) errors.examDate = 'Alege data.';
    else if (dateMeaning === 'data_notei' && row.examDate > today) {
      errors.examDate = 'Data examenului nu poate fi în viitor.';
    } else if (dateMeaning === 'data_dorita' && row.examDate < today) {
      errors.examDate = 'Data dorită nu poate fi în trecut.';
    }
    if (row.grade === null) errors.grade = 'Alege nota.';
    return errors;
  });
}

const isClean = (errors: RowErrors[]) =>
  errors.every((e) => Object.keys(e).length === 0);

function toItems(rows: DraftRow[]): ReexamDisciplineItem[] {
  return rows.map((row, idx) => {
    const name = row.name.trim();
    const slug =
      name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32) || 'mat';
    return {
      disciplineId:
        row.choice === MANUAL
          ? `custom-${slug}-${idx + 1}`
          : row.choice.slice(0, 64),
      disciplineName: name,
      titularName: row.titularName.trim(),
      titularEmail: row.titularEmail.trim().toLowerCase(),
      examDate: row.examDate,
      currentGrade: row.grade ?? 0,
      titularDecision: 'in_asteptare',
    };
  });
}

function getApplicant(user: AuthUser): {
  fullName: string;
  studyYear: StudyYear;
  specialization: string;
} {
  const profile = user.profile;
  return {
    fullName:
      profile?.lastName && profile.firstName
        ? formatStudentFullName(profile)
        : user.displayName || user.email,
    studyYear: profile?.studyYear || 'I',
    specialization: profile?.specialization || FACULTY_SPECIALIZATIONS[0],
  };
}

function OverLimit({ count }: { count: number }) {
  const { user } = useAuth();
  const { reports, config } = useReexamData();
  const used = countUsedReexamQuota(
    reports,
    user?.id || '',
    config.academicYear
  );
  if (used + count <= REEXAM_MAX_PER_YEAR) return null;
  return (
    <Notice tone="warning">
      Ai folosit deja {used} din {REEXAM_MAX_PER_YEAR} reexaminări în acest an.
      Dacă trimiți raportul așa, va fi <strong>respins automat</strong>.
    </Notice>
  );
}

/* ---------- Step 1: what is asked for ---------- */

export function NewReport({ draft, onDraft }: StepProps) {
  const { user } = useAuth();
  const { disciplines, config } = useReexamData();
  const { navigate } = useRouter();
  const [submitted, setSubmitted] = useState(false);

  const errors = submitted
    ? checkRows(draft.rows, config.examDateMeaning)
    : draft.rows.map((): RowErrors => ({}));

  const patchRow = (index: number, patch: Partial<DraftRow>) =>
    onDraft({
      ...draft,
      rows: draft.rows.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = checkRows(draft.rows, config.examDateMeaning);
    if (isClean(found)) {
      navigate('/reexaminare/nou/semneaza');
      return;
    }
    setSubmitted(true);
    const first = found.findIndex((row) => Object.keys(row).length > 0);
    document
      .getElementById(`disciplina-${draft.rows[first].key}`)
      ?.scrollIntoView({ block: 'start' });
  };

  return (
    <Page
      title="Raport nou"
      back={{ to: '/reexaminare', label: 'Rapoarte' }}
      aside={<span className="text-sm text-slate-500">Pasul 1 din 2</span>}
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-3">
        <div className={cardClass}>
          <Field label="Sesiunea" htmlFor="session">
            <select
              id="session"
              className={inputClass}
              value={draft.session}
              onChange={(e) => onDraft({ ...draft, session: e.target.value })}
            >
              {REEXAM_SESSIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {draft.rows.map((row, index) => (
          <DisciplineFields
            key={row.key}
            row={row}
            number={draft.rows.length > 1 ? index + 1 : undefined}
            errors={errors[index]}
            catalog={disciplines}
            ownYear={user?.profile?.studyYear}
            dateMeaning={config.examDateMeaning}
            onChange={(patch) => patchRow(index, patch)}
            onRemove={
              draft.rows.length > 1
                ? () =>
                    onDraft({
                      ...draft,
                      rows: draft.rows.filter((_, i) => i !== index),
                    })
                : undefined
            }
          />
        ))}

        {draft.rows.length < REEXAM_MAX_PER_YEAR && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() =>
              onDraft({ ...draft, rows: [...draft.rows, emptyRow()] })
            }
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            Încă o disciplină
          </Button>
        )}

        <OverLimit count={draft.rows.length} />

        <Button type="submit" className="w-full">
          Continuă
        </Button>
      </form>
    </Page>
  );
}

function DisciplineFields({
  row,
  number,
  errors,
  catalog,
  ownYear,
  dateMeaning,
  onChange,
  onRemove,
}: {
  row: DraftRow;
  number?: number;
  errors: RowErrors;
  catalog: ReexamDiscipline[];
  ownYear?: StudyYear;
  dateMeaning: ReexamExamDateMeaning;
  onChange: (patch: Partial<DraftRow>) => void;
  onRemove?: () => void;
}) {
  const id = (name: string) => `${name}-${row.key}`;
  const manual = row.choice === MANUAL;
  const own = catalog.filter((d) => d.studyYear === ownYear);
  const others = catalog.filter((d) => d.studyYear !== ownYear);

  const choose = (choice: string) => {
    const found = catalog.find((d) => d.id === choice);
    onChange({
      choice,
      name: found?.name || '',
      titularName: found?.titularName || '',
      titularEmail: found?.titularEmail || '',
    });
  };

  return (
    <fieldset
      id={`disciplina-${row.key}`}
      className={`scroll-mt-4 space-y-5 ${cardClass}`}
    >
      <legend className="sr-only">Disciplina {number ?? 1}</legend>
      {number && (
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold">Disciplina {number}</p>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="-mr-2 min-h-11 px-2 text-base text-red-700 cursor-pointer"
            >
              Șterge
            </button>
          )}
        </div>
      )}

      <Field
        label="Disciplina"
        htmlFor={id('choice')}
        error={errors.choice}
        hint={row.choice && !manual ? `Titular: ${row.titularName}` : undefined}
      >
        <select
          id={id('choice')}
          className={inputClass}
          value={row.choice}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="" disabled>
            Alege disciplina
          </option>
          {own.length > 0 && (
            <optgroup label={`Anul ${ownYear}`}>
              {own.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </optgroup>
          )}
          {others.length > 0 && (
            <optgroup label={own.length > 0 ? 'Alți ani' : 'Discipline'}>
              {others.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (anul {d.studyYear})
                </option>
              ))}
            </optgroup>
          )}
          <option value={MANUAL}>Altă disciplină (o scriu eu)</option>
        </select>
      </Field>

      {manual && (
        <>
          <Field
            label="Denumirea disciplinei"
            htmlFor={id('name')}
            error={errors.name}
          >
            <input
              id={id('name')}
              maxLength={160}
              className={inputClass}
              value={row.name}
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </Field>
          <Field
            label="Titularul, cu gradul didactic"
            htmlFor={id('titular')}
            error={errors.titularName}
          >
            <input
              id={id('titular')}
              maxLength={120}
              placeholder="Conf. univ. dr. ing. ..."
              className={inputClass}
              value={row.titularName}
              onChange={(e) => onChange({ titularName: e.target.value })}
            />
          </Field>
          <Field
            label="Emailul titularului (opțional)"
            htmlFor={id('email')}
            error={errors.titularEmail}
          >
            <input
              id={id('email')}
              type="email"
              autoCapitalize="none"
              maxLength={160}
              className={inputClass}
              value={row.titularEmail}
              onChange={(e) => onChange({ titularEmail: e.target.value })}
            />
          </Field>
        </>
      )}

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700">
          Nota actuală
        </legend>
        <div className="grid grid-cols-5 gap-2">
          {GRADES.map((grade) => (
            <label
              key={grade}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-raised text-lg tabular-nums has-checked:border-brand has-checked:bg-brand has-checked:font-semibold has-checked:text-on-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
            >
              <input
                type="radio"
                name={id('grade')}
                className="sr-only"
                checked={row.grade === grade}
                onChange={() => onChange({ grade })}
              />
              {grade}
            </label>
          ))}
        </div>
        {errors.grade && (
          <p role="alert" className="mt-1.5 text-sm text-red-700">
            {errors.grade}
          </p>
        )}
      </fieldset>

      <Field
        label={
          dateMeaning === 'data_dorita'
            ? REEXAM_EXAM_DATE_MEANING_LABELS.data_dorita.formLabel
            : 'Data examenului la care ai luat nota'
        }
        htmlFor={id('date')}
        error={errors.examDate}
      >
        <input
          id={id('date')}
          type="date"
          min={dateMeaning === 'data_dorita' ? localToday() : undefined}
          max={dateMeaning === 'data_notei' ? localToday() : undefined}
          className={`${inputClass} appearance-none`}
          value={row.examDate}
          onChange={(e) => onChange({ examDate: e.target.value })}
        />
      </Field>
    </fieldset>
  );
}

/* ---------- Step 2: check, declare, send ---------- */

export function SignReport({ draft, onDraft }: StepProps) {
  const { user } = useAuth();
  const { reports, config, putReport } = useReexamData();
  const { navigate } = useRouter();
  const toast = useToast();
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const complete = isClean(checkRows(draft.rows, config.examDateMeaning));
  useEffect(() => {
    // Opened directly or after a reload: there is nothing to sign yet.
    if (!complete && !sending) navigate('/reexaminare/nou');
  }, [complete, sending, navigate]);

  if (!user || !complete) return null;

  const applicant = getApplicant(user);
  const items = toItems(draft.rows);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = createReexamReportSchema.safeParse({
      academicYear: config.academicYear,
      targetSession: draft.session,
      studentDeclarationAccepted: accepted,
      studentNotes: draft.notes.trim() || undefined,
      disciplines: items.map(({ titularDecision: _pending, ...item }) => item),
    });
    if (!parsed.success) {
      setError(
        accepted
          ? parsed.error.issues[0]?.message || 'Verifică datele raportului.'
          : 'Bifează declarația ca să poți trimite raportul.'
      );
      return;
    }

    setSending(true);
    try {
      const created = await createReexamReportDoc({
        studentId: user.id,
        studentEmail: user.email,
        studentFullName: applicant.fullName,
        studyYear: applicant.studyYear,
        specialization: applicant.specialization,
        academicYear: parsed.data.academicYear,
        targetSession: parsed.data.targetSession,
        studentNotes: parsed.data.studentNotes,
        disciplines: parsed.data.disciplines,
        existingReports: reports,
        councilResolutionNumber: config.councilResolutionNumber,
        examDateMeaning: config.examDateMeaning,
      });
      putReport(created);
      navigate(`/reexaminare/raport/${created.id}`);
      onDraft(emptyDraft());
      if (created.status !== 'respins_automat') {
        toast('Raportul a fost trimis la titular.');
      }
    } catch (err) {
      setError(friendlyError(err, 'Raportul nu a putut fi trimis.'));
      setSending(false);
    }
  };

  return (
    <Page
      title="Verifică și semnează"
      back={{ to: '/reexaminare/nou', label: 'Înapoi' }}
      aside={
        <span className="shrink-0 text-sm text-slate-500">Pasul 2 din 2</span>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-3">
        <div className={`flex items-start justify-between gap-4 ${cardClass}`}>
          <div className="min-w-0">
            <p className="break-words text-base font-medium">
              {applicant.fullName}
            </p>
            <p className="text-sm text-slate-600">
              Anul {applicant.studyYear}, {applicant.specialization}
            </p>
            <p className="text-sm text-slate-600">{draft.session}</p>
          </div>
          {user.role === 'student' && (
            <Link
              to="/student/profil"
              className="-my-2.5 inline-flex min-h-11 shrink-0 items-center text-base text-brand"
            >
              Modifică
            </Link>
          )}
        </div>

        <Section title={items.length === 1 ? 'Disciplina' : 'Discipline'}>
          <DisciplineList
            disciplines={items}
            examDateMeaning={config.examDateMeaning}
            showDecision={false}
          />
        </Section>

        <div className={cardClass}>
          <Field label="Observații (opțional)" htmlFor="notes">
            <textarea
              id="notes"
              rows={2}
              maxLength={400}
              className={inputClass}
              value={draft.notes}
              onChange={(e) => onDraft({ ...draft, notes: e.target.value })}
            />
          </Field>
        </div>

        <div className="rounded-2xl bg-surface px-5 py-1 sm:px-6">
          <Disclosure title="Vezi documentul">
            <DocumentSheet
              studentFullName={applicant.fullName}
              studyYear={applicant.studyYear}
              specialization={applicant.specialization}
              academicYear={config.academicYear}
              targetSession={draft.session}
              disciplines={items}
              councilResolutionNumber={config.councilResolutionNumber}
              examDateMeaning={config.examDateMeaning}
            />
          </Disclosure>
        </div>

        <OverLimit count={items.length} />

        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-surface p-5">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-6 w-6 shrink-0 accent-brand"
          />
          <span className="text-sm leading-relaxed text-slate-700">
            {REEXAM_DECLARATION_TEXT}
          </span>
        </label>

        {error && <Notice tone="error">{error}</Notice>}

        <Button type="submit" disabled={sending} className="w-full">
          {sending ? 'Se trimite...' : 'Semnează și trimite'}
        </Button>
      </form>
    </Page>
  );
}
