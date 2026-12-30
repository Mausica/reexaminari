import { useState, type FormEvent } from 'react';
import {
  Button,
  cardClass,
  Field,
  inputClass,
  Notice,
  Page,
  useToast,
} from '../components/ui.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { friendlyError } from '../lib/errors.ts';
import type { StudentProfile, StudyYear } from '../shared/types.ts';
import {
  FACULTY_SPECIALIZATIONS,
  STUDY_YEARS,
  studentProfileSchema,
} from '../shared/validation.ts';

type ProfileForm = Omit<StudentProfile, 'profileCompleted'>;

/** `gate`: shown before the first report, to a student without a saved profile. */
export function ProfilePage({ gate = false }: { gate?: boolean }) {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const saved = user?.profile;

  const [form, setForm] = useState<ProfileForm>(() => ({
    // Fields that are not shown here (phone, group...) are kept as they are.
    ...saved,
    lastName: saved?.lastName || '',
    // The placeholder initial of a new account is not the student's own.
    fatherInitial: saved?.profileCompleted ? saved.fatherInitial : '',
    firstName: saved?.firstName || '',
    studyYear: saved?.studyYear || 'I',
    specialization: (FACULTY_SPECIALIZATIONS as readonly string[]).includes(
      saved?.specialization || ''
    )
      ? saved!.specialization
      : FACULTY_SPECIALIZATIONS[0],
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<ProfileForm>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    const parsed = studentProfileSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0])] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await updateProfile(parsed.data);
      if (!gate) toast('Datele au fost salvate.');
    } catch (err) {
      setSaveError(friendlyError(err, 'Datele nu au putut fi salvate.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page title={gate ? 'Întâi, datele tale' : 'Profil'}>
      <p className="-mt-4 mb-6 text-base text-slate-600">
        Aceste date apar în raport. Cont: {user?.email}
      </p>
      <form
        noValidate
        onSubmit={handleSubmit}
        className={`space-y-5 ${cardClass}`}
      >
        <Field label="Nume" htmlFor="lastName" error={errors.lastName}>
          <input
            id="lastName"
            autoComplete="family-name"
            className={inputClass}
            value={form.lastName}
            onChange={(e) => set({ lastName: e.target.value })}
          />
        </Field>
        <Field
          label="Inițiala tatălui"
          htmlFor="fatherInitial"
          error={errors.fatherInitial}
        >
          <input
            id="fatherInitial"
            maxLength={5}
            className={`${inputClass} max-w-28`}
            value={form.fatherInitial}
            onChange={(e) => set({ fatherInitial: e.target.value })}
          />
        </Field>
        <Field label="Prenume" htmlFor="firstName" error={errors.firstName}>
          <input
            id="firstName"
            autoComplete="given-name"
            className={inputClass}
            value={form.firstName}
            onChange={(e) => set({ firstName: e.target.value })}
          />
        </Field>
        <Field label="An de studiu" htmlFor="studyYear">
          <select
            id="studyYear"
            className={inputClass}
            value={form.studyYear}
            onChange={(e) => set({ studyYear: e.target.value as StudyYear })}
          >
            {STUDY_YEARS.map((year) => (
              <option key={year} value={year}>
                Anul {year}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Specializare"
          htmlFor="specialization"
          error={errors.specialization}
        >
          <select
            id="specialization"
            className={inputClass}
            value={form.specialization}
            onChange={(e) => set({ specialization: e.target.value })}
          >
            {FACULTY_SPECIALIZATIONS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        {errors.cnp && <Notice tone="error">{errors.cnp}</Notice>}
        {saveError && <Notice tone="error">{saveError}</Notice>}
        <Button type="submit" disabled={saving} className="w-full sm:w-auto">
          {saving ? 'Se salvează...' : gate ? 'Continuă' : 'Salvează'}
        </Button>
      </form>
    </Page>
  );
}
