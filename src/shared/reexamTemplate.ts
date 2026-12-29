import type {
  ReexamDiscipline,
  ReexaminationReport,
} from './types.ts';

export const REEXAM_SESSIONS = [
  'Sesiunea de iarnă 2026-2027',
  'Sesiunea de vară 2026-2027',
  'Sesiunea de toamnă 2026-2027',
] as const;

export const DEFAULT_REEXAM_DISCIPLINES: ReexamDiscipline[] = [
  {
    id: 'disc-rachete-1',
    code: 'RAA-301',
    name: 'Sisteme de rachete antiaeriene',
    studyYear: 'III',
    specialization: 'Rachete și artilerie antiaeriană',
    semester: 'I',
    titularName: 'Conf. univ. dr. ing. Andrei Popescu (test)',
    titularEmail: 'andrei.popescu@afahc.ro',
    active: true,
  },
  {
    id: 'disc-rachete-2',
    code: 'RAA-302',
    name: 'Balistică și conducerea focului',
    studyYear: 'III',
    specialization: 'Rachete și artilerie antiaeriană',
    semester: 'I',
    titularName: 'Conf. univ. dr. ing. Andrei Popescu (test)',
    titularEmail: 'andrei.popescu@afahc.ro',
    active: true,
  },
  {
    id: 'disc-radar-1',
    code: 'RAD-201',
    name: 'Bazele radiolocației',
    studyYear: 'II',
    specialization: 'Radiolocație și sisteme de supraveghere',
    semester: 'I',
    titularName: 'Lect. univ. dr. ing. Elena Dumitrescu (test)',
    titularEmail: 'elena.dumitrescu@afahc.ro',
    active: true,
  },
  {
    id: 'disc-radar-2',
    code: 'RAD-204',
    name: 'Prelucrarea semnalelor radar',
    studyYear: 'II',
    specialization: 'Radiolocație și sisteme de supraveghere',
    semester: 'II',
    titularName: 'Conf. univ. dr. ing. Marius Ionescu (test)',
    titularEmail: 'marius.ionescu@afahc.ro',
    active: true,
  },
  {
    id: 'disc-re-1',
    code: 'REA-202',
    name: 'Război electronic și contramăsuri',
    studyYear: 'II',
    specialization: 'Război electronic în aviație și apărare antiaeriană',
    semester: 'I',
    titularName: 'Prof. univ. dr. ing. Radu Marinescu (test)',
    titularEmail: 'radu.marinescu@afahc.ro',
    active: true,
  },
  {
    id: 'disc-re-2',
    code: 'REA-305',
    name: 'Sisteme de comunicații și bruiaj',
    studyYear: 'III',
    specialization: 'Război electronic în aviație și apărare antiaeriană',
    semester: 'II',
    titularName: 'Lect. univ. dr. ing. Cristina Stan (test)',
    titularEmail: 'cristina.stan@afahc.ro',
    active: true,
  },
  {
    id: 'disc-comun-1',
    code: 'FSSA-101',
    name: 'Matematici speciale și analiză numerică',
    studyYear: 'I',
    specialization: 'Rachete și artilerie antiaeriană',
    semester: 'I',
    titularName: 'Lect. univ. dr. Ioan Vlad (test)',
    titularEmail: 'ioan.vlad@afahc.ro',
    active: true,
  },
];

export function countUsedReexamQuota(
  reports: ReexaminationReport[],
  studentId: string,
  academicYear: string
): number {
  return reports
    .filter(
      (r) =>
        r.studentId === studentId &&
        r.academicYear === academicYear &&
        r.status !== 'respins_automat' &&
        r.status !== 'respins'
    )
    .reduce((sum, r) => sum + r.disciplines.length, 0);
}

export function formatRomanianDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}.${month}.${year} ${hours}:${minutes}`;
}

export function generateStepId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${timePart}-${rand}`;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPowerAutomateHtmlTemplate(options?: {
  councilResolutionNumber?: string;
  examDateMeaning?: 'data_notei' | 'data_dorita';
  serviceAccountEmail?: string;
}): string {
  const dateHeader =
    options?.examDateMeaning === 'data_dorita'
      ? 'Data dorită'
      : 'Data examenului';
  const serviceEmail = options?.serviceAccountEmail || 'flux.fssa@afahc.ro';
  const resolutionRef = options?.councilResolutionNumber || '{{HotarareCF}}';

  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <title>Raport reexaminare - Anexa nr. 1</title>
  <style>
    body { font-family: "Times New Roman", Georgia, serif; font-size: 11.5pt; color: #0f172a; margin: 28px 36px; line-height: 1.5; }
    .header-left { width: 290px; text-align: center; font-weight: bold; font-size: 9.5pt; margin-bottom: 24px; }
    .header-left .romania { letter-spacing: 3px; font-size: 10pt; }
    .annex { text-align: right; font-size: 9.5pt; font-weight: bold; margin-bottom: 8px; }
    .title { text-align: center; font-size: 14pt; font-weight: bold; letter-spacing: 4px; margin: 18px 0 18px; }
    .body-text { text-align: justify; text-indent: 28px; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0 18px; font-size: 9.5pt; }
    th, td { border: 1px solid #94a3b8; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background-color: #f1f5f9; font-weight: bold; font-family: Arial, sans-serif; font-size: 8.5pt; }
    .decl { font-size: 9pt; border: 1px solid #cbd5e1; background: #f8fafc; padding: 8px 10px; margin: 12px 0; }
    .circuit-title { font-family: Arial, sans-serif; font-size: 9.5pt; font-weight: bold; color: #1e3a5f; margin-top: 22px; margin-bottom: 6px; border-bottom: 1.5px solid #1e3a5f; padding-bottom: 3px; }
    .footnote { font-size: 8pt; color: #475569; margin-top: 12px; font-family: Arial, sans-serif; }
  </style>
</head>
<body>
  <div class="annex">Anexa nr. 1 (art. 40 din Regulament)</div>
  <div class="header-left">
    <div class="romania">ROMÂNIA</div>
    <div>MINISTERUL APĂRĂRII NAȚIONALE</div>
    <div>ACADEMIA FORȚELOR AERIENE „HENRI COANDĂ”</div>
    <div>FACULTATEA DE SISTEME ȘI SECURITATE AERIANĂ</div>
    <div style="margin-top:6px;">Nr. {{NumarInregistrare}} din {{DataInregistrare}}</div>
    <div>Brașov</div>
  </div>

  <div class="title">RAPORT</div>

  <p class="body-text">
    Subsemnatul(a) <strong>{{NumeStudent}}</strong>,
    student(ă) înmatriculat(ă) în anul <strong>{{AnStudiu}}</strong>, specializarea
    <strong>„{{Specializare}}”</strong>, anul universitar <strong>{{AnUniversitar}}</strong>,
    solicit respectuos aprobarea reexaminării în vederea măririi notei în cadrul sesiunii
    <strong>{{Sesiune}}</strong>, pentru următoarele discipline:
  </p>

  <table>
    <thead>
      <tr>
        <th style="width:6%;">Nr.</th>
        <th style="width:34%;">Disciplina</th>
        <th style="width:24%;">Titular disciplină</th>
        <th style="width:14%;">${escapeHtml(dateHeader)}</th>
        <th style="width:10%;">Nota actuală</th>
        <th style="width:12%;">Aviz titular</th>
      </tr>
    </thead>
    <tbody>
      {{RanduriDiscipline}}
    </tbody>
  </table>

  <div class="decl">
    <strong>Declarație de asumare a semnăturii electronice:</strong> {{DeclaratieStudent}}
  </div>

  <p class="body-text" style="text-indent:0;">
    <strong>Rezoluție finală:</strong> {{RezolutieFinala}}
  </p>

  <div class="circuit-title">CIRCUITUL ELECTRONIC AL DOCUMENTULUI</div>
  <table>
    <thead>
      <tr>
        <th style="width:18%;">Etapă</th>
        <th style="width:25%;">Nume</th>
        <th style="width:14%;">Decizie</th>
        <th style="width:16%;">Data și ora</th>
        <th style="width:13%;">ID etapă</th>
        <th style="width:14%;">Observații</th>
      </tr>
    </thead>
    <tbody>
      {{RanduriCircuit}}
    </tbody>
  </table>

  <div class="footnote">
    Temei normativ intern: ${escapeHtml(resolutionRef)}. Document generat electronic prin contul de serviciu ${escapeHtml(serviceEmail)}, fără semnătură olografă scanată;
    dovada autenticității o constituie contul instituțional @afahc.ro (MFA), jurnalul de audit și biblioteca SharePoint cu etichetă de retenție.
  </div>
</body>
</html>`;
}

export function getDaysSinceSubmission(iso: string): number {
  const created = new Date(iso).getTime();
  if (Number.isNaN(created)) return 0;
  return Math.max(0, Math.floor((Date.now() - created) / (1000 * 60 * 60 * 24)));
}

export function isReexamOpenStatus(status: ReexaminationReport['status']): boolean {
  return status === 'la_titular' || status === 'la_sme' || status === 'la_decan';
}

export function buildNotificationDraft(
  report: ReexaminationReport,
  config: {
    smeApproverEmail: string;
    deanApproverEmail: string;
  }
): {
  to: string;
  subject: string;
  body: string;
  channelHint: string;
} {
  const ref = report.registrationNumber || `ID-${report.id.slice(0, 6).toUpperCase()}`;
  const discSummary = report.disciplines
    .map((d) => `- ${d.disciplineName} (nota actuală: ${d.currentGrade})`)
    .join('\n');

  if (report.status === 'la_titular') {
    const pendingTitulars = Array.from(
      new Set(
        report.disciplines
          .filter((d) => d.titularDecision === 'in_asteptare')
          .map((d) => d.titularEmail)
          .filter(Boolean)
      )
    );
    return {
      to: pendingTitulars.join(', '),
      subject: `[FSSA · Reexaminare] Cerere nouă de aviz titular — ${report.studentFullName}`,
      channelHint: 'Microsoft Teams Approvals / Outlook către titular(i)',
      body: `Bună ziua,\n\nStudentul(a) ${report.studentFullName} (${report.studentEmail}) a depus raportul de reexaminare (Anexa nr. 1, sesiunea ${report.targetSession}) pentru următoarele discipline:\n${discSummary}\n\nVă rugăm să accesați fluxul electronic pentru a consemna avizul (Aprob / Resping) în limita termenului operațional de 30 de zile.\n\nCu stimă,\nFlux electronic FSSA`,
    };
  }

  if (report.status === 'la_sme') {
    return {
      to: config.smeApproverEmail,
      subject: `[FSSA · Reexaminare] Aviz SME necesar — ${report.studentFullName}`,
      channelHint: 'Microsoft Teams Approvals / Outlook către SME',
      body: `Bună ziua,\n\nToți titularii au avizat favorabil raportul de reexaminare (${ref}) depus de ${report.studentFullName} (${report.studentEmail}).\nDiscipline:\n${discSummary}\n\nVă rugăm să alocați numărul de înregistrare și să verificați încadrarea în limita anuală (art. 40) înainte de transmiterea la Decan.\n\nCu stimă,\nFlux electronic FSSA`,
    };
  }

  if (report.status === 'la_decan') {
    return {
      to: config.deanApproverEmail,
      subject: `[FSSA · Reexaminare] Rezoluție Decan necesară — ${ref}`,
      channelHint: 'Microsoft Teams Approvals / Outlook către Decan',
      body: `Bună ziua,\n\nRaportul de reexaminare nr. ${ref} depus de ${report.studentFullName} are avizul titularului(ilor) și al SME.\nDiscipline:\n${discSummary}\n\nVă rugăm să aplicați rezoluția finală (Aprobă / Respinge) în fluxul electronic.\n\nCu stimă,\nFlux electronic FSSA`,
    };
  }

  if (report.status === 'respins_automat') {
    return {
      to: report.studentEmail,
      subject: `[FSSA · Reexaminare] Raport respins automat (limită art. 40 depășită)`,
      channelHint: 'Email automat către student',
      body: `Bună ziua, ${report.studentFullName},\n\nRaportul dumneavoastră de reexaminare pentru sesiunea ${report.targetSession} a fost înregistrat cu statusul „Respins automat”, deoarece depășește limita anuală de 3 reexaminări prevăzută de art. 40 din Regulament (utilizate anterior: ${report.yearlyCountAtSubmission}/3).\n\nDocumentul PDF cu justificarea poate fi descărcat din portal.\n\nCu stimă,\nFlux electronic FSSA`,
    };
  }

  const outcome = report.status === 'aprobat' ? 'APROBAT' : 'RESPINS';
  return {
    to: report.studentEmail,
    subject: `[FSSA · Reexaminare] Rezoluție finală: ${outcome} (${ref})`,
    channelHint: 'Email final către student + arhivă PDF',
    body: `Bună ziua, ${report.studentFullName},\n\nRaportul dumneavoastră de reexaminare (${ref}, sesiunea ${report.targetSession}) a parcurs circuitul electronic și are rezoluția finală: ${outcome}.\n\nDiscipline:\n${discSummary}\n\nPDF-ul final cu tabelul „Circuitul electronic al documentului” este disponibil pentru descărcare în portal.\n\nCu stimă,\nFlux electronic FSSA`,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  // Neutralize formula injection in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildReexamRegistryCsv(reports: ReexaminationReport[]): string {
  const headers = [
    'Nr. inregistrare',
    'Status',
    'Student',
    'Email student',
    'An studiu',
    'Specializare',
    'An universitar',
    'Sesiune',
    'Cota anterioara',
    'Discipline',
    'Etape jurnal',
    'Data depunerii',
    'Zile de la depunere',
  ];
  const rows = reports.map((r) => [
    r.registrationNumber || 'Neînregistrat',
    r.status,
    r.studentFullName,
    r.studentEmail,
    r.studyYear,
    r.specialization,
    r.academicYear,
    r.targetSession,
    r.yearlyCountAtSubmission,
    r.disciplines.map((d) => `${d.disciplineName} (${d.currentGrade})`).join(' | '),
    r.auditTrail.length,
    formatRomanianDateTime(r.createdAt),
    getDaysSinceSubmission(r.createdAt),
  ]);
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(';'));
  // Add UTF-8 BOM for proper Romanian diacritics in Microsoft Excel
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildTestingReportMarkdown(
  reports: ReexaminationReport[],
  scenarioChecks: Array<{ label: string; detail: string; done: boolean }>,
  config: {
    academicYear: string;
    councilResolutionNumber: string;
    examDateMeaning: string;
    enforceStrictTitularEmail: boolean;
  }
): string {
  const doneCount = scenarioChecks.filter((s) => s.done).length;
  const now = formatRomanianDateTime(new Date().toISOString());
  const lines = [
    '# Raport de testare — Pilot Anexa nr. 1 (Reexaminări FSSA)',
    '',
    `- Data generării: ${now}`,
    `- An universitar: ${config.academicYear}`,
    `- Referință Hotărâre CF: ${config.councilResolutionNumber}`,
    `- Semnificație „Data examenului”: ${config.examDateMeaning === 'data_dorita' ? 'Data dorită pentru reexaminare' : 'Data obținerii notei'}`,
    `- Restricție strictă per titular: ${config.enforceStrictTitularEmail ? 'Activă' : 'Dezactivată (mod test rapid)'}`,
    `- Total rapoarte în registru: ${reports.length}`,
    `- Progres scenarii obligatorii: ${doneCount} / ${scenarioChecks.length}`,
    '',
    '## Scenarii obligatorii (Faza 2)',
    ...scenarioChecks.map(
      (sc) => `- [${sc.done ? 'x' : ' '}] **${sc.label}** — ${sc.detail}`
    ),
    '',
    '## Rezumat rapoarte înregistrate',
    '| Nr. înreg. | Student | Status | Discipline | Etape jurnal | Data |',
    '| --- | --- | --- | --- | --- | --- |',
    ...reports.map(
      (r) =>
        `| ${r.registrationNumber || 'Neînreg.'} | ${r.studentFullName} | ${r.status} | ${r.disciplines.length} | ${r.auditTrail.length} | ${formatRomanianDateTime(r.createdAt)} |`
    ),
    '',
    '## Observații / Probleme identificate (de completat de echipă)',
    '- [ ] Verificat aspectul PDF-urilor descărcate față de Anexa nr. 1 oficială.',
    '- [ ] Verificată afișarea corectă a diacriticelor (ă â î ș ț) și a caracterelor speciale.',
    '- [ ] Verificate avizele externe (securitate/MaPN, SME, juridic, Hotărâre CF).',
  ];
  return lines.join('\n');
}

