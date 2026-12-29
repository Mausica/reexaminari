import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Send,
  X,
} from 'lucide-react';
import { OfficialDocumentPreview } from '../components/OfficialDocumentPreview.tsx';
import { StatusIndicator } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  createCertificateRequestDoc,
  fetchRequests,
  loadSettingsAndTemplates,
} from '../lib/firestoreService.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type {
  CertificateRequest,
  CertificateTemplate,
  CertificateTypeId,
  InstitutionSettings,
  RequestStatus,
  SignatureMode,
  StudentProfile,
  StudyForm,
  StudyYear,
} from '../shared/types.ts';
import {
  CERTIFICATE_TYPE_IDS,
  createRequestSchema,
  FACULTY_SPECIALIZATIONS,
  STATUS_LABELS,
  STUDY_YEARS,
  studentProfileSchema,
} from '../shared/validation.ts';
import { downloadCertificatePdf } from '../utils/pdfGenerator.ts';

export type StudentSection = 'solicita' | 'cereri' | 'profil';

interface StudentPortalProps {
  section: StudentSection;
  onSectionChange: (section: StudentSection) => void;
}

export function StudentPortal({
  section,
  onSectionChange,
}: StudentPortalProps) {
  const { user, updateProfile } = useAuth();
  const profileCompleted = Boolean(user?.profile?.profileCompleted);

  const [requests, setRequests] = useState<CertificateRequest[]>([]);
  const [templates, setTemplates] = useState<Record<
    CertificateTypeId,
    CertificateTemplate
  > | null>(null);
  const [settings, setSettings] = useState<InstitutionSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Simple request form
  const [typeId, setTypeId] = useState<CertificateTypeId>('salubrizare');
  const [destinationInstitution, setDestinationInstitution] = useState('');
  const [purpose, setPurpose] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [studyForm, setStudyForm] = useState<StudyForm>(
    'învățământ cu frecvență (cursuri de zi)'
  );
  const [includeAddress, setIncludeAddress] = useState(false);
  const [signatureMode, setSignatureMode] = useState<SignatureMode>('electronica');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [notes, setNotes] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Requests list
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const resolvedInitialSpecialization = FACULTY_SPECIALIZATIONS.includes(
    user?.profile?.specialization as (typeof FACULTY_SPECIALIZATIONS)[number]
  )
    ? (user?.profile?.specialization as string)
    : FACULTY_SPECIALIZATIONS[0];

  // Profile form
  const [profileForm, setProfileForm] = useState<
    Omit<StudentProfile, 'profileCompleted'>
  >({
    lastName: user?.profile?.lastName || '',
    fatherInitial: user?.profile?.fatherInitial || 'I',
    firstName: user?.profile?.firstName || '',
    studyYear: user?.profile?.studyYear || 'I',
    specialization: resolvedInitialSpecialization,
    cnp: user?.profile?.cnp || '',
    homeAddress: user?.profile?.homeAddress || '',
    phone: user?.profile?.phone || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [reqList, cfg] = await Promise.all([
        fetchRequests('student', user.id),
        loadSettingsAndTemplates(false),
      ]);
      setRequests(reqList);
      setTemplates(cfg.templates);
      setSettings(cfg.settings);

      const defaultTpl = cfg.templates.salubrizare;
      setDestinationInstitution((prev) => prev || defaultTpl.defaultDestination);
      setPurpose((prev) => prev || defaultTpl.defaultPurpose);
      setAcademicYear(cfg.settings.currentAcademicYear);
      setIncludeAddress(defaultTpl.requiresAddress);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la încărcarea datelor.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (user?.profile) {
      const validSpec = FACULTY_SPECIALIZATIONS.includes(
        user.profile.specialization as (typeof FACULTY_SPECIALIZATIONS)[number]
      )
        ? user.profile.specialization
        : FACULTY_SPECIALIZATIONS[0];
      setProfileForm({
        lastName: user.profile.lastName || '',
        fatherInitial: user.profile.fatherInitial || 'I',
        firstName: user.profile.firstName || '',
        studyYear: user.profile.studyYear || 'I',
        specialization: validSpec,
        cnp: user.profile.cnp || '',
        homeAddress: user.profile.homeAddress || '',
        phone: user.profile.phone || '',
      });
    }
  }, [user?.profile]);

  const handleSelectType = (nextType: CertificateTypeId) => {
    setTypeId(nextType);
    if (templates) {
      const tpl = templates[nextType];
      setDestinationInstitution(tpl.defaultDestination);
      setPurpose(tpl.defaultPurpose);
      setIncludeAddress(tpl.requiresAddress);
    }
  };

  const handleClone = (req: CertificateRequest) => {
    setTypeId(req.typeId);
    setDestinationInstitution(req.destinationInstitution);
    setPurpose(req.purpose);
    setAcademicYear(req.academicYear);
    setStudyForm(req.studyForm);
    setIncludeAddress(req.includeAddress);
    setSignatureMode(req.signatureMode || 'electronica');
    setNotes(req.notes || '');
    onSectionChange('solicita');
    setSuccess('Datele cererii au fost preluate.');
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = studentProfileSchema.safeParse(profileForm);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Date invalide.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile(parsed.data);
      setSuccess('Profilul a fost salvat.');
      onSectionChange('solicita');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Nu s-a putut salva profilul.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSuccess(null);

    if (!user.profile?.profileCompleted) {
      setError('Completați mai întâi profilul academic.');
      onSectionChange('profil');
      return;
    }

    const parsed = createRequestSchema.safeParse({
      typeId,
      purpose,
      destinationInstitution,
      academicYear,
      studyForm,
      includeAddress: false,
      signatureMode,
      notes,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Verificați câmpurile.');
      return;
    }

    setSubmittingRequest(true);
    try {
      const created = await createCertificateRequestDoc({
        uid: user.id,
        email: user.email,
        profile: user.profile,
        ...parsed.data,
      });
      setRequests((prev) => [created, ...prev]);
      setNotes('');
      onSectionChange('cereri');
      setSuccess('Cererea a fost trimisă către secretariat.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Nu s-a putut trimite cererea.'
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleDownloadPdf = async (req: CertificateRequest) => {
    if (!templates || !settings) return;
    setDownloadingId(req.id);
    try {
      await downloadCertificatePdf(
        {
          profile: req.studentSnapshot,
          studentEmail: req.studentEmail,
          typeId: req.typeId,
          purpose: req.purpose,
          destinationInstitution: req.destinationInstitution,
          academicYear: req.academicYear,
          studyForm: req.studyForm,
          includeAddress: req.includeAddress,
          template: templates[req.typeId],
          settings,
          registrationNumber: req.registrationNumber,
          issuedAt: req.issuedAt,
          verificationCode: req.verificationCode,
          applyDigitalSignature: req.applyDigitalSignature,
          applyOfficialStamp: req.applyOfficialStamp,
          signatureMode: req.signatureMode,
          blankForWetInk:
            req.signatureMode === 'olografa' && !req.applyDigitalSignature,
          isApproved: req.status === 'aprobata',
        },
        `adeverinta-${req.registrationNumber || req.id}.pdf`
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadScan = (req: CertificateRequest) => {
    if (!req.signedScanDataUrl) return;
    const isPdf = req.signedScanDataUrl.startsWith('data:application/pdf');
    const ext = isPdf ? 'pdf' : 'jpg';
    const link = document.createElement('a');
    link.href = req.signedScanDataUrl;
    link.download = `adeverinta-olografa-${req.registrationNumber || req.id}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const activeTemplate = templates?.[typeId];
  const effectiveProfile: StudentProfile = user?.profile?.profileCompleted
    ? user.profile
    : { ...profileForm, profileCompleted: false };

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
      {!profileCompleted && section !== 'profil' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-amber-900">
            Completați datele academice (an, specializare) pentru a putea trimite cereri.
          </p>
          <button
            type="button"
            onClick={() => onSectionChange('profil')}
            className="px-4 py-2 bg-amber-900 text-white text-xs font-medium rounded-lg whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            Completează profilul
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-5 py-3.5 flex items-center justify-between gap-3 text-red-900 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3.5 flex items-center justify-between gap-3 text-emerald-900 text-sm">
          <div className="flex items-center gap-2.5">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="text-emerald-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* CERERE NOUĂ */}
      {section === 'solicita' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <form
            onSubmit={handleSubmitRequest}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-6"
          >
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Solicită adeverință
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Selectați tipul și verificați previzualizarea.
              </p>
            </div>

            {loading || !templates ? (
              <p className="text-sm text-slate-500 py-8">Se încarcă...</p>
            ) : (
              <>
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-700">
                    Tip adeverință
                  </span>
                  <div className="space-y-1.5">
                    {CERTIFICATE_TYPE_IDS.map((id) => {
                      const tpl = templates[id];
                      const active = typeId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleSelectType(id)}
                          className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1E3A5F] bg-slate-50 font-semibold text-slate-900'
                              : 'border-slate-200 hover:border-slate-300 text-slate-700'
                          }`}
                        >
                          {tpl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-700">
                    Sistem de semnare dorit
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSignatureMode('electronica')}
                      className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        signatureMode === 'electronica'
                          ? 'border-[#1E3A5F] bg-slate-50 text-slate-900'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <span className="block text-xs font-semibold">
                        Semnătură electronică
                      </span>
                      <span className="block text-[11px] text-slate-500 mt-0.5">
                        Aprobare online și descărcare PDF imediată
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignatureMode('olografa')}
                      className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        signatureMode === 'olografa'
                          ? 'border-[#1E3A5F] bg-slate-50 text-slate-900'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <span className="block text-xs font-semibold">
                        Semnătură olografă
                      </span>
                      <span className="block text-[11px] text-slate-500 mt-0.5">
                        Semnată fizic (exemplar hârtie / scanat)
                      </span>
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="std-dest"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Instituție destinatară
                    </label>
                    <input
                      id="std-dest"
                      type="text"
                      required
                      value={destinationInstitution}
                      onChange={(e) =>
                        setDestinationInstitution(e.target.value)
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="std-purpose"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Scopul adeverinței
                    </label>
                    <textarea
                      id="std-purpose"
                      rows={2}
                      required
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowAdvanced((v) => !v)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showAdvanced ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>Opțiuni suplimentare</span>
                  </button>

                  {showAdvanced && (
                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          An universitar
                        </label>
                        <input
                          type="text"
                          value={academicYear}
                          onChange={(e) => setAcademicYear(e.target.value)}
                          className="w-full px-3 py-2 text-xs tabular-nums border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">
                          Observații (opțional)
                        </label>
                        <input
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Mențiuni pentru secretariat"
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="w-full py-3 px-4 bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submittingRequest ? 'Se trimite...' : 'Trimite cererea'}
                  </span>
                </button>
              </>
            )}
          </form>

          <section className="lg:col-span-7">
            {activeTemplate && settings && (
              <OfficialDocumentPreview
                profile={effectiveProfile}
                studentEmail={user?.email || ''}
                typeId={typeId}
                purpose={purpose}
                destinationInstitution={destinationInstitution}
                academicYear={academicYear}
                studyForm={studyForm}
                includeAddress={includeAddress}
                template={activeTemplate}
                settings={settings}
                signatureMode={signatureMode}
                isApproved={false}
                compact
              />
            )}
          </section>
        </div>
      )}

      {/* CERERILE MELE */}
      {section === 'cereri' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h1 className="text-xl font-bold text-slate-900">Cererile mele</h1>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto self-start">
              {(
                [
                  { id: 'all', label: 'Toate' },
                  { id: 'in_asteptare', label: STATUS_LABELS.in_asteptare },
                  { id: 'in_lucru', label: STATUS_LABELS.in_lucru },
                  { id: 'la_decan', label: STATUS_LABELS.la_decan },
                  { id: 'aprobata', label: STATUS_LABELS.aprobata },
                  { id: 'respinsa', label: STATUS_LABELS.respinsa },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Se încarcă...
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="p-14 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  Nu aveți cereri în această categorie.
                </p>
                <button
                  type="button"
                  onClick={() => onSectionChange('solicita')}
                  className="px-4 py-2 bg-[#1E3A5F] text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Solicită adeverință
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3.5 px-5">Adeverință</th>
                      <th className="py-3.5 px-5 whitespace-nowrap">Data</th>
                      <th className="py-3.5 px-5 whitespace-nowrap">Status</th>
                      <th className="py-3.5 px-5 text-right whitespace-nowrap">
                        Acțiuni
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/60">
                        <td className="py-4 px-5">
                          <p className="font-semibold text-slate-900">
                            {templates?.[req.typeId]?.label || req.typeId}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {req.destinationInstitution} ·{' '}
                            {req.signatureMode === 'olografa'
                              ? 'Semnătură olografă'
                              : 'Semnătură electronică'}
                          </p>
                          {req.status === 'aprobata' &&
                            req.signatureMode === 'olografa' &&
                            !req.signedScanDataUrl &&
                            !req.applyDigitalSignature && (
                              <p className="text-xs text-slate-600 mt-1">
                                Semnată olograf pe exemplar fizic (ridicare de la secretariat)
                              </p>
                            )}
                          {req.status === 'respinsa' && req.rejectionReason && (
                            <p className="text-xs text-red-700 mt-1.5">
                              Motiv: {req.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatRomanianDate(req.createdAt)}
                        </td>
                        <td className="py-4 px-5 whitespace-nowrap">
                          <StatusIndicator status={req.status} />
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleClone(req)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Clonează</span>
                            </button>
                            {req.status === 'aprobata' && req.signedScanDataUrl && (
                              <button
                                type="button"
                                onClick={() => handleDownloadScan(req)}
                                className="px-3.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Download
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Exemplar scanat</span>
                              </button>
                            )}
                            {req.status === 'aprobata' && (
                              <button
                                type="button"
                                disabled={downloadingId === req.id}
                                onClick={() => void handleDownloadPdf(req)}
                                className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Download
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  {downloadingId === req.id
                                    ? 'PDF...'
                                    : 'Descarcă PDF'}
                                </span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* PROFIL ACADEMIC */}
      {section === 'profil' && (
        <section className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Profil academic
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Datele utilizate automat în rapoartele electronice (Anexa nr. 1).
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nume de familie
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.lastName}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, lastName: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Iniț. tată
                </label>
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={profileForm.fatherInitial}
                  onChange={(e) =>
                    setProfileForm((p) => ({
                      ...p,
                      fatherInitial: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Prenume
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.firstName}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, firstName: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  An
                </label>
                <select
                  value={profileForm.studyYear}
                  onChange={(e) =>
                    setProfileForm((p) => ({
                      ...p,
                      studyYear: e.target.value as StudyYear,
                    }))
                  }
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {STUDY_YEARS.map((y) => (
                    <option key={y} value={y}>
                      Anul {y}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-8">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Specializare
                </label>
                <select
                  value={profileForm.specialization}
                  onChange={(e) =>
                    setProfileForm((p) => ({
                      ...p,
                      specialization: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {FACULTY_SPECIALIZATIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                {savingProfile ? 'Se salvează...' : 'Salvează'}
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}
