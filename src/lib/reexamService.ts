import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  countUsedReexamQuota,
  DEFAULT_REEXAM_DISCIPLINES,
  formatRomanianDateTime,
  generateStepId,
} from '../shared/reexamTemplate.ts';
import type {
  ReexamAuditEntry,
  ReexamConfig,
  ReexamDiscipline,
  ReexamDisciplineItem,
  ReexamExamDateMeaning,
  ReexaminationReport,
  ReexamStageDecision,
  ReexamStatus,
  StudyYear,
  UserRole,
} from '../shared/types.ts';
import {
  REEXAM_COUNCIL_RESOLUTION_DEFAULT,
  REEXAM_DECLARATION_TEXT,
  REEXAM_MAX_PER_YEAR,
} from '../shared/validation.ts';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapDocToDiscipline(
  id: string,
  d: Record<string, unknown>
): ReexamDiscipline {
  return {
    id,
    code: String(d.code || ''),
    name: String(d.name || ''),
    studyYear: (d.studyYear as StudyYear) || 'I',
    specialization: String(d.specialization || ''),
    semester: d.semester === 'II' ? 'II' : 'I',
    titularName: String(d.titularName || ''),
    titularEmail: String(d.titularEmail || ''),
    active: d.active !== false,
  };
}

function mapDocToReexamReport(
  id: string,
  d: Record<string, unknown>
): ReexaminationReport {
  return {
    id,
    studentId: String(d.studentId || ''),
    studentEmail: String(d.studentEmail || ''),
    studentFullName: String(d.studentFullName || ''),
    studyYear: (d.studyYear as StudyYear) || 'I',
    specialization: String(d.specialization || ''),
    academicYear: String(d.academicYear || '2026-2027'),
    examDateMeaning:
      d.examDateMeaning === 'data_dorita' ? 'data_dorita' : 'data_notei',
    targetSession: String(d.targetSession || ''),
    councilResolutionNumber: String(
      d.councilResolutionNumber || REEXAM_COUNCIL_RESOLUTION_DEFAULT
    ),
    studentDeclarationAccepted: Boolean(d.studentDeclarationAccepted),
    studentDeclarationText: String(
      d.studentDeclarationText || REEXAM_DECLARATION_TEXT
    ),
    studentNotes: d.studentNotes ? String(d.studentNotes) : undefined,
    registrationNumber: d.registrationNumber
      ? String(d.registrationNumber)
      : undefined,
    yearlyCountAtSubmission: Number(d.yearlyCountAtSubmission || 0),
    disciplines: Array.isArray(d.disciplines)
      ? (d.disciplines as ReexamDisciplineItem[])
      : [],
    auditTrail: Array.isArray(d.auditTrail)
      ? (d.auditTrail as ReexamAuditEntry[])
      : [],
    status: (d.status as ReexamStatus) || 'la_titular',
    smeDecision: d.smeDecision as ReexamStageDecision | undefined,
    smeComment: d.smeComment ? String(d.smeComment) : undefined,
    smeDecidedByName: d.smeDecidedByName
      ? String(d.smeDecidedByName)
      : undefined,
    smeDecidedByEmail: d.smeDecidedByEmail
      ? String(d.smeDecidedByEmail)
      : undefined,
    smeDecidedAt: d.smeDecidedAt ? String(d.smeDecidedAt) : undefined,
    smeStepId: d.smeStepId ? String(d.smeStepId) : undefined,
    deanDecision: d.deanDecision as ReexamStageDecision | undefined,
    deanComment: d.deanComment ? String(d.deanComment) : undefined,
    deanDecidedByName: d.deanDecidedByName
      ? String(d.deanDecidedByName)
      : undefined,
    deanDecidedByEmail: d.deanDecidedByEmail
      ? String(d.deanDecidedByEmail)
      : undefined,
    deanDecidedAt: d.deanDecidedAt ? String(d.deanDecidedAt) : undefined,
    deanStepId: d.deanStepId ? String(d.deanStepId) : undefined,
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  };
}

export const DEFAULT_REEXAM_CONFIG: ReexamConfig = {
  academicYear: '2026-2027',
  councilResolutionNumber: REEXAM_COUNCIL_RESOLUTION_DEFAULT,
  examDateMeaning: 'data_notei',
  smeApproverName: 'Secția Management Educațional (FSSA)',
  smeApproverEmail: 'sme.fssa@afahc.ro',
  deanApproverName: 'Decan FSSA',
  deanApproverEmail: 'decan.fssa@afahc.ro',
  serviceAccountEmail: 'flux.fssa@afahc.ro',
  enforceStrictTitularEmail: false,
  slaWarningDays: 20,
};

export async function fetchReexamConfig(): Promise<ReexamConfig> {
  try {
    const snap = await getDoc(doc(db, 'reexam_config', 'default'));
    if (!snap.exists()) {
      return DEFAULT_REEXAM_CONFIG;
    }
    const d = snap.data() as Record<string, unknown>;
    return {
      academicYear: String(d.academicYear || DEFAULT_REEXAM_CONFIG.academicYear),
      councilResolutionNumber: String(
        d.councilResolutionNumber || DEFAULT_REEXAM_CONFIG.councilResolutionNumber
      ),
      examDateMeaning:
        d.examDateMeaning === 'data_dorita' ? 'data_dorita' : 'data_notei',
      smeApproverName: String(
        d.smeApproverName || DEFAULT_REEXAM_CONFIG.smeApproverName
      ),
      smeApproverEmail: String(
        d.smeApproverEmail || DEFAULT_REEXAM_CONFIG.smeApproverEmail
      ),
      deanApproverName: String(
        d.deanApproverName || DEFAULT_REEXAM_CONFIG.deanApproverName
      ),
      deanApproverEmail: String(
        d.deanApproverEmail || DEFAULT_REEXAM_CONFIG.deanApproverEmail
      ),
      serviceAccountEmail: String(
        d.serviceAccountEmail || DEFAULT_REEXAM_CONFIG.serviceAccountEmail
      ),
      enforceStrictTitularEmail: Boolean(d.enforceStrictTitularEmail),
      slaWarningDays: Number(d.slaWarningDays || 20),
      updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'reexam_config/default');
  }
}

export async function saveReexamConfig(
  config: Omit<ReexamConfig, 'updatedAt'>
): Promise<ReexamConfig> {
  try {
    await setDoc(doc(db, 'reexam_config', 'default'), {
      academicYear: config.academicYear.trim(),
      councilResolutionNumber: config.councilResolutionNumber.trim(),
      examDateMeaning: config.examDateMeaning,
      smeApproverName: config.smeApproverName.trim(),
      smeApproverEmail: config.smeApproverEmail.trim().toLowerCase(),
      deanApproverName: config.deanApproverName.trim(),
      deanApproverEmail: config.deanApproverEmail.trim().toLowerCase(),
      serviceAccountEmail: config.serviceAccountEmail.trim().toLowerCase(),
      enforceStrictTitularEmail: config.enforceStrictTitularEmail,
      slaWarningDays: Math.max(1, Math.min(30, Math.round(config.slaWarningDays))),
      updatedAt: serverTimestamp(),
    });
    return {
      ...config,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'reexam_config/default');
  }
}

export async function fetchReexamDisciplines(): Promise<ReexamDiscipline[]> {
  try {
    const snap = await getDocs(collection(db, 'reexam_disciplines'));
    if (snap.empty) {
      return DEFAULT_REEXAM_DISCIPLINES;
    }
    return snap.docs
      .map((item) => mapDocToDiscipline(item.id, item.data()))
      .filter((item) => item.active)
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reexam_disciplines');
  }
}

export async function seedDefaultReexamDisciplines(): Promise<
  ReexamDiscipline[]
> {
  try {
    const batch = writeBatch(db);
    for (const disc of DEFAULT_REEXAM_DISCIPLINES) {
      batch.set(doc(db, 'reexam_disciplines', disc.id), {
        code: disc.code,
        name: disc.name,
        studyYear: disc.studyYear,
        specialization: disc.specialization,
        semester: disc.semester,
        titularName: disc.titularName,
        titularEmail: disc.titularEmail,
        active: disc.active,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return DEFAULT_REEXAM_DISCIPLINES;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'reexam_disciplines');
  }
}

export async function saveReexamDiscipline(
  disc: Omit<ReexamDiscipline, 'id'> & { id?: string }
): Promise<ReexamDiscipline> {
  const cleanId =
    disc.id?.replace(/[^a-zA-Z0-9_-]/g, '') ||
    `disc-${disc.code.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36).slice(-3)}`;
  try {
    await setDoc(doc(db, 'reexam_disciplines', cleanId), {
      code: disc.code.trim().toUpperCase(),
      name: disc.name.trim(),
      studyYear: disc.studyYear,
      specialization: disc.specialization.trim(),
      semester: disc.semester,
      titularName: disc.titularName.trim(),
      titularEmail: disc.titularEmail.trim().toLowerCase(),
      active: disc.active,
      updatedAt: serverTimestamp(),
    });
    return { ...disc, id: cleanId };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `reexam_disciplines/${cleanId}`
    );
  }
}

export async function fetchReexamReports(
  role: UserRole,
  uid: string
): Promise<ReexaminationReport[]> {
  try {
    // Staff get every report. With a limit, the oldest ones, which have waited
    // the longest, would silently be missing from the list.
    const q =
      role === 'secretary' || role === 'dean'
        ? query(
            collection(db, 'reexam_reports'),
            orderBy('createdAt', 'desc')
          )
        : query(
            collection(db, 'reexam_reports'),
            where('studentId', '==', uid),
            limit(50)
          );
    const snap = await getDocs(q);
    return snap.docs
      .map((item) => mapDocToReexamReport(item.id, item.data()))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reexam_reports');
  }
}

export async function createReexamReportDoc(params: {
  studentId: string;
  studentEmail: string;
  studentFullName: string;
  studyYear: StudyYear;
  specialization: string;
  academicYear: string;
  targetSession: string;
  studentNotes?: string;
  disciplines: Array<{
    disciplineId: string;
    disciplineName: string;
    titularName: string;
    titularEmail: string;
    examDate: string;
    currentGrade: number;
  }>;
  existingReports: ReexaminationReport[];
  councilResolutionNumber?: string;
  examDateMeaning?: ReexamExamDateMeaning;
}): Promise<ReexaminationReport> {
  const usedBefore = countUsedReexamQuota(
    params.existingReports,
    params.studentId,
    params.academicYear
  );
  const exceedsQuota =
    usedBefore + params.disciplines.length > REEXAM_MAX_PER_YEAR;
  const nowIso = new Date().toISOString();

  const disciplineItems: ReexamDisciplineItem[] = params.disciplines.map(
    (d) => ({
      disciplineId: d.disciplineId,
      disciplineName: d.disciplineName,
      titularName: d.titularName,
      titularEmail: d.titularEmail,
      examDate: d.examDate,
      currentGrade: d.currentGrade,
      titularDecision: exceedsQuota ? 'respins' : 'in_asteptare',
    })
  );

  const auditTrail: ReexamAuditEntry[] = [
    {
      stepId: generateStepId('DEP'),
      stage: 'Depunere student',
      actorName: params.studentFullName,
      actorEmail: params.studentEmail,
      action: 'depus',
      decisionLabel: 'Depus electronic (MFA + declarație)',
      timestamp: nowIso,
      ...(params.studentNotes?.trim()
        ? { comment: params.studentNotes.trim() }
        : {}),
    },
  ];

  if (exceedsQuota) {
    auditTrail.push({
      stepId: generateStepId('AUT'),
      stage: 'Verificare automată (art. 40)',
      actorName: 'Flux automat FSSA',
      actorEmail: 'flux.fssa@afahc.ro',
      action: 'respins_automat',
      decisionLabel: 'Respins automat',
      comment: `Limita anuală de ${REEXAM_MAX_PER_YEAR} reexaminări a fost depășită (utilizate anterior: ${usedBefore}, solicitate acum: ${params.disciplines.length}).`,
      timestamp: nowIso,
    });
  }

  const payload: Record<string, unknown> = {
    studentId: params.studentId,
    studentEmail: params.studentEmail.toLowerCase(),
    studentFullName: params.studentFullName,
    studyYear: params.studyYear,
    specialization: params.specialization,
    academicYear: params.academicYear,
    examDateMeaning: params.examDateMeaning || 'data_notei',
    targetSession: params.targetSession,
    councilResolutionNumber:
      params.councilResolutionNumber || REEXAM_COUNCIL_RESOLUTION_DEFAULT,
    studentDeclarationAccepted: true,
    studentDeclarationText: REEXAM_DECLARATION_TEXT,
    yearlyCountAtSubmission: usedBefore,
    disciplines: disciplineItems,
    auditTrail,
    status: exceedsQuota ? 'respins_automat' : 'la_titular',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.studentNotes?.trim()) {
    payload.studentNotes = params.studentNotes.trim();
  }

  try {
    const ref = await addDoc(collection(db, 'reexam_reports'), payload);
    const snap = await getDoc(ref);
    return mapDocToReexamReport(snap.id, snap.data()!);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reexam_reports');
  }
}

export async function decideTitularReexamDoc(params: {
  report: ReexaminationReport;
  disciplineIndex: number;
  decision: 'aprobat' | 'respins';
  comment?: string;
  actorName: string;
  actorEmail: string;
}): Promise<ReexaminationReport> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentificare necesară.');

  const nowIso = new Date().toISOString();
  const stepId = generateStepId('TIT');
  const cleanComment = params.comment?.trim();

  const updatedDisciplines = params.report.disciplines.map((item, idx) => {
    if (idx !== params.disciplineIndex) return item;
    const nextItem: ReexamDisciplineItem = {
      ...item,
      titularDecision: params.decision,
      titularDecidedAt: nowIso,
      titularDecidedByName: params.actorName,
      titularDecidedByEmail: params.actorEmail,
      titularStepId: stepId,
    };
    if (cleanComment) {
      nextItem.titularComment = cleanComment;
    }
    return nextItem;
  });

  const targetDiscipline = updatedDisciplines[params.disciplineIndex];
  const anyRejected = updatedDisciplines.some(
    (d) => d.titularDecision === 'respins'
  );
  const allApproved = updatedDisciplines.every(
    (d) => d.titularDecision === 'aprobat'
  );

  const nextStatus: ReexamStatus = anyRejected
    ? 'respins'
    : allApproved
      ? 'la_sme'
      : 'la_titular';

  const newEntry: ReexamAuditEntry = {
    stepId,
    stage: `Aviz titular · ${targetDiscipline.disciplineName}`,
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    action:
      params.decision === 'aprobat'
        ? 'aviz_titular_aprobat'
        : 'aviz_titular_respins',
    decisionLabel:
      params.decision === 'aprobat' ? 'Avizat favorabil' : 'Respins',
    timestamp: nowIso,
    ...(cleanComment ? { comment: cleanComment } : {}),
  };

  const nextAudit = [...params.report.auditTrail, newEntry].slice(-16);

  try {
    await updateDoc(doc(db, 'reexam_reports', params.report.id), {
      disciplines: updatedDisciplines,
      auditTrail: nextAudit,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    return {
      ...params.report,
      disciplines: updatedDisciplines,
      auditTrail: nextAudit,
      status: nextStatus,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `reexam_reports/${params.report.id}`
    );
  }
}

export async function decideSmeReexamDoc(params: {
  report: ReexaminationReport;
  decision: 'aprobat' | 'respins';
  registrationNumber: string;
  comment?: string;
  actorName: string;
  actorEmail: string;
}): Promise<ReexaminationReport> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentificare necesară.');

  const nowIso = new Date().toISOString();
  const stepId = generateStepId('SME');
  const cleanComment = params.comment?.trim();
  const cleanReg =
    params.registrationNumber.trim() ||
    params.report.registrationNumber ||
    `R-${String(Math.floor(100 + Math.random() * 899))}/FSSA`;

  const nextStatus: ReexamStatus =
    params.decision === 'aprobat' ? 'la_decan' : 'respins';

  const newEntry: ReexamAuditEntry = {
    stepId,
    stage: 'Aviz SME (Management Educațional)',
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    action: params.decision === 'aprobat' ? 'aviz_sme_aprobat' : 'aviz_sme_respins',
    decisionLabel:
      params.decision === 'aprobat'
        ? `Avizat (Nr. ${cleanReg})`
        : 'Respins de SME',
    timestamp: nowIso,
    ...(cleanComment ? { comment: cleanComment } : {}),
  };

  const nextAudit = [...params.report.auditTrail, newEntry].slice(-16);

  const payload: Record<string, unknown> = {
    status: nextStatus,
    registrationNumber: cleanReg,
    smeDecision: params.decision,
    smeDecidedByName: params.actorName,
    smeDecidedByEmail: params.actorEmail,
    smeDecidedAt: nowIso,
    smeStepId: stepId,
    auditTrail: nextAudit,
    updatedAt: serverTimestamp(),
  };
  if (cleanComment) {
    payload.smeComment = cleanComment;
  }

  try {
    await updateDoc(doc(db, 'reexam_reports', params.report.id), payload);
    return {
      ...params.report,
      status: nextStatus,
      registrationNumber: cleanReg,
      smeDecision: params.decision,
      smeComment: cleanComment,
      smeDecidedByName: params.actorName,
      smeDecidedByEmail: params.actorEmail,
      smeDecidedAt: nowIso,
      smeStepId: stepId,
      auditTrail: nextAudit,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `reexam_reports/${params.report.id}`
    );
  }
}

export async function decideDeanReexamDoc(params: {
  report: ReexaminationReport;
  decision: 'aprobat' | 'respins';
  comment?: string;
  actorName: string;
  actorEmail: string;
}): Promise<ReexaminationReport> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentificare necesară.');

  const nowIso = new Date().toISOString();
  const stepId = generateStepId('DEC');
  const cleanComment = params.comment?.trim();
  const nextStatus: ReexamStatus =
    params.decision === 'aprobat' ? 'aprobat' : 'respins';

  const newEntry: ReexamAuditEntry = {
    stepId,
    stage: 'Rezoluție Decan',
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    action:
      params.decision === 'aprobat'
        ? 'rezolutie_decan_aprobat'
        : 'rezolutie_decan_respins',
    decisionLabel: params.decision === 'aprobat' ? 'Aprobat' : 'Respins',
    timestamp: nowIso,
    ...(cleanComment ? { comment: cleanComment } : {}),
  };

  const nextAudit = [...params.report.auditTrail, newEntry].slice(-16);

  const payload: Record<string, unknown> = {
    status: nextStatus,
    deanDecision: params.decision,
    deanDecidedByName: params.actorName,
    deanDecidedByEmail: params.actorEmail,
    deanDecidedAt: nowIso,
    deanStepId: stepId,
    auditTrail: nextAudit,
    updatedAt: serverTimestamp(),
  };
  if (cleanComment) {
    payload.deanComment = cleanComment;
  }

  try {
    await updateDoc(doc(db, 'reexam_reports', params.report.id), payload);
    return {
      ...params.report,
      status: nextStatus,
      deanDecision: params.decision,
      deanComment: cleanComment,
      deanDecidedByName: params.actorName,
      deanDecidedByEmail: params.actorEmail,
      deanDecidedAt: nowIso,
      deanStepId: stepId,
      auditTrail: nextAudit,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `reexam_reports/${params.report.id}`
    );
  }
}

export function formatReexamAuditDate(iso: string): string {
  return formatRomanianDateTime(iso);
}
