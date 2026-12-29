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
import { formatStudentFullName } from '../shared/templateEngine.ts';
import type {
  AuthUser,
  CertificateRequest,
  CertificateTemplate,
  CertificateTypeId,
  InstitutionSettings,
  SignatureMode,
  StudentProfile,
  StudyForm,
  StudyYear,
  UserRole,
  VerificationResult,
} from '../shared/types.ts';
import {
  CERTIFICATE_TYPE_IDS,
  classifyInstitutionalEmail,
  FACULTY_SPECIALIZATIONS,
} from '../shared/validation.ts';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase.ts';

export function buildDefaultTemplates(): Record<
  CertificateTypeId,
  CertificateTemplate
> {
  return {
    salubrizare: {
      typeId: 'salubrizare',
      label: 'Scutire taxă de salubrizare',
      shortDescription:
        'Pentru primării sau servicii de salubrizare, în vederea scutirii taxei.',
      defaultDestination: 'Serviciul Public de Salubrizare / Primăria de domiciliu',
      defaultPurpose:
        'scutirea sau reducerea taxei speciale de salubrizare pe perioada studiilor universitare',
      requiresAddress: false,
      bodyParagraph1:
        'Se adeverește prin prezenta că studentul(a) {{nume_complet}}{{clauza_cnp}} este înmatriculat(ă) în cadrul {{facultate}}, anul {{an_studiu}}, specializarea „{{specializare}}”, cursuri de zi, în anul universitar {{an_universitar}}.',
      bodyParagraph2:
        'Eliberăm prezenta adeverință spre a-i servi la {{institutie_destinatara}}, pentru {{scop}}.',
    },
    generala: {
      typeId: 'generala',
      label: 'Calitatea de student',
      shortDescription:
        'Confirmă statutul de student înmatriculat pentru diverse instituții.',
      defaultDestination: 'Instituțiile și autoritățile interesate',
      defaultPurpose:
        'atestarea calității de student înmatriculat la cursuri de zi',
      requiresAddress: false,
      bodyParagraph1:
        'Se adeverește prin prezenta că studentul(a) {{nume_complet}}{{clauza_cnp}} este înmatriculat(ă) în cadrul {{facultate}}, anul {{an_studiu}}, specializarea „{{specializare}}”, cursuri de zi, în anul universitar {{an_universitar}}.',
      bodyParagraph2:
        'Eliberăm prezenta adeverință la cererea titularului, spre a-i servi la {{institutie_destinatara}}, pentru {{scop}}.',
    },
  };
}

export function buildDefaultSettings(): InstitutionSettings {
  return {
    ministryLine: 'MINISTERUL APĂRĂRII NAȚIONALE',
    academyLine: 'ACADEMIA FORȚELOR AERIENE „HENRI COANDĂ”',
    facultyLine: 'FACULTATEA DE SISTEME ȘI SECURITATE AERIANĂ',
    city: 'Brașov',
    addressLine: 'Str. Mihai Viteazul nr. 160, 500187 Brașov',
    currentAcademicYear: '2026-2027',
    signatoryTitle: 'DECAN',
    signatoryName: 'Gherman Laurian',
    secondarySignatoryTitle: 'SECRETAR ȘEF',
    secondarySignatoryName: 'Camelia Iacob',
    nextSequenceNumber: 421,
  };
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function classifyGoogleEmailRole(email: string): {
  allowed: boolean;
  role?: UserRole;
  error?: string;
} {
  const check = classifyInstitutionalEmail(email);
  return {
    allowed: check.valid,
    role: check.role,
    error: check.error,
  };
}

function parseNameFromDisplayName(displayName: string, email: string) {
  const clean = displayName.trim();
  if (clean && clean.includes(' ')) {
    const parts = clean.split(/\s+/);
    const firstName = parts[0] || 'Student';
    const lastName = parts.slice(1).join(' ') || 'AFAHC';
    return { firstName, lastName };
  }
  const prefix = email.split('@')[0] || 'student.afahc';
  const parts = prefix.split('.').filter((p) => p.toLowerCase() !== 'std');
  const firstName =
    (parts[0] || 'Student').charAt(0).toUpperCase() +
    (parts[0] || 'Student').slice(1);
  const lastName =
    (parts[1] || 'AFAHC').charAt(0).toUpperCase() +
    (parts[1] || 'AFAHC').slice(1);
  return { firstName, lastName };
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string;
  displayName: string | null;
}): Promise<AuthUser> {
  const roleInfo = classifyGoogleEmailRole(firebaseUser.email);
  if (!roleInfo.allowed || !roleInfo.role) {
    throw new Error(
      roleInfo.error ||
        `Contul ${firebaseUser.email} nu este autorizat pentru portalul AFAHC.`
    );
  }

  const userRef = doc(db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      // Always align role from verified email rule
      const enforcedRole = roleInfo.role;
      return {
        id: snap.id,
        email: data.email,
        role: enforcedRole,
        displayName: data.displayName,
        profile: {
          lastName: data.lastName || '',
          fatherInitial: data.fatherInitial || 'I',
          firstName: data.firstName || '',
          studyYear: (data.studyYear as StudyYear) || 'I',
          specialization:
            data.specialization || FACULTY_SPECIALIZATIONS[0],
          groupCode: data.groupCode || '',
          cnp: data.cnp || undefined,
          homeAddress: data.homeAddress || undefined,
          phone: data.phone || undefined,
          profileCompleted: Boolean(data.profileCompleted),
        },
        createdAt: toIsoString(data.createdAt),
      };
    }

    const parsed = parseNameFromDisplayName(
      firebaseUser.displayName || '',
      firebaseUser.email
    );
    const displayName =
      firebaseUser.displayName?.trim() ||
      `${parsed.lastName} ${parsed.firstName}`;

    const initialPayload = {
      uid: firebaseUser.uid,
      email: firebaseUser.email.toLowerCase(),
      role: roleInfo.role,
      displayName,
      lastName: parsed.lastName,
      fatherInitial: 'I',
      firstName: parsed.firstName,
      studyYear: 'I',
      specialization: FACULTY_SPECIALIZATIONS[0],
      groupCode: '',
      profileCompleted: roleInfo.role !== 'student',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, initialPayload);
    return {
      id: firebaseUser.uid,
      email: initialPayload.email,
      role: roleInfo.role,
      displayName,
      profile: {
        lastName: parsed.lastName,
        fatherInitial: 'I',
        firstName: parsed.firstName,
        studyYear: 'I',
        specialization: FACULTY_SPECIALIZATIONS[0],
        groupCode: '',
        profileCompleted: roleInfo.role !== 'student',
      },
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateStudentProfileDoc(
  uid: string,
  profile: Omit<StudentProfile, 'profileCompleted'>
): Promise<AuthUser> {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  const cleanInitial = profile.fatherInitial.replace(/\.+$/, '').toUpperCase();
  const displayName = `${profile.lastName.trim()} ${cleanInitial}. ${profile.firstName.trim()}`;

  try {
    const updatePayload: Record<string, unknown> = {
      displayName,
      lastName: profile.lastName.trim(),
      fatherInitial: cleanInitial,
      firstName: profile.firstName.trim(),
      studyYear: profile.studyYear,
      specialization: profile.specialization,
      groupCode: profile.groupCode?.trim() || '',
      profileCompleted: true,
      updatedAt: serverTimestamp(),
    };
    if (profile.cnp?.trim()) updatePayload.cnp = profile.cnp.trim();
    if (profile.homeAddress?.trim())
      updatePayload.homeAddress = profile.homeAddress.trim();
    if (profile.phone?.trim()) updatePayload.phone = profile.phone.trim();

    await updateDoc(userRef, updatePayload);
    const snap = await getDoc(userRef);
    const data = snap.data()!;
    return {
      id: snap.id,
      email: data.email,
      role: data.role as UserRole,
      displayName: data.displayName,
      profile: {
        lastName: data.lastName,
        fatherInitial: data.fatherInitial,
        firstName: data.firstName,
        studyYear: data.studyYear as StudyYear,
        specialization: data.specialization,
        groupCode: data.groupCode || undefined,
        cnp: data.cnp || undefined,
        homeAddress: data.homeAddress || undefined,
        phone: data.phone || undefined,
        profileCompleted: true,
      },
      createdAt: toIsoString(data.createdAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadSettingsAndTemplates(isSecretaryUser: boolean): Promise<{
  settings: InstitutionSettings;
  templates: Record<CertificateTypeId, CertificateTemplate>;
}> {
  const defaultSettings = buildDefaultSettings();
  const defaultTemplates = buildDefaultTemplates();

  try {
    const settingsRef = doc(db, 'settings', 'institution');
    const settingsSnap = await getDoc(settingsRef);
    let settings = defaultSettings;

    if (settingsSnap.exists()) {
      const d = settingsSnap.data();
      settings = {
        ministryLine: d.ministryLine,
        academyLine: d.academyLine,
        facultyLine: d.facultyLine,
        city: d.city,
        addressLine: d.addressLine,
        currentAcademicYear: d.currentAcademicYear,
        signatoryTitle: d.signatoryTitle,
        signatoryName:
          d.signatoryName === 'Col. conf. univ. dr. ing. Mihai Rădulescu'
            ? 'Gherman Laurian'
            : d.signatoryName,
        secondarySignatoryTitle: d.secondarySignatoryTitle,
        secondarySignatoryName:
          d.secondarySignatoryName === 'Elena Ionescu'
            ? 'Camelia Iacob'
            : d.secondarySignatoryName,
        nextSequenceNumber: d.nextSequenceNumber,
        signatureImageDataUrl: d.signatureImageDataUrl || undefined,
        stampImageDataUrl: d.stampImageDataUrl || undefined,
      };
    } else if (isSecretaryUser) {
      await setDoc(settingsRef, {
        ...defaultSettings,
        updatedAt: serverTimestamp(),
      });
    }

    const tplQuery = query(collection(db, 'templates'), limit(10));
    const tplSnaps = await getDocs(tplQuery);
    const templates = { ...defaultTemplates };

    if (tplSnaps.empty && isSecretaryUser) {
      const batch = writeBatch(db);
      for (const id of CERTIFICATE_TYPE_IDS) {
        batch.set(doc(db, 'templates', id), {
          ...defaultTemplates[id],
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      tplSnaps.forEach((docSnap) => {
        const d = docSnap.data() as CertificateTemplate;
        if (CERTIFICATE_TYPE_IDS.includes(d.typeId)) {
          const isLegacyVerbose = d.bodyParagraph1.startsWith(
            'Prin prezenta se adeverește că domnul/doamna'
          );
          templates[d.typeId] = isLegacyVerbose
            ? {
                ...d,
                requiresAddress: false,
                bodyParagraph1: defaultTemplates[d.typeId].bodyParagraph1,
                bodyParagraph2: defaultTemplates[d.typeId].bodyParagraph2,
              }
            : {
                ...d,
                requiresAddress: false,
                bodyParagraph1: d.bodyParagraph1
                  .split(', cu adresa instituțională {{email}}')
                  .join('')
                  .split(', grupa {{grupa}}')
                  .join('')
                  .split('{{clauza_domiciliu}}')
                  .join(''),
              };
        }
      });
    }

    return { settings, templates };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/institution');
  }
}

function mapDocToRequest(id: string, d: Record<string, unknown>): CertificateRequest {
  const rawType = String(d.typeId || 'generala');
  const typeId: CertificateTypeId =
    rawType === 'salubrizare' ? 'salubrizare' : 'generala';

  return {
    id,
    studentId: String(d.studentId || ''),
    studentEmail: String(d.studentEmail || ''),
    studentSnapshot: {
      lastName: String(d.lastName || ''),
      fatherInitial: String(d.fatherInitial || 'I'),
      firstName: String(d.firstName || ''),
      studyYear: (d.studyYear as StudyYear) || 'I',
      specialization: String(d.specialization || ''),
      groupCode: String(d.groupCode || ''),
      homeAddress: d.homeAddress ? String(d.homeAddress) : undefined,
      cnp: d.cnp ? String(d.cnp) : undefined,
      profileCompleted: true,
    },
    typeId,
    purpose: String(d.purpose || ''),
    destinationInstitution: String(d.destinationInstitution || ''),
    academicYear: String(d.academicYear || '2026-2027'),
    studyForm:
      (d.studyForm as StudyForm) || 'învățământ cu frecvență (cursuri de zi)',
    includeAddress: Boolean(d.includeAddress),
    notes: d.notes ? String(d.notes) : undefined,
    status: d.status as CertificateRequest['status'],
    signatureMode: d.signatureMode === 'olografa' ? 'olografa' : 'electronica',
    signedScanDataUrl: d.signedScanDataUrl
      ? String(d.signedScanDataUrl)
      : undefined,
    registrationNumber: d.registrationNumber
      ? String(d.registrationNumber)
      : undefined,
    issuedAt: d.issuedAt ? String(d.issuedAt) : undefined,
    verificationCode: d.verificationCode
      ? String(d.verificationCode)
      : undefined,
    rejectionReason: d.rejectionReason
      ? String(d.rejectionReason)
      : undefined,
    applyDigitalSignature: Boolean(d.applyDigitalSignature),
    applyOfficialStamp: Boolean(d.applyOfficialStamp),
    processedBy: d.processedBy ? String(d.processedBy) : undefined,
    processedByName: d.processedByName ? String(d.processedByName) : undefined,
    signedBy: d.signedBy ? String(d.signedBy) : undefined,
    signedByName: d.signedByName ? String(d.signedByName) : undefined,
    signedAt: d.signedAt ? toIsoString(d.signedAt) : undefined,
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  };
}

export async function fetchRequests(
  role: UserRole,
  uid: string
): Promise<CertificateRequest[]> {
  try {
    const q =
      role === 'secretary' || role === 'dean'
        ? query(
            collection(db, 'requests'),
            orderBy('createdAt', 'desc'),
            limit(100)
          )
        : query(
            collection(db, 'requests'),
            where('studentId', '==', uid),
            limit(50)
          );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapDocToRequest(d.id, d.data()));
    return list.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'requests');
  }
}

export async function createCertificateRequestDoc(params: {
  uid: string;
  email: string;
  profile: StudentProfile;
  typeId: CertificateTypeId;
  purpose: string;
  destinationInstitution: string;
  academicYear: string;
  studyForm: StudyForm;
  includeAddress: boolean;
  signatureMode?: SignatureMode;
  notes?: string;
}): Promise<CertificateRequest> {
  const signatureMode: SignatureMode =
    params.signatureMode === 'olografa' ? 'olografa' : 'electronica';
  try {
    const payload: Record<string, unknown> = {
      studentId: params.uid,
      studentEmail: params.email,
      lastName: params.profile.lastName,
      fatherInitial: params.profile.fatherInitial,
      firstName: params.profile.firstName,
      studyYear: params.profile.studyYear,
      specialization: params.profile.specialization,
      typeId: params.typeId,
      purpose: params.purpose.trim(),
      destinationInstitution: params.destinationInstitution.trim(),
      academicYear: params.academicYear.trim(),
      studyForm: params.studyForm,
      includeAddress: params.includeAddress,
      status: 'in_asteptare',
      signatureMode,
      applyDigitalSignature: signatureMode === 'electronica',
      applyOfficialStamp: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (params.profile.groupCode?.trim()) {
      payload.groupCode = params.profile.groupCode.trim();
    }

    if (params.profile.homeAddress?.trim()) {
      payload.homeAddress = params.profile.homeAddress.trim();
    }
    if (params.profile.cnp?.trim()) {
      payload.cnp = params.profile.cnp.trim();
    }
    if (params.notes?.trim()) {
      payload.notes = params.notes.trim();
    }

    const docRef = await addDoc(collection(db, 'requests'), payload);
    const snap = await getDoc(docRef);
    return mapDocToRequest(snap.id, snap.data()!);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'requests');
  }
}

export async function markRequestInProgressDoc(
  requestId: string,
  secretaryName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      status: 'in_lucru',
      processedBy: uid,
      processedByName: secretaryName,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${requestId}`);
  }
}

function generateVerificationCode(regNum: string): string {
  const year = new Date().getFullYear();
  const clean = regNum.replace(/[^A-Za-z0-9]/g, '').slice(0, 6) || '000';
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `AFAHC-${year}-${clean.padStart(4, '0')}-${rand}`;
}

export async function forwardRequestToDeanDoc(params: {
  request: CertificateRequest;
  registrationNumber: string;
  issuedAt: string;
  applyOfficialStamp: boolean;
  signatureMode?: SignatureMode;
  secretaryName: string;
  settings: InstitutionSettings;
}): Promise<{ nextSequenceNumber: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentificare necesară.');

  const parsedSeq = Number.parseInt(params.registrationNumber, 10);
  const nextSequenceNumber =
    !Number.isNaN(parsedSeq) && parsedSeq >= params.settings.nextSequenceNumber
      ? parsedSeq + 1
      : params.settings.nextSequenceNumber;

  const signatureMode: SignatureMode =
    params.signatureMode || params.request.signatureMode || 'electronica';

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'requests', params.request.id), {
      status: 'la_decan',
      signatureMode,
      registrationNumber: params.registrationNumber.trim(),
      issuedAt: params.issuedAt,
      applyDigitalSignature: false,
      applyOfficialStamp: params.applyOfficialStamp,
      processedBy: uid,
      processedByName: params.secretaryName,
      updatedAt: serverTimestamp(),
    });

    if (nextSequenceNumber !== params.settings.nextSequenceNumber) {
      batch.update(doc(db, 'settings', 'institution'), {
        nextSequenceNumber,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { nextSequenceNumber };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `requests/${params.request.id}`
    );
  }
}

export async function finalizeHolographicFromSecretariatDoc(params: {
  request: CertificateRequest;
  registrationNumber: string;
  issuedAt: string;
  applyOfficialStamp: boolean;
  applyHolographicGraphic: boolean;
  signedScanDataUrl?: string;
  secretaryName: string;
  template: CertificateTemplate;
  settings: InstitutionSettings;
}): Promise<{ verificationCode: string; nextSequenceNumber: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentificare necesară.');

  const regNum = params.registrationNumber.trim() || '000';
  const issuedAt = params.issuedAt || new Date().toISOString().slice(0, 10);
  const verificationCode =
    params.request.verificationCode || generateVerificationCode(regNum);

  const parsedSeq = Number.parseInt(regNum, 10);
  const nextSequenceNumber =
    !Number.isNaN(parsedSeq) && parsedSeq >= params.settings.nextSequenceNumber
      ? parsedSeq + 1
      : params.settings.nextSequenceNumber;

  try {
    const batch = writeBatch(db);
    const updateData: Record<string, unknown> = {
      status: 'aprobata',
      signatureMode: 'olografa',
      registrationNumber: regNum,
      issuedAt,
      verificationCode,
      applyDigitalSignature: params.applyHolographicGraphic,
      applyOfficialStamp: params.applyOfficialStamp,
      processedBy: uid,
      processedByName: params.secretaryName,
      signedBy: uid,
      signedByName: params.settings.signatoryName,
      signedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.signedScanDataUrl) {
      updateData.signedScanDataUrl = params.signedScanDataUrl;
    }

    batch.update(doc(db, 'requests', params.request.id), updateData);

    batch.set(doc(db, 'public_verifications', verificationCode), {
      valid: true,
      verificationCode,
      registrationNumber: regNum,
      issuedAt,
      studentFullName: formatStudentFullName(params.request.studentSnapshot),
      studyYear: params.request.studentSnapshot.studyYear,
      specialization: params.request.studentSnapshot.specialization,
      academicYear: params.request.academicYear,
      certificateLabel: params.template.label,
      purpose: params.request.purpose,
      destinationInstitution: params.request.destinationInstitution,
      facultyLine: params.settings.facultyLine,
      academyLine: params.settings.academyLine,
      signatoryTitle: params.settings.signatoryTitle,
      signatoryName: params.settings.signatoryName,
      createdAt: serverTimestamp(),
    });

    if (nextSequenceNumber !== params.settings.nextSequenceNumber) {
      batch.update(doc(db, 'settings', 'institution'), {
        nextSequenceNumber,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { verificationCode, nextSequenceNumber };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `requests/${params.request.id}`
    );
  }
}

export async function signRequestAsDeanDoc(params: {
  request: CertificateRequest;
  template: CertificateTemplate;
  settings: InstitutionSettings;
  mode?: SignatureMode;
  applyHolographicGraphic?: boolean;
  signedScanDataUrl?: string;
}): Promise<{ verificationCode: string }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentificare necesară.');

  const mode: SignatureMode = params.mode || 'electronica';
  const regNum = params.request.registrationNumber || '000';
  const issuedAt =
    params.request.issuedAt || new Date().toISOString().slice(0, 10);
  const verificationCode =
    params.request.verificationCode || generateVerificationCode(regNum);

  const applySignatureVisual =
    mode === 'electronica' ? true : Boolean(params.applyHolographicGraphic);

  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      status: 'aprobata',
      signatureMode: mode,
      applyDigitalSignature: applySignatureVisual,
      applyOfficialStamp: params.request.applyOfficialStamp,
      verificationCode,
      signedBy: uid,
      signedByName: params.settings.signatoryName,
      signedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.signedScanDataUrl) {
      updatePayload.signedScanDataUrl = params.signedScanDataUrl;
    }

    batch.update(doc(db, 'requests', params.request.id), updatePayload);

    batch.set(doc(db, 'public_verifications', verificationCode), {
      valid: true,
      verificationCode,
      registrationNumber: regNum,
      issuedAt,
      studentFullName: formatStudentFullName(params.request.studentSnapshot),
      studyYear: params.request.studentSnapshot.studyYear,
      specialization: params.request.studentSnapshot.specialization,
      academicYear: params.request.academicYear,
      certificateLabel: params.template.label,
      purpose: params.request.purpose,
      destinationInstitution: params.request.destinationInstitution,
      facultyLine: params.settings.facultyLine,
      academyLine: params.settings.academyLine,
      signatoryTitle: params.settings.signatoryTitle,
      signatoryName: params.settings.signatoryName,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { verificationCode };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `requests/${params.request.id}`
    );
  }
}

export async function signAllAsDeanDoc(params: {
  requests: CertificateRequest[];
  templates: Record<CertificateTypeId, CertificateTemplate>;
  settings: InstitutionSettings;
}): Promise<Record<string, string>> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentificare necesară.');

  const codesById: Record<string, string> = {};
  const chunk = params.requests.slice(0, 200);

  try {
    const batch = writeBatch(db);
    for (const req of chunk) {
      const regNum = req.registrationNumber || '000';
      const issuedAt = req.issuedAt || new Date().toISOString().slice(0, 10);
      const verificationCode =
        req.verificationCode || generateVerificationCode(regNum);
      codesById[req.id] = verificationCode;

      batch.update(doc(db, 'requests', req.id), {
        status: 'aprobata',
        signatureMode: 'electronica',
        applyDigitalSignature: true,
        verificationCode,
        signedBy: uid,
        signedByName: params.settings.signatoryName,
        signedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'public_verifications', verificationCode), {
        valid: true,
        verificationCode,
        registrationNumber: regNum,
        issuedAt,
        studentFullName: formatStudentFullName(req.studentSnapshot),
        studyYear: req.studentSnapshot.studyYear,
        specialization: req.studentSnapshot.specialization,
        academicYear: req.academicYear,
        certificateLabel: params.templates[req.typeId].label,
        purpose: req.purpose,
        destinationInstitution: req.destinationInstitution,
        facultyLine: params.settings.facultyLine,
        academyLine: params.settings.academyLine,
        signatoryTitle: params.settings.signatoryTitle,
        signatoryName: params.settings.signatoryName,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return codesById;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'requests/batch-sign');
  }
}

export async function returnRequestToSecretariatDoc(
  requestId: string,
  reason?: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const payload: Record<string, unknown> = {
      status: 'in_asteptare',
      applyDigitalSignature: false,
      updatedAt: serverTimestamp(),
    };
    if (reason?.trim()) {
      payload.rejectionReason = reason.trim();
    }
    await updateDoc(doc(db, 'requests', requestId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${requestId}`);
  }
}

export async function rejectRequestDoc(
  requestId: string,
  rejectionReason: string,
  secretaryName: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      status: 'respinsa',
      rejectionReason: rejectionReason.trim(),
      processedBy: uid,
      processedByName: secretaryName,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${requestId}`);
  }
}

export async function saveInstitutionSettingsDoc(
  settings: InstitutionSettings
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      ministryLine: settings.ministryLine,
      academyLine: settings.academyLine,
      facultyLine: settings.facultyLine,
      city: settings.city,
      addressLine: settings.addressLine,
      currentAcademicYear: settings.currentAcademicYear,
      signatoryTitle: settings.signatoryTitle,
      signatoryName: settings.signatoryName,
      secondarySignatoryTitle: settings.secondarySignatoryTitle,
      secondarySignatoryName: settings.secondarySignatoryName,
      nextSequenceNumber: settings.nextSequenceNumber,
      updatedAt: serverTimestamp(),
    };
    if (settings.signatureImageDataUrl) {
      payload.signatureImageDataUrl = settings.signatureImageDataUrl;
    }
    if (settings.stampImageDataUrl) {
      payload.stampImageDataUrl = settings.stampImageDataUrl;
    }
    await setDoc(doc(db, 'settings', 'institution'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/institution');
  }
}

export async function saveDeanSignatureImageDoc(
  signatureImageDataUrl: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'settings', 'institution'), {
      signatureImageDataUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/institution');
  }
}

export async function saveTemplateDoc(
  template: CertificateTemplate
): Promise<void> {
  try {
    await setDoc(doc(db, 'templates', template.typeId), {
      ...template,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `templates/${template.typeId}`
    );
  }
}

export async function verifyPublicCodeDoc(
  code: string
): Promise<VerificationResult> {
  const cleanCode = code.trim().toUpperCase();
  try {
    const snap = await getDoc(doc(db, 'public_verifications', cleanCode));
    if (!snap.exists()) {
      throw new Error(
        'Codul de verificare nu corespunde unei adeverințe aprobate.'
      );
    }
    const d = snap.data();
    return {
      valid: Boolean(d.valid),
      verificationCode: d.verificationCode,
      registrationNumber: d.registrationNumber,
      issuedAt: d.issuedAt,
      studentFullName: d.studentFullName,
      studyYear: d.studyYear as StudyYear,
      specialization: d.specialization,
      academicYear: d.academicYear,
      certificateLabel: d.certificateLabel,
      purpose: d.purpose,
      destinationInstitution: d.destinationInstitution,
      facultyLine: d.facultyLine,
      academyLine: d.academyLine,
      signatoryTitle: d.signatoryTitle,
      signatoryName: d.signatoryName,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      !err.message.includes('Missing or insufficient')
    ) {
      throw err;
    }
    handleFirestoreError(
      err,
      OperationType.GET,
      `public_verifications/${cleanCode}`
    );
  }
}
