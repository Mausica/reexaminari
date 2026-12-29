export type UserRole = 'student' | 'secretary' | 'dean';

export type SignatureMode = 'electronica' | 'olografa';

export type CertificateTypeId = 'salubrizare' | 'generala';

export type RequestStatus =
  | 'in_asteptare'
  | 'in_lucru'
  | 'la_decan'
  | 'aprobata'
  | 'respinsa';

export type StudyYear = 'I' | 'II' | 'III' | 'IV';

export type StudyForm =
  | 'învățământ cu frecvență (cursuri de zi)'
  | 'învățământ cu frecvență redusă';

export interface StudentProfile {
  lastName: string;
  fatherInitial: string;
  firstName: string;
  studyYear: StudyYear;
  specialization: string;
  groupCode?: string;
  cnp?: string;
  homeAddress?: string;
  phone?: string;
  profileCompleted: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
  profile?: StudentProfile;
  createdAt: string;
}

export interface CertificateRequest {
  id: string;
  studentId: string;
  studentEmail: string;
  studentSnapshot: StudentProfile;
  typeId: CertificateTypeId;
  purpose: string;
  destinationInstitution: string;
  academicYear: string;
  studyForm: StudyForm;
  includeAddress: boolean;
  notes?: string;
  status: RequestStatus;
  signatureMode?: SignatureMode;
  signedScanDataUrl?: string;
  registrationNumber?: string;
  issuedAt?: string;
  verificationCode?: string;
  rejectionReason?: string;
  applyDigitalSignature: boolean;
  applyOfficialStamp: boolean;
  processedBy?: string;
  processedByName?: string;
  signedBy?: string;
  signedByName?: string;
  signedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateTemplate {
  typeId: CertificateTypeId;
  label: string;
  shortDescription: string;
  defaultDestination: string;
  defaultPurpose: string;
  requiresAddress: boolean;
  bodyParagraph1: string;
  bodyParagraph2: string;
}

export interface InstitutionSettings {
  ministryLine: string;
  academyLine: string;
  facultyLine: string;
  city: string;
  addressLine: string;
  currentAcademicYear: string;
  signatoryTitle: string;
  signatoryName: string;
  secondarySignatoryTitle: string;
  secondarySignatoryName: string;
  nextSequenceNumber: number;
  signatureImageDataUrl?: string;
  stampImageDataUrl?: string;
}

export interface VerificationResult {
  valid: boolean;
  verificationCode: string;
  registrationNumber: string;
  issuedAt: string;
  studentFullName: string;
  studyYear: StudyYear;
  specialization: string;
  academicYear: string;
  certificateLabel: string;
  purpose: string;
  destinationInstitution: string;
  facultyLine: string;
  academyLine: string;
  signatoryTitle: string;
  signatoryName: string;
}

export type ReexamStatus =
  | 'respins_automat'
  | 'la_titular'
  | 'la_sme'
  | 'la_decan'
  | 'aprobat'
  | 'respins';

export type ReexamStageDecision = 'in_asteptare' | 'aprobat' | 'respins';

export type ReexamAuditAction =
  | 'depus'
  | 'respins_automat'
  | 'aviz_titular_aprobat'
  | 'aviz_titular_respins'
  | 'aviz_sme_aprobat'
  | 'aviz_sme_respins'
  | 'rezolutie_decan_aprobat'
  | 'rezolutie_decan_respins';

export interface ReexamDiscipline {
  id: string;
  code: string;
  name: string;
  studyYear: StudyYear;
  specialization: string;
  semester: 'I' | 'II';
  titularName: string;
  titularEmail: string;
  active: boolean;
}

export interface ReexamDisciplineItem {
  disciplineId: string;
  disciplineName: string;
  titularName: string;
  titularEmail: string;
  examDate: string;
  currentGrade: number;
  titularDecision: ReexamStageDecision;
  titularComment?: string;
  titularDecidedAt?: string;
  titularDecidedByName?: string;
  titularDecidedByEmail?: string;
  titularStepId?: string;
}

export interface ReexamAuditEntry {
  stepId: string;
  stage: string;
  actorName: string;
  actorEmail: string;
  action: ReexamAuditAction;
  decisionLabel: string;
  comment?: string;
  timestamp: string;
}

export interface ReexaminationReport {
  id: string;
  studentId: string;
  studentEmail: string;
  studentFullName: string;
  studyYear: StudyYear;
  specialization: string;
  academicYear: string;
  examDateMeaning: 'data_notei' | 'data_dorita';
  targetSession: string;
  councilResolutionNumber: string;
  studentDeclarationAccepted: boolean;
  studentDeclarationText: string;
  studentNotes?: string;
  registrationNumber?: string;
  yearlyCountAtSubmission: number;
  disciplines: ReexamDisciplineItem[];
  auditTrail: ReexamAuditEntry[];
  status: ReexamStatus;
  smeDecision?: ReexamStageDecision;
  smeComment?: string;
  smeDecidedByName?: string;
  smeDecidedByEmail?: string;
  smeDecidedAt?: string;
  smeStepId?: string;
  deanDecision?: ReexamStageDecision;
  deanComment?: string;
  deanDecidedByName?: string;
  deanDecidedByEmail?: string;
  deanDecidedAt?: string;
  deanStepId?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReexamExamDateMeaning = 'data_notei' | 'data_dorita';

export interface ReexamConfig {
  academicYear: string;
  councilResolutionNumber: string;
  examDateMeaning: ReexamExamDateMeaning;
  smeApproverName: string;
  smeApproverEmail: string;
  deanApproverName: string;
  deanApproverEmail: string;
  serviceAccountEmail: string;
  enforceStrictTitularEmail: boolean;
  slaWarningDays: number;
  updatedAt?: string;
}
