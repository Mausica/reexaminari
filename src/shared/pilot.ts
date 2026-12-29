import type { ReexaminationReport } from './types.ts';

/* Reference content of the pilot, taken from the team's discussion document. */

export const SOURCE_PDF_URL =
  '/assets/aistudio/Semnatura-electronica-FSSA-baza-discutie-echipa_e5e87337.pdf';

export const READINESS_STORAGE_KEY = 'fssa_reexam_readiness_v1';

export const READINESS_ITEMS = [
  { id: 'f0_env', phase: 'Faza 0', label: 'Mediu Power Platform „FSSA-Test” și site SharePoint de test' },
  { id: 'f0_dlp', phase: 'Faza 0', label: 'Politici DLP (Forms, SharePoint, OneDrive, Approvals, Outlook în „Business”)' },
  { id: 'f0_svc', phase: 'Faza 0', label: 'Cont de serviciu licențiat (ex. flux.fssa@afahc.ro) cu MFA' },
  { id: 'f0_mfa', phase: 'Faza 0', label: 'MFA obligatoriu activat pentru studenți (Conditional Access)' },
  { id: 'f0_audit', phase: 'Faza 0', label: 'Jurnal de audit verificat în Microsoft Purview + etichetă retenție record' },
  { id: 'f0_accounts', phase: 'Faza 0', label: 'Conturi de test separate pentru studenți fictivi, titulari, SME și Decan' },
  { id: 'f0b_sec', phase: 'Faza 0b', label: 'Aviz responsabil de securitate (prelucrare date conform regulilor MaPN)' },
  { id: 'f0b_sme', phase: 'Faza 0b', label: 'Clarificare SME: cine avizează, registru și semnificația „data examenului”' },
  { id: 'f3_cf', phase: 'Faza 3', label: 'Aviz juridic și adoptarea Hotărârii Consiliului Facultății FSSA' },
] as const;

export const CIRCUIT_STEPS = [
  { title: 'Student', note: 'Depune raportul și bifează declarația.' },
  { title: 'Verificare automată', note: 'Cel mult 3 reexaminări pe an.' },
  { title: 'Titular', note: 'Aviz separat pentru fiecare disciplină.' },
  { title: 'SME', note: 'Aviz și număr de înregistrare.' },
  { title: 'Decan', note: 'Aprobă sau respinge.' },
  { title: 'PDF final', note: 'Include tabelul „Circuitul electronic al documentului”.' },
] as const;

export const SIGNATURE_MEANING =
  'Identitatea din contul @afahc.ro cu MFA, bifa explicită de asumare înainte de trimitere, aprobările nominale legate de cont, ID unic pe fiecare etapă și Hotărârea Consiliului Facultății.';

export const SOLUTION_LIMITS =
  'Nu înlocuiește semnătura calificată pentru acte externe (transfer, retragere, rapoarte către Rector). PDF-ul nu are sigiliu criptografic; integritatea se bazează pe permisiuni, retenție record și jurnalul Purview. Fluxul Power Automate are limita de 30 de zile.';

export const HEADLINE_FACTS =
  'Fără cost suplimentar (licențele Microsoft 365 existente), fără instalări, trei avize în ordinea art. 40 din Regulament.';

export const OPTIONS_COMPARISON = [
  { variant: 'Cont instituțional + flux M365', cost: '0 (licențe existente)', effort: 'Un formular, de pe telefon', evidence: 'Bună: cont + MFA, jurnal, PDF arhivat', external: 'Intern FSSA', recommended: true },
  { variant: 'Hârtie (situația actuală)', cost: '0', effort: 'Drumuri la 3 birouri', evidence: 'Semnătură olografă, dar foaia se poate pierde', external: 'Da', recommended: false },
  { variant: 'Semnătură scanată lipită în PDF', cost: '0', effort: 'Mic', evidence: 'Aproape nulă: imaginea se copiază ușor', external: 'Nu', recommended: false },
  { variant: 'Certificat calificat per student', cost: 'Abonament anual / student', effort: 'Identificare video, aplicație dedicată', evidence: 'Foarte puternică', external: 'Da', recommended: false },
  { variant: 'SharePoint eSignature', cost: 'Plată per cerere + Azure', effort: 'Mic', evidence: 'Bună', external: 'Parțial', recommended: false },
] as const;

export const ROADMAP_PHASES = [
  { phase: 'Faza 0', title: 'Pregătirea tenantului', duration: '1 săptămână', note: 'Mediu FSSA-Test, DLP, cont serviciu, MFA, Purview, retenție.' },
  { phase: 'Faza 0b', title: 'Avize externe', duration: 'în paralel', note: 'Responsabil securitate MaPN, clarificare SME, aviz juridic.' },
  { phase: 'Faza 1', title: 'Construcție în mediu test', duration: '2–3 săptămâni', note: 'Liste SharePoint, formular, flux Power Automate, șablon PDF.' },
  { phase: 'Faza 2', title: 'Testare (6 scenarii)', duration: '1 săptămână', note: 'Toate scenariile obligatorii verificate față de Anexa nr. 1.' },
  { phase: 'Faza 3', title: 'Cadrul formal', duration: 'în paralel', note: 'Aviz juridic și adoptarea Hotărârii Consiliului Facultății.' },
  { phase: 'Faza 4', title: 'Pilot pe o grupă', duration: '1 sesiune', note: 'Mutare pe contul de serviciu; hârtia rămâne paralel disponibilă.' },
  { phase: 'Faza 5', title: 'Evaluare și extindere', duration: 'după pilot', note: 'Raport prezentat Consiliului Facultății și extindere.' },
] as const;

export const FIRST_MEETING_QUESTIONS = [
  'Cine din echipă își asumă fiecare rol (formular, flux, permisiuni, șablon/testare, documentare)?',
  'Ce conturi de test și ce drepturi primește fiecare membru al echipei?',
  'În Anexa nr. 1, „în data de [Data examenului]” înseamnă data obținerii notei sau data dorită?',
  'Ce grupă propunem pentru pilot și în ce sesiune?',
  'Ce al doilea raport ar merita digitalizat după pilot?',
  'Cum măsurăm succesul pilotului (timp mediu de soluționare, rapoarte pierdute, feedback)?',
] as const;

export const GLOSSARY_TERMS = [
  { term: 'Semnătură electronică simplă', def: 'Date electronice prin care cineva își asumă un document; aici, trimiterea din contul instituțional + declarație explicită.' },
  { term: 'Semnătură calificată', def: 'Semnătură cu certificat de la un prestator calificat eIDAS; echivalentă cu semnătura olografă oriunde în UE.' },
  { term: 'eIDAS (art. 25 alin. 1)', def: 'Regulamentul (UE) nr. 910/2014: o semnătură electronică nu poate fi refuzată doar pentru că este electronică.' },
  { term: 'MFA', def: 'Autentificare multifactor: parolă plus un al doilea factor (telefon, aplicație).' },
  { term: 'DLP', def: 'Politici de prevenire a pierderii datelor în Power Platform care stabilesc ce conectori pot lucra împreună.' },
  { term: 'Etichetă de retenție (record)', def: 'Setare Purview care împiedică modificarea sau ștergerea unui document pentru o perioadă stabilită.' },
] as const;

/* ---------- The 6 mandatory test scenarios ---------- */

export interface ScenarioCheck {
  id: string;
  label: string;
  detail: string;
  done: boolean;
}

const hasSpecialCharacters = (text?: string) =>
  Boolean(text) && /[ăâîșțĂÂÎȘȚ„”"';&<>()]/.test(text!);

const titularKeys = (r: ReexaminationReport) =>
  r.disciplines.map((d) =>
    (d.titularEmail || d.titularName).trim().toLowerCase()
  );

export function checkScenarios(reports: ReexaminationReport[]): ScenarioCheck[] {
  return [
    {
      id: 's1',
      label: '1. O disciplină aprobată',
      detail: 'Un raport cu o singură disciplină parcurge Titular → SME → Decan.',
      done: reports.some(
        (r) => r.disciplines.length === 1 && r.status === 'aprobat'
      ),
    },
    {
      id: 's2',
      label: '2. Trei discipline cu titulari diferiți',
      detail: 'Un raport cu 3 discipline și 3 titulari distincți.',
      done: reports.some((r) => new Set(titularKeys(r)).size >= 3),
    },
    {
      id: 's3',
      label: '3. Același titular pentru două discipline',
      detail: 'Ex.: RAA-301 și RAA-302 (Conf. univ. dr. ing. Andrei Popescu).',
      done: reports.some((r) => {
        const keys = titularKeys(r);
        return new Set(keys).size < keys.length;
      }),
    },
    {
      id: 's4',
      label: '4. Respingere la titular',
      detail: 'Cel puțin o disciplină respinsă închide raportul ca Respins.',
      done: reports.some(
        (r) =>
          // An automatic rejection also marks the disciplines as rejected.
          r.status !== 'respins_automat' &&
          r.disciplines.some((d) => d.titularDecision === 'respins')
      ),
    },
    {
      id: 's5',
      label: '5. Al 4-lea raport/disciplină în același an',
      detail: 'Depășirea limitei anuale de 3 generează Respins automat.',
      done: reports.some((r) => r.status === 'respins_automat'),
    },
    {
      id: 's6',
      label: '6. Comentariu cu diacritice / caractere speciale',
      detail: 'Testați comentarii cu ă â î ș ț, ghilimele sau paranteze în PDF.',
      done: reports.some(
        (r) =>
          hasSpecialCharacters(r.studentNotes) ||
          r.auditTrail.some(
            (e) =>
              // The automatic comment always contains such characters.
              e.action !== 'respins_automat' && hasSpecialCharacters(e.comment)
          )
      ),
    },
  ];
}

export function averageResolutionLabel(reports: ReexaminationReport[]): string {
  const closed = reports.filter(
    (r) => r.status === 'aprobat' || r.status === 'respins'
  );
  if (closed.length === 0) return '—';
  const totalHours = closed.reduce((sum, r) => {
    const ms =
      new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime();
    return sum + Math.max(0, ms) / 3_600_000;
  }, 0);
  const hours = totalHours / closed.length;
  const decimal = (n: number) => n.toFixed(1).replace('.', ',');
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${decimal(hours)} ore`;
  return `${decimal(hours / 24)} zile`;
}
