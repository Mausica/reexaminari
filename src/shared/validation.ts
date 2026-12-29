import { z } from 'zod';
import type { CertificateTypeId, StudyForm, StudyYear, UserRole } from './types.ts';

// Test mode: secretariat_fssa@afahc.ro is temporarily disabled during testing
export const SECRETARIAT_EMAIL = 'vitanescumarciantel@gmail.com';
export const SECRETARIAT_EMAILS = [
  'vitanescumarciantel@gmail.com',
] as const;

export const DEAN_EMAILS = [
  'decan_fssa@afahc.ro',
  'decan.fssa@afahc.ro',
  'decan@afahc.ro',
  'laurian.gherman@afahc.ro',
  'gherman.laurian@afahc.ro',
] as const;

// Accepts institutional student emails containing ".std" (e.g. prenume.nume.std@afahc.ro or prenume.nume@std.afahc.ro)
export const STUDENT_EMAIL_REGEX =
  /^(?:[a-z0-9._-]*\.std[a-z0-9._-]*@(?:[a-z0-9-]+\.)*afahc\.ro|[a-z0-9._-]+@(?:[a-z0-9-]+\.)*std\.afahc\.ro)$/i;

export const FACULTY_SPECIALIZATIONS = [
  'Rachete și artilerie antiaeriană',
  'Radiolocație și sisteme de supraveghere',
  'Război electronic în aviație și apărare antiaeriană',
] as const;

export const STUDY_YEARS: StudyYear[] = ['I', 'II', 'III', 'IV'];

export const STUDY_FORMS: StudyForm[] = [
  'învățământ cu frecvență (cursuri de zi)',
  'învățământ cu frecvență redusă',
];

export const CERTIFICATE_TYPE_IDS: CertificateTypeId[] = [
  'salubrizare',
  'generala',
];

export function classifyInstitutionalEmail(emailRaw: string): {
  valid: boolean;
  role?: UserRole;
  normalizedEmail: string;
  error?: string;
} {
  const email = emailRaw.trim().toLowerCase();
  if (!email) {
    return {
      valid: false,
      normalizedEmail: email,
      error: 'Introduceți adresa de email instituțională.',
    };
  }

  if (DEAN_EMAILS.includes(email as (typeof DEAN_EMAILS)[number])) {
    return { valid: true, role: 'dean', normalizedEmail: email };
  }

  if (
    SECRETARIAT_EMAILS.includes(email as (typeof SECRETARIAT_EMAILS)[number])
  ) {
    return { valid: true, role: 'secretary', normalizedEmail: email };
  }

  if (STUDENT_EMAIL_REGEX.test(email)) {
    return { valid: true, role: 'student', normalizedEmail: email };
  }

  return {
    valid: false,
    normalizedEmail: email,
    error:
      'Acces permis doar cu contul de secretariat de test (vitanescumarciantel@gmail.com), contul Decanului sau un email instituțional de student cu „.std”.',
  };
}

export const studentProfileSchema = z.object({
  lastName: z.string().trim().min(2, 'Numele de familie este obligatoriu.').max(80),
  fatherInitial: z
    .string()
    .trim()
    .min(1, 'Inițiala tatălui este obligatorie.')
    .max(5),
  firstName: z.string().trim().min(2, 'Prenumele este obligatoriu.').max(80),
  studyYear: z.enum(['I', 'II', 'III', 'IV']),
  specialization: z
    .string()
    .trim()
    .min(3, 'Selectați programul de studii / specializarea.')
    .max(120),
  groupCode: z.string().trim().max(30).optional(),
  cnp: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || /^\d{13}$/.test(val),
      'CNP-ul trebuie să conțină exact 13 cifre.'
    ),
  homeAddress: z.string().trim().max(240).optional(),
  phone: z.string().trim().max(25).optional(),
});

export const createRequestSchema = z.object({
  typeId: z.enum(['salubrizare', 'generala']),
  purpose: z
    .string()
    .trim()
    .min(5, 'Precizați scopul exact al adeverinței (minimum 5 caractere).')
    .max(400),
  destinationInstitution: z
    .string()
    .trim()
    .min(3, 'Specificați instituția destinatară.')
    .max(200),
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'Format an universitar invalid (ex: 2026-2027).'),
  studyForm: z.enum([
    'învățământ cu frecvență (cursuri de zi)',
    'învățământ cu frecvență redusă',
  ]),
  includeAddress: z.boolean(),
  signatureMode: z.enum(['electronica', 'olografa']).optional(),
  notes: z.string().trim().max(400).optional(),
});

export const SIGNATURE_MODE_LABELS: Record<'electronica' | 'olografa', string> = {
  electronica: 'Semnătură electronică',
  olografa: 'Semnătură olografă',
};

export const STATUS_LABELS: Record<string, string> = {
  in_asteptare: 'În așteptare',
  in_lucru: 'În lucru',
  la_decan: 'La Decan',
  aprobata: 'Aprobată',
  respinsa: 'Respinsă',
};

export const REEXAM_MAX_PER_YEAR = 3;

export const REEXAM_COUNCIL_RESOLUTION_DEFAULT =
  'Proiect pilot — în curs de adoptare prin Hotărârea Consiliului Facultății FSSA';

export const REEXAM_DECLARATION_TEXT =
  'Declar pe propria răspundere, prin autentificarea cu contul instituțional și bifarea prezentei opțiuni, că îmi asum depunerea acestui raport în format electronic cu valoare de semnătură electronică simplă în cadrul FSSA.';

export const REEXAM_STATUS_LABELS: Record<string, string> = {
  respins_automat: 'Respins automat',
  la_titular: 'La Titular',
  la_sme: 'La SME',
  la_decan: 'La Decan',
  aprobat: 'Aprobat',
  respins: 'Respins',
};

export const createReexamReportSchema = z.object({
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'Format an universitar invalid (ex: 2026-2027).'),
  targetSession: z
    .string()
    .trim()
    .min(3, 'Selectați sesiunea de reexaminare.')
    .max(80),
  studentDeclarationAccepted: z.literal(true, {
    message:
      'Bifați declarația explicită de asumare a semnăturii electronice înainte de trimitere.',
  }),
  studentNotes: z.string().trim().max(400).optional(),
  disciplines: z
    .array(
      z.object({
        disciplineId: z.string().trim().min(1).max(64),
        disciplineName: z
          .string()
          .trim()
          .min(2, 'Introduceți denumirea disciplinei (minimum 2 caractere).')
          .max(160),
        titularName: z
          .string()
          .trim()
          .min(2, 'Introduceți numele și nomenclatura cadrului didactic titular.')
          .max(120),
        titularEmail: z.union([
          z.string().trim().email('Adresa de email a titularului este invalidă.').max(160),
          z.literal(''),
        ]),
        examDate: z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Selectați data examenului.'),
        currentGrade: z.number().int().min(5).max(9),
      })
    )
    .min(1, 'Adăugați cel puțin o disciplină.')
    .max(3, 'Într-un raport puteți introduce cel mult 3 discipline.'),
});

export const REEXAM_EXAM_DATE_MEANING_LABELS: Record<
  'data_notei' | 'data_dorita',
  { short: string; formLabel: string; description: string }
> = {
  data_notei: {
    short: 'Data obținerii notei',
    formLabel: 'Data examenului (nota actuală)',
    description:
      'Data la care studentul a susținut examenul și a obținut nota pe care dorește să o mărească.',
  },
  data_dorita: {
    short: 'Data dorită pt. reexaminare',
    formLabel: 'Data dorită pentru reexaminare',
    description:
      'Data propusă de student pentru susținerea reexaminării în cadrul sesiunii selectate.',
  },
};

export const reexamConfigSchema = z.object({
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'Format an universitar invalid (ex: 2026-2027).'),
  councilResolutionNumber: z
    .string()
    .trim()
    .min(5, 'Introduceți referința Hotărârii Consiliului Facultății.')
    .max(180),
  examDateMeaning: z.enum(['data_notei', 'data_dorita']),
  smeApproverName: z.string().trim().min(2).max(120),
  smeApproverEmail: z.string().trim().email('Email SME invalid.').max(160),
  deanApproverName: z.string().trim().min(2).max(120),
  deanApproverEmail: z.string().trim().email('Email Decan invalid.').max(160),
  serviceAccountEmail: z
    .string()
    .trim()
    .email('Email cont de serviciu invalid.')
    .max(160),
  enforceStrictTitularEmail: z.boolean(),
  slaWarningDays: z.number().int().min(1).max(30),
});
