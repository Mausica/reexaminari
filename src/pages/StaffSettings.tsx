import { useState, type FormEvent } from 'react';
import { Check, Circle, Copy, Download } from 'lucide-react';
import {
  Button,
  buttonClass,
  Disclosure,
  EmptyState,
  Field,
  inputClass,
  Notice,
  Page,
  Section,
  TileLink,
  useToast,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { downloadTextFile } from '../lib/download.ts';
import { friendlyError } from '../lib/errors.ts';
import {
  saveReexamConfig,
  saveReexamDiscipline,
  seedDefaultReexamDisciplines,
} from '../lib/reexamService.ts';
import {
  averageResolutionLabel,
  checkScenarios,
  CIRCUIT_STEPS,
  FIRST_MEETING_QUESTIONS,
  GLOSSARY_TERMS,
  HEADLINE_FACTS,
  OPTIONS_COMPARISON,
  READINESS_ITEMS,
  READINESS_STORAGE_KEY,
  ROADMAP_PHASES,
  SIGNATURE_MEANING,
  SOLUTION_LIMITS,
  SOURCE_PDF_URL,
} from '../shared/pilot.ts';
import {
  buildPowerAutomateHtmlTemplate,
  buildTestingReportMarkdown,
  isReexamOpenStatus,
} from '../shared/reexamTemplate.ts';
import type {
  ReexamConfig,
  ReexamExamDateMeaning,
  StudyYear,
} from '../shared/types.ts';
import {
  FACULTY_SPECIALIZATIONS,
  REEXAM_EXAM_DATE_MEANING_LABELS,
  reexamConfigSchema,
  STUDY_YEARS,
} from '../shared/validation.ts';

const BASE = '/reexaminare/setari';
const BACK = { to: BASE, label: 'Setări' };

export function StaffSettings({ section }: { section?: string }) {
  switch (section) {
    case 'discipline':
      return <Disciplines />;
    case 'configurare':
      return <Configuration />;
    case 'testare':
      return <Testing />;
    case 'pilot':
      return <Pilot />;
    case 'sablon':
      return <Template />;
    default:
      return <Menu />;
  }
}

function Menu() {
  const { user } = useAuth();
  const { reports, disciplines } = useReexamData();
  const done = checkScenarios(reports).filter((s) => s.done).length;
  return (
    <Page wide title="Setări">
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-3">
        <TileLink
          to={`${BASE}/discipline`}
          title="Discipline"
          detail={`${disciplines.length} în catalog`}
        />
        <TileLink
          to={`${BASE}/configurare`}
          title="Configurare"
          detail="An universitar, avizatori, termene"
        />
        <TileLink
          to={`${BASE}/testare`}
          title="Testare și pregătire"
          detail={`${done} din 6 scenarii făcute`}
        />
        <TileLink
          to={`${BASE}/pilot`}
          title="Despre pilot"
          detail="Cifre, plan, comparație, glosar"
        />
        <TileLink
          to={`${BASE}/sablon`}
          title="Șablon Power Automate"
          detail="HTML pentru Microsoft 365"
        />
        {user?.role === 'secretary' && (
          <TileLink
            to="/reexaminare"
            title="Depune un raport de test"
            detail="Formularul văzut de student"
          />
        )}
      </div>
    </Page>
  );
}

/* ---------- Discipline catalogue ---------- */

const emptyDiscipline = {
  code: '',
  name: '',
  studyYear: 'I' as StudyYear,
  semester: 'I' as 'I' | 'II',
  specialization: FACULTY_SPECIALIZATIONS[0] as string,
  titularName: '',
  titularEmail: '',
};

function Disciplines() {
  const { disciplines, setDisciplines } = useReexamData();
  const toast = useToast();
  const [form, setForm] = useState(emptyDiscipline);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<typeof emptyDiscipline>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !form.code.trim() ||
      !form.name.trim() ||
      !form.titularName.trim() ||
      !form.titularEmail.trim()
    ) {
      setError('Completați toate câmpurile.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await saveReexamDiscipline({
        ...form,
        code: form.code.trim().toUpperCase(),
        active: true,
      });
      setDisciplines(
        [...disciplines, saved].sort((a, b) => a.code.localeCompare(b.code))
      );
      setForm(emptyDiscipline);
      toast('Disciplina a fost adăugată.');
    } catch (err) {
      setError(friendlyError(err, 'Disciplina nu a putut fi salvată.'));
    } finally {
      setBusy(false);
    }
  };

  const seed = async () => {
    setBusy(true);
    setError(null);
    try {
      setDisciplines(await seedDefaultReexamDisciplines());
      toast('Catalogul de test a fost salvat.');
    } catch (err) {
      setError(friendlyError(err, 'Catalogul nu a putut fi salvat.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page wide title="Discipline" back={BACK}>
      {error && (
        <div className="mb-5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      <div className="rounded-2xl bg-surface px-5 py-1 sm:px-6">
        <Disclosure title="Adaugă o disciplină">
          <form noValidate onSubmit={add} className="max-w-2xl space-y-5">
            <Field label="Cod" htmlFor="d-code">
              <input
                id="d-code"
                maxLength={32}
                placeholder="RAA-401"
                className={inputClass}
                value={form.code}
                onChange={(e) => set({ code: e.target.value })}
              />
            </Field>
            <Field label="Denumire" htmlFor="d-name">
              <input
                id="d-name"
                maxLength={160}
                className={inputClass}
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="An" htmlFor="d-year">
                <select
                  id="d-year"
                  className={inputClass}
                  value={form.studyYear}
                  onChange={(e) =>
                    set({ studyYear: e.target.value as StudyYear })
                  }
                >
                  {STUDY_YEARS.map((y) => (
                    <option key={y} value={y}>
                      Anul {y}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Semestru" htmlFor="d-semester">
                <select
                  id="d-semester"
                  className={inputClass}
                  value={form.semester}
                  onChange={(e) =>
                    set({ semester: e.target.value as 'I' | 'II' })
                  }
                >
                  <option value="I">Semestrul I</option>
                  <option value="II">Semestrul II</option>
                </select>
              </Field>
            </div>
            <Field label="Specializare" htmlFor="d-spec">
              <select
                id="d-spec"
                className={inputClass}
                value={form.specialization}
                onChange={(e) => set({ specialization: e.target.value })}
              >
                {FACULTY_SPECIALIZATIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Titular" htmlFor="d-titular">
              <input
                id="d-titular"
                maxLength={120}
                className={inputClass}
                value={form.titularName}
                onChange={(e) => set({ titularName: e.target.value })}
              />
            </Field>
            <Field label="Emailul titularului" htmlFor="d-email">
              <input
                id="d-email"
                type="email"
                autoCapitalize="none"
                maxLength={160}
                placeholder="prenume.nume@afahc.ro"
                className={inputClass}
                value={form.titularEmail}
                onChange={(e) => set({ titularEmail: e.target.value })}
              />
            </Field>
            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              Salvează disciplina
            </Button>
          </form>
        </Disclosure>
      </div>

      {disciplines.length === 0 && <EmptyState>Catalogul este gol.</EmptyState>}
      <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-3">
        {disciplines.map((d) => (
          <li key={d.id} className="min-w-0 rounded-2xl bg-surface p-5">
            <p className="text-base font-medium">{d.name}</p>
            <p className="mt-0.5 text-sm text-slate-600">
              {d.code}, anul {d.studyYear}, semestrul {d.semester}
            </p>
            <p className="text-sm text-slate-600">{d.specialization}</p>
            <p className="break-words text-sm text-slate-600">
              {d.titularName}, {d.titularEmail}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <Button variant="secondary" disabled={busy} onClick={() => void seed()}>
          Salvează catalogul de test
        </Button>
        <p className="mt-2 text-sm text-slate-500">
          Scrie în baza de date cele 7 discipline fictive de probă.
        </p>
      </div>
    </Page>
  );
}

/* ---------- Configuration ---------- */

function Configuration() {
  const { config, setConfig } = useReexamData();
  const toast = useToast();
  const [draft, setDraft] = useState<ReexamConfig>(config);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<ReexamConfig>) =>
    setDraft((prev) => ({ ...prev, ...patch }));

  const textField = (
    key:
      | 'academicYear'
      | 'councilResolutionNumber'
      | 'smeApproverName'
      | 'smeApproverEmail'
      | 'deanApproverName'
      | 'deanApproverEmail'
      | 'serviceAccountEmail',
    label: string,
    type: 'text' | 'email' = 'text'
  ) => (
    <Field label={label} htmlFor={key}>
      <input
        id={key}
        type={type}
        autoCapitalize={type === 'email' ? 'none' : undefined}
        // Reports accept at most 160 characters for the council reference.
        maxLength={160}
        className={inputClass}
        value={draft[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </Field>
  );

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = reexamConfigSchema.safeParse(draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(
        issue?.path[0] === 'slaWarningDays'
          ? 'Avertizarea trebuie să fie între 1 și 30 de zile.'
          : issue?.path[0] === 'smeApproverName' ||
              issue?.path[0] === 'deanApproverName'
            ? 'Completați numele avizatorilor.'
            : issue?.message || 'Verificați câmpurile.'
      );
      return;
    }
    setSaving(true);
    try {
      const saved = await saveReexamConfig(parsed.data);
      setConfig(saved);
      setDraft(saved);
      toast('Configurarea a fost salvată.');
    } catch (err) {
      setError(friendlyError(err, 'Configurarea nu a putut fi salvată.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page title="Configurare" back={BACK}>
      <form noValidate onSubmit={save} className="space-y-3">
        <Section title="General">
          <div className="space-y-5">
            {textField('academicYear', 'An universitar')}
            {textField(
              'councilResolutionNumber',
              'Hotărârea Consiliului Facultății'
            )}
            <Field
              label="Avertizează după câte zile (din 30)"
              htmlFor="slaWarningDays"
            >
              <input
                id="slaWarningDays"
                type="number"
                inputMode="numeric"
                min={1}
                max={30}
                className={`${inputClass} max-w-28`}
                value={draft.slaWarningDays || ''}
                onChange={(e) =>
                  set({ slaWarningDays: Number(e.target.value) })
                }
              />
            </Field>
            {textField(
              'serviceAccountEmail',
              'Cont de serviciu Microsoft 365',
              'email'
            )}
          </div>
        </Section>

        <Section title="Ce înseamnă „Data examenului” în Anexa nr. 1">
          <fieldset>
            <legend className="sr-only">
              Ce înseamnă „Data examenului” în Anexa nr. 1
            </legend>
            <div className="space-y-2">
              {(['data_notei', 'data_dorita'] as ReexamExamDateMeaning[]).map(
                (mode) => {
                  const meta = REEXAM_EXAM_DATE_MEANING_LABELS[mode];
                  return (
                    <label
                      key={mode}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-transparent bg-raised p-4 has-checked:border-brand"
                    >
                      <input
                        type="radio"
                        name="examDateMeaning"
                        className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
                        checked={draft.examDateMeaning === mode}
                        onChange={() => set({ examDateMeaning: mode })}
                      />
                      <span>
                        <span className="block text-base font-medium">
                          {meta.short}
                        </span>
                        <span className="block text-sm text-slate-600">
                          {meta.description}
                        </span>
                      </span>
                    </label>
                  );
                }
              )}
            </div>
          </fieldset>
        </Section>

        <Section title="Avizatori">
          <div className="space-y-5">
            {textField('smeApproverName', 'Avizator SME')}
            {textField('smeApproverEmail', 'Email SME', 'email')}
            {textField('deanApproverName', 'Decan')}
            {textField('deanApproverEmail', 'Email decan', 'email')}
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-transparent bg-raised p-4">
              <input
                type="checkbox"
                className="mt-0.5 h-6 w-6 shrink-0 accent-brand"
                checked={draft.enforceStrictTitularEmail}
                onChange={(e) =>
                  set({ enforceStrictTitularEmail: e.target.checked })
                }
              />
              <span>
                <span className="block text-base font-medium">
                  Doar titularul poate aviza disciplina lui
                </span>
                <span className="block text-sm text-slate-600">
                  Lăsați debifat numai pentru testarea dintr-un singur cont.
                </span>
              </span>
            </label>
          </div>
        </Section>

        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" disabled={saving} className="w-full sm:w-auto">
          {saving ? 'Se salvează...' : 'Salvează'}
        </Button>
      </form>
    </Page>
  );
}

/* ---------- Testing and readiness ---------- */

function loadReadiness(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(READINESS_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function Testing() {
  const { reports, config } = useReexamData();
  const scenarios = checkScenarios(reports);
  const [ready, setReady] = useState(loadReadiness);

  const toggle = (id: string) => {
    const next = { ...ready, [id]: !ready[id] };
    setReady(next);
    try {
      localStorage.setItem(READINESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage may be full or blocked; the tick still shows for this visit.
    }
  };

  return (
    <Page title="Testare și pregătire" back={BACK}>
      <section>
        <h2 className="text-lg font-semibold">
          Scenarii de test: {scenarios.filter((s) => s.done).length} din 6
        </h2>
        <p className="mb-3 mt-1 text-sm text-slate-600">
          Se bifează singure, din rapoartele aflate în registru.
        </p>
        <ul className="divide-y divide-slate-200 rounded-2xl bg-surface px-5 py-1 sm:px-6">
          {scenarios.map((s) => (
            <li key={s.id} className="flex items-start gap-3 py-3">
              {s.done ? (
                <Check
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                  aria-label="Făcut"
                />
              ) : (
                <Circle
                  className="mt-0.5 h-5 w-5 shrink-0 text-slate-300"
                  aria-label="Nefăcut"
                />
              )}
              <span>
                <span className="block text-base">{s.label}</span>
                <span className="block text-sm text-slate-600">{s.detail}</span>
              </span>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="mt-4"
          onClick={() =>
            downloadTextFile(
              buildTestingReportMarkdown(reports, scenarios, config),
              `Raport-Testare-FSSA-${config.academicYear}.md`,
              'text/markdown;charset=utf-8'
            )
          }
        >
          <Download className="h-5 w-5" aria-hidden="true" />
          Raport de testare
        </Button>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">
          Pregătire: {READINESS_ITEMS.filter((i) => ready[i.id]).length} din{' '}
          {READINESS_ITEMS.length}
        </h2>
        <p className="mb-3 mt-1 text-sm text-slate-600">
          Bifele se păstrează doar pe acest dispozitiv.
        </p>
        <ul className="divide-y divide-slate-200 rounded-2xl bg-surface px-5 py-1 sm:px-6">
          {READINESS_ITEMS.map((item) => (
            <li key={item.id}>
              <label className="flex cursor-pointer items-start gap-3 py-3">
                <input
                  type="checkbox"
                  className="mt-0.5 h-6 w-6 shrink-0 accent-brand"
                  checked={Boolean(ready[item.id])}
                  onChange={() => toggle(item.id)}
                />
                <span>
                  <span className="block text-base">{item.label}</span>
                  <span className="block text-sm text-slate-500">
                    {item.phase}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}

/* ---------- About the pilot ---------- */

function Pilot() {
  const { reports, config } = useReexamData();
  const count = (
    test: (status: (typeof reports)[number]['status']) => boolean
  ) => reports.filter((r) => test(r.status)).length;
  const stats: Array<[string, string | number]> = [
    ['Rapoarte în total', reports.length],
    ['În lucru', count(isReexamOpenStatus)],
    ['Aprobate', count((s) => s === 'aprobat')],
    ['Respinse', count((s) => s === 'respins')],
    ['Respinse automat', count((s) => s === 'respins_automat')],
    ['Timp mediu până la decizie', averageResolutionLabel(reports)],
  ];

  return (
    <Page title="Despre pilot" back={BACK}>
      <dl className="divide-y divide-slate-200 rounded-2xl bg-surface px-5 py-1 sm:px-6">
        {stats.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-4 py-3"
          >
            <dt className="text-base text-slate-600">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="my-6 text-base text-slate-600">{HEADLINE_FACTS}</p>
      <a
        href={SOURCE_PDF_URL}
        download="Semnatura-electronica-FSSA-baza-discutie-echipa.pdf"
        className={buttonClass('secondary')}
      >
        <Download className="h-5 w-5" aria-hidden="true" />
        Documentul echipei (PDF)
      </a>

      <div className="mt-6 rounded-2xl bg-surface px-5 py-1 sm:px-6">
        <Disclosure title="Circuitul raportului">
          <ol className="space-y-3">
            {CIRCUIT_STEPS.map((step, i) => (
              <li key={step.title} className="text-base">
                {i + 1}. <span className="font-medium">{step.title}.</span>{' '}
                <span className="text-slate-600">{step.note}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-slate-600">
            Temei: {config.councilResolutionNumber}
          </p>
        </Disclosure>
        <Disclosure title="Ce ține loc de semnătură și ce limite are">
          <div className="space-y-3 text-base text-slate-600">
            <p>{SIGNATURE_MEANING}</p>
            <p>{SOLUTION_LIMITS}</p>
          </div>
        </Disclosure>
        <Disclosure title="De ce această variantă">
          <ul className="divide-y divide-slate-200">
            {OPTIONS_COMPARISON.map((o) => (
              <li key={o.variant} className="py-3 first:pt-0">
                <p className="text-base font-medium">
                  {o.variant}
                  {o.recommended && (
                    <span className="text-brand"> (propunerea)</span>
                  )}
                </p>
                <p className="text-sm text-slate-600">Cost: {o.cost}</p>
                <p className="text-sm text-slate-600">
                  Efort pentru student: {o.effort}
                </p>
                <p className="text-sm text-slate-600">Dovadă: {o.evidence}</p>
                <p className="text-sm text-slate-600">
                  Valabil în exterior: {o.external}
                </p>
              </li>
            ))}
          </ul>
        </Disclosure>
        <Disclosure title="Planul pe faze">
          <ul className="space-y-4">
            {ROADMAP_PHASES.map((p) => (
              <li key={p.phase}>
                <p className="text-base font-medium">
                  {p.phase}: {p.title}
                </p>
                <p className="text-sm text-slate-600">
                  Durată: {p.duration}. {p.note}
                </p>
              </li>
            ))}
          </ul>
        </Disclosure>
        <Disclosure title="Întrebări pentru prima ședință">
          <ol className="list-decimal space-y-3 pl-5 text-base text-slate-700">
            {FIRST_MEETING_QUESTIONS.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
        </Disclosure>
        <Disclosure title="Glosar">
          <dl className="space-y-4">
            {GLOSSARY_TERMS.map((g) => (
              <div key={g.term}>
                <dt className="text-base font-medium">{g.term}</dt>
                <dd className="text-sm text-slate-600">{g.def}</dd>
              </div>
            ))}
          </dl>
        </Disclosure>
      </div>
    </Page>
  );
}

/* ---------- Power Automate template ---------- */

function Template() {
  const { config } = useReexamData();
  const toast = useToast();
  const html = buildPowerAutomateHtmlTemplate(config);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(html);
      toast('Șablonul a fost copiat.');
    } catch {
      toast('Șablonul nu a putut fi copiat.');
    }
  };

  return (
    <Page title="Șablon Power Automate" back={BACK}>
      <p className="-mt-4 mb-5 text-base text-slate-600">
        Fișierul HTML din care Microsoft 365 generează PDF-ul. Folosește datele
        din Configurare.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() =>
            downloadTextFile(
              html,
              'Sablon-Anexa1-PowerAutomate-FSSA.html',
              'text/html;charset=utf-8'
            )
          }
        >
          <Download className="h-5 w-5" aria-hidden="true" />
          Descarcă
        </Button>
        <Button variant="secondary" onClick={() => void copy()}>
          <Copy className="h-5 w-5" aria-hidden="true" />
          Copiază
        </Button>
      </div>
      <ul className="my-6 list-disc space-y-2 pl-5 text-base text-slate-600">
        <li>
          Un flux Power Automate rulează cel mult 30 de zile, deci urmăriți
          aprobările întârziate.
        </li>
        <li className="break-words">
          Folosiți contul de serviciu separat ({config.serviceAccountEmail}) și
          eticheta de retenție de tip record în SharePoint.
        </li>
        <li>
          La completarea variabilelor în flux, scapați caracterele HTML speciale
          din comentarii.
        </li>
      </ul>
      <div className="rounded-2xl bg-surface px-5 py-1 sm:px-6">
        <Disclosure title="Vezi codul">
          <pre className="max-h-96 overflow-auto rounded-xl bg-slate-50 p-4 font-mono text-xs leading-relaxed">
            {html}
          </pre>
        </Disclosure>
      </div>
    </Page>
  );
}
