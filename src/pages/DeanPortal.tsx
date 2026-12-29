import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Download,
  PenLine,
  PenTool,
  Printer,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { OfficialDocumentPreview } from '../components/OfficialDocumentPreview.tsx';
import { SignaturePad } from '../components/SignaturePad.tsx';
import { StatusIndicator } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  fetchRequests,
  loadSettingsAndTemplates,
  returnRequestToSecretariatDoc,
  saveDeanSignatureImageDoc,
  signAllAsDeanDoc,
  signRequestAsDeanDoc,
} from '../lib/firestoreService.ts';
import { prepareSignedScanDataUrl } from '../shared/signatureUtils.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type {
  CertificateRequest,
  CertificateTemplate,
  CertificateTypeId,
  InstitutionSettings,
  SignatureMode,
} from '../shared/types.ts';
import { downloadCertificatePdf } from '../utils/pdfGenerator.ts';

type DeanTab = 'de_semnat' | 'semnate';

export function DeanPortal() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<CertificateRequest[]>([]);
  const [templates, setTemplates] = useState<Record<
    CertificateTypeId,
    CertificateTemplate
  > | null>(null);
  const [settings, setSettings] = useState<InstitutionSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DeanTab>('de_semnat');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [showSignatureConfig, setShowSignatureConfig] = useState(false);
  const [holographicScanDataUrl, setHolographicScanDataUrl] = useState<
    string | undefined
  >(undefined);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [reqList, cfg] = await Promise.all([
        fetchRequests('dean', user.id),
        loadSettingsAndTemplates(false),
      ]);
      setRequests(reqList);
      setTemplates(cfg.templates);
      setSettings(cfg.settings);

      setSelectedId((prev) => {
        if (prev && reqList.some((r) => r.id === prev)) return prev;
        const firstPending = reqList.find((r) => r.status === 'la_decan');
        return (
          firstPending?.id ||
          reqList.find((r) => r.status === 'aprobata')?.id ||
          null
        );
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la încărcarea adeverințelor.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const pendingForDean = useMemo(
    () => requests.filter((r) => r.status === 'la_decan'),
    [requests]
  );

  const signedList = useMemo(
    () => requests.filter((r) => r.status === 'aprobata'),
    [requests]
  );

  const visibleRequests = useMemo(() => {
    const base = activeTab === 'de_semnat' ? pendingForDean : signedList;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((req) => {
      const fullName =
        `${req.studentSnapshot.lastName} ${req.studentSnapshot.firstName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        req.studentEmail.toLowerCase().includes(q) ||
        (req.registrationNumber || '').toLowerCase().includes(q)
      );
    });
  }, [activeTab, pendingForDean, signedList, searchQuery]);

  useEffect(() => {
    if (!visibleRequests.some((r) => r.id === selectedId)) {
      setSelectedId(visibleRequests[0]?.id || null);
    }
  }, [visibleRequests, selectedId]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedId) || null,
    [requests, selectedId]
  );

  useEffect(() => {
    setHolographicScanDataUrl(selectedRequest?.signedScanDataUrl);
  }, [selectedRequest?.id, selectedRequest?.signedScanDataUrl]);

  const handleSaveDeanSignature = async (dataUrl: string) => {
    if (!settings) return;
    setProcessing(true);
    setError(null);
    setFeedback(null);
    try {
      await saveDeanSignatureImageDoc(dataUrl);
      setSettings({ ...settings, signatureImageDataUrl: dataUrl });
      setShowSignatureConfig(false);
      setFeedback('Semnătura olografă a Decanului a fost salvată.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Nu s-a putut salva semnătura.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleSignOne = async (
    req: CertificateRequest,
    mode: SignatureMode,
    options?: { applyHolographicGraphic?: boolean; scanDataUrl?: string }
  ) => {
    if (!templates || !settings || !user) return;
    setProcessing(true);
    setError(null);
    setFeedback(null);
    try {
      const applyHolographicGraphic =
        mode === 'electronica'
          ? true
          : Boolean(options?.applyHolographicGraphic);

      const { verificationCode } = await signRequestAsDeanDoc({
        request: req,
        template: templates[req.typeId],
        settings,
        mode,
        applyHolographicGraphic,
        signedScanDataUrl: options?.scanDataUrl,
      });

      const nextPending = pendingForDean.find((item) => item.id !== req.id);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? {
                ...item,
                status: 'aprobata',
                signatureMode: mode,
                signedScanDataUrl: options?.scanDataUrl,
                applyDigitalSignature: applyHolographicGraphic,
                verificationCode,
                signedBy: user.id,
                signedByName: settings.signatoryName,
                signedAt: new Date().toISOString(),
              }
            : item
        )
      );
      if (nextPending) {
        setSelectedId(nextPending.id);
      }
      setFeedback(
        mode === 'electronica'
          ? `Adeverința Nr. ${req.registrationNumber || '—'} a fost semnată electronic.`
          : `Adeverința Nr. ${req.registrationNumber || '—'} a fost semnată olograf.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la semnare.');
    } finally {
      setProcessing(false);
    }
  };

  const handleSignAllElectronic = async () => {
    if (!templates || !settings || !user || pendingForDean.length === 0) return;
    setProcessing(true);
    setError(null);
    setFeedback(null);
    try {
      const codesById = await signAllAsDeanDoc({
        requests: pendingForDean,
        templates,
        settings,
      });
      const signedIds = new Set(Object.keys(codesById));
      const nowIso = new Date().toISOString();

      setRequests((prev) =>
        prev.map((item) =>
          signedIds.has(item.id)
            ? {
                ...item,
                status: 'aprobata',
                signatureMode: 'electronica',
                applyDigitalSignature: true,
                verificationCode: codesById[item.id],
                signedBy: user.id,
                signedByName: settings.signatoryName,
                signedAt: nowIso,
              }
            : item
        )
      );
      setFeedback(
        `${signedIds.size} adeverințe au fost semnate electronic.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la semnarea în lot.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleUploadHolographicScan = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await prepareSignedScanDataUrl(file);
      setHolographicScanDataUrl(dataUrl);
      setFeedback('Exemplarul scanat a fost încărcat și este gata de confirmare.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nu s-a putut procesa fișierul scanat.'
      );
    }
  };

  const handleDownloadBlankForWetInk = async (req: CertificateRequest) => {
    if (!templates || !settings) return;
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
        applyDigitalSignature: false,
        applyOfficialStamp: false,
        signatureMode: 'olografa',
        blankForWetInk: true,
        isApproved: false,
      },
      `adeverinta-pt-semnare-olografa-${req.registrationNumber || req.id}.pdf`
    );
  };

  const handleReturnToSecretariat = async (req: CertificateRequest) => {
    setProcessing(true);
    setError(null);
    setFeedback(null);
    try {
      await returnRequestToSecretariatDoc(
        req.id,
        'Returnată de Decan către secretariat pentru verificare.'
      );
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? {
                ...item,
                status: 'in_asteptare',
                applyDigitalSignature: false,
              }
            : item
        )
      );
      setFeedback('Adeverința a fost returnată către secretariat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la returnare.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadPdf = async (req: CertificateRequest) => {
    if (!templates || !settings) return;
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

  const signedTodayCount = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return signedList.filter(
      (r) =>
        r.signedAt?.startsWith(todayStr) || r.updatedAt.startsWith(todayStr)
    ).length;
  }, [signedList]);

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Semnare adeverințe
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {settings?.signatoryTitle || 'DECAN'} ·{' '}
            {settings?.signatoryName || 'Gherman Laurian'} · Sistem dual
            (electronic &amp; olograf)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowSignatureConfig((v) => !v)}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {showSignatureConfig
                ? 'Ascunde semnătura mea'
                : 'Semnătura mea olografă'}
            </span>
          </button>

          {pendingForDean.length > 1 && (
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleSignAllElectronic()}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              <span>Semnează toate electronic ({pendingForDean.length})</span>
            </button>
          )}
        </div>
      </div>

      {showSignatureConfig && settings && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Configurare semnătură olografă ({settings.signatoryName})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Desenați semnătura cu mouse-ul/ecranul tactil sau generați-o caligrafic pentru utilizare cu 1 click.
              </p>
            </div>
            {settings.signatureImageDataUrl && (
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                <span className="text-[11px] text-slate-500">Activă:</span>
                <img
                  src={settings.signatureImageDataUrl}
                  alt="Semnătura Decanului"
                  className="h-8 object-contain"
                />
              </div>
            )}
          </div>
          <SignaturePad
            signatoryName={settings.signatoryName}
            onApplySignature={(url) => void handleSaveDeanSignature(url)}
          />
        </section>
      )}

      {/* Quiet 3-KPI Row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">De semnat</p>
          <p className="text-2xl font-bold text-[#1E3A5F] tabular-nums mt-1">
            {pendingForDean.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Semnate astăzi</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {signedTodayCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Total semnate</p>
          <p className="text-2xl font-bold text-slate-800 tabular-nums mt-1">
            {signedList.length}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-5 py-3.5 flex items-center justify-between gap-3 text-red-900 text-sm"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3.5 flex items-center justify-between gap-3 text-emerald-900 text-sm">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Segmented Queue Switch & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab('de_semnat')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer tabular-nums ${
              activeTab === 'de_semnat'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            De semnat ({pendingForDean.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('semnate')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer tabular-nums ${
              activeTab === 'semnate'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semnate ({signedList.length})
          </button>
        </div>

        <div className="relative sm:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Caută după nume sau nr. înregistrare..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Se încarcă...
            </div>
          ) : visibleRequests.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {activeTab === 'de_semnat'
                ? 'Nu există adeverințe în așteptarea semnăturii.'
                : 'Nu există adeverințe semnate încă.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[700px] overflow-y-auto">
              {visibleRequests.map((req) => {
                const selected = req.id === selectedRequest?.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedId(req.id)}
                    className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                      selected ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {req.studentSnapshot.lastName.toUpperCase()}{' '}
                        {req.studentSnapshot.fatherInitial}.{' '}
                        {req.studentSnapshot.firstName}
                      </p>
                      <StatusIndicator status={req.status} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                      <span className="truncate">
                        {req.registrationNumber
                          ? `Nr. ${req.registrationNumber} · `
                          : ''}
                        {templates?.[req.typeId]?.label || req.typeId} ·{' '}
                        {req.signatureMode === 'olografa'
                          ? 'Olografă'
                          : 'Electronică'}
                      </span>
                      <span className="tabular-nums shrink-0 ml-2">
                        {formatRomanianDate(req.issuedAt || req.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 space-y-6">
          {!selectedRequest || !templates || !settings ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              {activeTab === 'de_semnat'
                ? 'Toate adeverințele trimise de secretariat sunt semnate.'
                : 'Selectați o adeverință din listă.'}
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-base font-bold text-slate-900">
                      {selectedRequest.studentSnapshot.lastName.toUpperCase()}{' '}
                      {selectedRequest.studentSnapshot.fatherInitial}.{' '}
                      {selectedRequest.studentSnapshot.firstName}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Nr. {selectedRequest.registrationNumber || '—'} ·{' '}
                      {formatRomanianDate(selectedRequest.issuedAt)} · Pregătită
                      de{' '}
                      {selectedRequest.processedByName ||
                        settings.secondarySignatoryName}{' '}
                      · Mod cerut:{' '}
                      {selectedRequest.signatureMode === 'olografa'
                        ? 'Olografă'
                        : 'Electronică'}
                    </p>
                  </div>

                  {selectedRequest.status === 'la_decan' ? (
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() =>
                        void handleReturnToSecretariat(selectedRequest)
                      }
                      className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Returnează</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {selectedRequest.signedScanDataUrl && (
                        <button
                          type="button"
                          onClick={() => handleDownloadScan(selectedRequest)}
                          className="px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>Exemplar scanat</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDownloadPdf(selectedRequest)}
                        className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Descarcă PDF</span>
                      </button>
                    </div>
                  )}
                </div>

                {selectedRequest.status === 'la_decan' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    {/* Sistem 1: Electronic */}
                    <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          1. Sistem Semnătură Electronică
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Aplică instant semnătura digitală, ștampila și codul unic de verificare.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() =>
                          void handleSignOne(selectedRequest, 'electronica')
                        }
                        className="w-full px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <PenTool className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {processing ? 'Se semnează...' : 'Semnează electronic'}
                        </span>
                      </button>
                    </div>

                    {/* Sistem 2: Olograf (1-click grafic SAU fizic cu scan) */}
                    <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-2.5 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          2. Sistem Semnătură Olografă
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Aplică semnătura olografă desenată cu 1 click sau tipărește pentru semnare pe hârtie.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={processing}
                          onClick={() =>
                            void handleSignOne(selectedRequest, 'olografa', {
                              applyHolographicGraphic: true,
                              scanDataUrl: holographicScanDataUrl,
                            })
                          }
                          className="w-full px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Aplică semnătura olografă</span>
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleDownloadBlankForWetInk(selectedRequest)
                            }
                            className="flex-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Printer
                              className="w-3 h-3"
                              aria-hidden="true"
                            />
                            <span>PDF fizic</span>
                          </button>

                          <label className="flex-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap">
                            <Upload className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {holographicScanDataUrl
                                ? 'Scan atașat'
                                : 'Încarcă scan'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,application/pdf"
                              onChange={(e) =>
                                void handleUploadHolographicScan(e)
                              }
                              className="hidden"
                            />
                          </label>

                          {holographicScanDataUrl && (
                            <button
                              type="button"
                              disabled={processing}
                              onClick={() =>
                                void handleSignOne(
                                  selectedRequest,
                                  'olografa',
                                  {
                                    applyHolographicGraphic: false,
                                    scanDataUrl: holographicScanDataUrl,
                                  }
                                )
                              }
                              className="px-2.5 py-1.5 text-[11px] font-medium text-white bg-slate-800 hover:bg-slate-900 rounded-md cursor-pointer whitespace-nowrap"
                            >
                              Trimite scan
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <OfficialDocumentPreview
                profile={selectedRequest.studentSnapshot}
                studentEmail={selectedRequest.studentEmail}
                typeId={selectedRequest.typeId}
                purpose={selectedRequest.purpose}
                destinationInstitution={selectedRequest.destinationInstitution}
                academicYear={selectedRequest.academicYear}
                studyForm={selectedRequest.studyForm}
                includeAddress={selectedRequest.includeAddress}
                template={templates[selectedRequest.typeId]}
                settings={settings}
                registrationNumber={selectedRequest.registrationNumber}
                issuedAt={selectedRequest.issuedAt}
                verificationCode={selectedRequest.verificationCode}
                applyDigitalSignature={
                  selectedRequest.status === 'aprobata'
                    ? selectedRequest.applyDigitalSignature
                    : true
                }
                applyOfficialStamp={selectedRequest.applyOfficialStamp}
                signatureMode={selectedRequest.signatureMode || 'electronica'}
                isApproved={selectedRequest.status === 'aprobata'}
                previewApprovals={selectedRequest.status === 'la_decan'}
                compact
              />
            </>
          )}
        </section>
      </div>
    </main>
  );
}
