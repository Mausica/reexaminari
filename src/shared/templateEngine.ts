import type {
  CertificateRequest,
  CertificateTemplate,
  InstitutionSettings,
  StudentProfile,
  StudyForm,
} from './types.ts';

export interface RenderedCertificateContent {
  studentFullName: string;
  paragraph1: string;
  paragraph2: string;
  registrationLine: string;
  issuedDateFormatted: string;
  verificationCode: string;
}

export function formatRomanianDate(isoDate?: string): string {
  if (!isoDate) {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = now.getFullYear();
    return `${d}.${m}.${y}`;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (match) {
    return `${match[3]}.${match[2]}.${match[1]}`;
  }
  const dateObj = new Date(isoDate);
  if (Number.isNaN(dateObj.getTime())) {
    return isoDate;
  }
  const d = String(dateObj.getDate()).padStart(2, '0');
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const y = dateObj.getFullYear();
  return `${d}.${m}.${y}`;
}

export function formatStudentFullName(profile: StudentProfile): string {
  const last = (profile.lastName || 'NUME').trim().toUpperCase();
  const initialClean = (profile.fatherInitial || 'I').trim().replace(/\.+$/, '').toUpperCase();
  const first = (profile.firstName || 'Prenume').trim();
  return `${last} ${initialClean}. ${first}`;
}

export function renderCertificateDocument(params: {
  profile: StudentProfile;
  studentEmail: string;
  typeId: CertificateRequest['typeId'];
  purpose: string;
  destinationInstitution: string;
  academicYear: string;
  studyForm: StudyForm;
  includeAddress: boolean;
  template: CertificateTemplate;
  settings: InstitutionSettings;
  registrationNumber?: string;
  issuedAt?: string;
  verificationCode?: string;
}): RenderedCertificateContent {
  const studentFullName = formatStudentFullName(params.profile);
  const addressClause = '';
  const cnpClause = params.profile.cnp?.trim()
    ? `, CNP ${params.profile.cnp.trim()}`
    : '';

  const groupCodeValue = (params.profile.groupCode || '').trim();
  const replacements: Record<string, string> = {
    '{{nume_complet}}': studentFullName,
    '{{email}}': params.studentEmail,
    '{{an_studiu}}': params.profile.studyYear,
    '{{specializare}}': params.profile.specialization,
    '{{grupa}}': groupCodeValue,
    '{{forma_invatamant}}': params.studyForm,
    '{{an_universitar}}': params.academicYear,
    '{{scop}}': params.purpose.trim(),
    '{{institutie_destinatara}}': params.destinationInstitution.trim(),
    '{{clauza_domiciliu}}': addressClause,
    '{{clauza_cnp}}': cnpClause,
    '{{facultate}}': params.settings.facultyLine,
  };

  let p1 = params.template.bodyParagraph1
    .split(', cu adresa instituțională {{email}}')
    .join('')
    .split('{{clauza_domiciliu}}')
    .join('');
  let p2 = params.template.bodyParagraph2
    .split(', cu adresa instituțională {{email}}')
    .join('')
    .split('{{clauza_domiciliu}}')
    .join('');

  if (!groupCodeValue) {
    p1 = p1.split(', grupa {{grupa}}').join('');
    p2 = p2.split(', grupa {{grupa}}').join('');
  }

  for (const [token, value] of Object.entries(replacements)) {
    p1 = p1.split(token).join(value);
    p2 = p2.split(token).join(value);
  }

  const issuedDateFormatted = formatRomanianDate(params.issuedAt);
  const registrationLine = params.registrationNumber
    ? `Nr. ${params.registrationNumber} din ${issuedDateFormatted}`
    : `Nr. _______ din ${issuedDateFormatted}`;

  return {
    studentFullName,
    paragraph1: p1,
    paragraph2: p2,
    registrationLine,
    issuedDateFormatted,
    verificationCode: params.verificationCode || 'PREVIZUALIZARE-CIORNĂ',
  };
}
