import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  Search,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { OfficialDocumentPreview } from '../components/OfficialDocumentPreview.tsx';
import { StatusIndicator } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  fetchRequests,
  finalizeHolographicFromSecretariatDoc,
  forwardRequestToDeanDoc,
  loadSettingsAndTemplates,
  markRequestInProgressDoc,
  rejectRequestDoc,
} from '../lib/firestoreService.ts';
import { prepareSignedScanDataUrl } from '../shared/signatureUtils.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type {
  CertificateRequest,
  CertificateTemplate,
  CertificateTypeId,
  InstitutionSettings,
  RequestStatus,
  SignatureMode,
} from '../shared/types.ts';
import { STATUS_LABELS } from '../shared/validation.ts';
import {
  downloadCertificatePdf,
  exportRegistryCsv,
} from '../utils/pdfGenerator.ts';

export function SecretariatConsole() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<CertificateRequest[]>([]);
  const [templates, setTemplates] = useState<Record<
    CertificateTypeId,
    CertificateTemplate
  > | null>(null);
  const [settings, setSettings] = useState<InstitutionSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [regNumber, setRegNumber] = useState('');
  const [issuedAt, setIssuedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [applyOfficialStamp, setApplyOfficialStamp] = useState(true);
  const [signatureMode, setSignatureMode] =
    useState<SignatureMode>('electronica');
  const [holographicScanDataUrl, setHolographicScanDataUrl] = useState<
    string | undefined
  >(undefined);
  const [rejectingMode, setRejectingMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [reqList, cfg] = await Promise.all([
        fetchRequests('secretary', user.id),
        loadSettingsAndTemplates(true),
      ]);
      setRequests(reqList);
      setTemplates(cfg.templates);
      setSettings(cfg.settings);

      setSelectedId((prev) => {
        if (prev && reqList.some((r) => r.id === prev)) return prev;
        const firstPending = reqList.find(
          (r) => r.status === 'in_asteptare' || r.status === 'in_lucru'
        );
        return firstPending?.id || reqList[0]?.id || null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la încărcarea cererilor.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedId) || null,
    [requests, selectedId]
  );

  useEffect(() => {
    if (!selectedRequest || !settings) return;
    setRegNumber(
      selectedRequest.registrationNumber || String(settings.nextSequenceNumber)
    );
    setIssuedAt(
      selectedRequest.issuedAt || new Date().toISOString().slice(0, 10)
    );
    setApplyOfficialStamp(selectedRequest.applyOfficialStamp ?? true);
    setSignatureMode(selectedRequest.signatureMode || 'electronica');
    setHolographicScanDataUrl(selectedRequest.signedScanDataUrl);
    setRejectingMode(false);
    setRejectionReason('');
  }, [selectedRequest, settings]);

  const kpis = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return {
      newToday: requests.filter((r) => r.createdAt.startsWith(todayStr)).length,
      pending: requests.filter(
        (r) => r.status === 'in_asteptare' || r.status === 'in_lucru'
      ).length,
      atDean: requests.filter((r) => r.status === 'la_decan').length,
      approved: requests.filter((r) => r.status === 'aprobata').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      if (q) {
        const fullName =
          `${req.studentSnapshot.lastName} ${req.studentSnapshot.firstName}`.toLowerCase();
        return (
          fullName.includes(q) ||
          req.studentEmail.toLowerCase().includes(q) ||
          (req.registrationNumber || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [requests, statusFilter, searchQuery]);

  const handleMarkInProgress = async () => {
    if (!selectedRequest || !user) return;
    setProcessing(true);
    setError(null);
    try {
      await markRequestInProgressDoc(selectedRequest.id, user.displayName);
      setRequests((prev) =>
        prev.map((r) =>
          r.id === selectedRequest.id ? { ...r, status: 'in_lucru' } : r
        )
      );
      setFeedback('Cerere preluată în lucru.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la actualizare.');
    } finally {
      setProcessing(false);
    }
  };

  const handleForwardToDean = async () => {
    if (!selectedRequest || !settings || !user) return;
    if (!regNumber.trim()) {
      setError('Introduceți numărul de înregistrare.');
      return;
    }
    setProcessing(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await forwardRequestToDeanDoc({
        request: selectedRequest,
        registrationNumber: regNumber,
        issuedAt,
        applyOfficialStamp,
        signatureMode,
        secretaryName: user.displayName,
        settings,
      });

      const updatedReq: CertificateRequest = {
        ...selectedRequest,
        status: 'la_decan',
        signatureMode,
        registrationNumber: regNumber.trim(),
        issuedAt,
        applyDigitalSignature: false,
        applyOfficialStamp,
        processedBy: user.id,
        processedByName: user.displayName,
      };

      const nextPending = requests.find(
        (r) =>
          r.id !== updatedReq.id &&
          (r.status === 'in_asteptare' || r.status === 'in_lucru')
      );

      setRequests((prev) =>
        prev.map((r) => (r.id === updatedReq.id ? updatedReq : r))
      );
      setSettings((prev) =>
        prev ? { ...prev, nextSequenceNumber: res.nextSequenceNumber } : prev
      );
      if (nextPending) {
        setSelectedId(nextPending.id);
      }
      setFeedback(
        `Adeverința Nr. ${updatedReq.registrationNumber} a fost trimisă la Decan (${settings.signatoryName}) în sistem ${
          signatureMode === 'olografa' ? 'olograf' : 'electronic'
        }.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la trimiterea către Decan.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadBlankForWetInk = async () => {
    if (!selectedRequest || !templates || !settings) return;
    await downloadCertificatePdf(
      {
        profile: selectedRequest.studentSnapshot,
        studentEmail: selectedRequest.studentEmail,
        typeId: selectedRequest.typeId,
        purpose: selectedRequest.purpose,
        destinationInstitution: selectedRequest.destinationInstitution,
        academicYear: selectedRequest.academicYear,
        studyForm: selectedRequest.studyForm,
        includeAddress: selectedRequest.includeAddress,
        template: templates[selectedRequest.typeId],
        settings,
        registrationNumber: regNumber.trim() || selectedRequest.registrationNumber,
        issuedAt,
        applyDigitalSignature: false,
        applyOfficialStamp: false,
        signatureMode: 'olografa',
        blankForWetInk: true,
        isApproved: false,
      },
      `adeverinta-pt-semnare-olografa-${regNumber.trim() || selectedRequest.id}.pdf`
    );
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
      setFeedback('Exemplarul scanat a fost pregătit pentru atașare.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nu s-a putut procesa fișierul scanat.'
      );
    }
  };

  const handleFinalizeHolographicPhysical = async () => {
    if (!selectedRequest || !templates || !settings || !user) return;
    if (!regNumber.trim()) {
      setError('Introduceți numărul de înregistrare.');
      return;
    }
    setProcessing(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await finalizeHolographicFromSecretariatDoc({
        request: selectedRequest,
        registrationNumber: regNumber,
        issuedAt,
        applyOfficialStamp,
        applyHolographicGraphic: false,
        signedScanDataUrl: holographicScanDataUrl,
        secretaryName: user.displayName,
        template: templates[selectedRequest.typeId],
        settings,
      });

      const updatedReq: CertificateRequest = {
        ...selectedRequest,
        status: 'aprobata',
        signatureMode: 'olografa',
        signedScanDataUrl: holographicScanDataUrl,
        registrationNumber: regNumber.trim(),
        issuedAt,
        verificationCode: res.verificationCode,
        applyDigitalSignature: false,
        applyOfficialStamp,
        processedBy: user.id,
        processedByName: user.displayName,
        signedBy: user.id,
        signedByName: settings.signatoryName,
        signedAt: new Date().toISOString(),
      };

      setRequests((prev) =>
        prev.map((r) => (r.id === updatedReq.id ? updatedReq : r))
      );
      setSettings((prev) =>
        prev ? { ...prev, nextSequenceNumber: res.nextSequenceNumber } : prev
      );
      setFeedback(
        `Adeverința Nr. ${updatedReq.registrationNumber} a fost finalizată prin semnare olografă.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Eroare la finalizarea olografă.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest || !user) return;
    if (rejectionReason.trim().length < 8) {
      setError('Introduceți motivul respingerii (minim 8 caractere).');
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      await rejectRequestDoc(
        selectedRequest.id,
        rejectionReason.trim(),
        user.displayName
      );
      setRequests((prev) =>
        prev.map((r) =>
          r.id === selectedRequest.id
            ? {
                ...r,
                status: 'respinsa',
                rejectionReason: rejectionReason.trim(),
              }
            : r
        )
      );
      setRejectingMode(false);
      setFeedback('Cerere respinsă.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la respingere.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadExisting = async (req: CertificateRequest) => {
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

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-xl font-bold text-slate-900">Solicitări adeverințe</h1>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              templates && exportRegistryCsv(filteredRequests, templates)
            }
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Quiet 4-KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Astăzi</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {kpis.newToday}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">În așteptare</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {kpis.pending}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">La Decan</p>
          <p className="text-2xl font-bold text-[#1E3A5F] tabular-nums mt-1">
            {kpis.atDean}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-500">Semnate</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {kpis.approved}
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

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Caută după nume student, email sau număr..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | RequestStatus)
          }
          className="px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
        >
          <option value="all">Toate statusurile</option>
          <option value="in_asteptare">{STATUS_LABELS.in_asteptare}</option>
          <option value="in_lucru">{STATUS_LABELS.in_lucru}</option>
          <option value="la_decan">{STATUS_LABELS.la_decan}</option>
          <option value="aprobata">{STATUS_LABELS.aprobata}</option>
          <option value="respinsa">{STATUS_LABELS.respinsa}</option>
        </select>
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Queue */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Se încarcă...
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Nu există cereri pentru filtrul curent.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[700px] overflow-y-auto">
              {filteredRequests.map((req) => {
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
                        {templates?.[req.typeId]?.label || req.typeId} ·{' '}
                        {req.signatureMode === 'olografa'
                          ? 'Olografă'
                          : 'Electronică'}
                      </span>
                      <span className="tabular-nums shrink-0 ml-2">
                        {formatRomanianDate(req.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Quick Approval */}
        <section className="lg:col-span-7 space-y-6">
          {!selectedRequest || !templates || !settings ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Selectați o cerere din listă.
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {selectedRequest.studentSnapshot.lastName.toUpperCase()}{' '}
                      {selectedRequest.studentSnapshot.fatherInitial}.{' '}
                      {selectedRequest.studentSnapshot.firstName}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Anul {selectedRequest.studentSnapshot.studyYear} ·{' '}
                      {selectedRequest.studentSnapshot.specialization}
                    </p>
                  </div>
                  <StatusIndicator status={selectedRequest.status} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nr. înregistrare
                    </label>
                    <input
                      type="text"
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Data emiterii
                    </label>
                    <input
                      type="date"
                      value={issuedAt}
                      onChange={(e) => setIssuedAt(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs">
                      <button
                        type="button"
                        disabled={selectedRequest.status === 'aprobata'}
                        onClick={() => setSignatureMode('electronica')}
                        className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer disabled:cursor-default ${
                          signatureMode === 'electronica'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Sistem Electronic
                      </button>
                      <button
                        type="button"
                        disabled={selectedRequest.status === 'aprobata'}
                        onClick={() => setSignatureMode('olografa')}
                        className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer disabled:cursor-default ${
                          signatureMode === 'olografa'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Sistem Olograf (fizic)
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applyOfficialStamp}
                        onChange={(e) =>
                          setApplyOfficialStamp(e.target.checked)
                        }
                        className="rounded border-slate-300 text-[#1E3A5F]"
                      />
                      <span>Ștampilă oficială</span>
                    </label>
                  </div>

                  {selectedRequest.status !== 'aprobata' &&
                    signatureMode === 'olografa' && (
                      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                        <p className="text-xs text-slate-600">
                          Flux olograf: tipăriți PDF-ul curat pentru semnare fizică la Decan sau atașați exemplarul deja semnat și ștampilat.
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleDownloadBlankForWetInk()}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>PDF pt. semnare olografă</span>
                          </button>

                          <label className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {holographicScanDataUrl
                                ? 'Scan atașat (schimbă)'
                                : 'Încarcă scan semnat'}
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

                          <button
                            type="button"
                            disabled={processing}
                            onClick={() =>
                              void handleFinalizeHolographicPhysical()
                            }
                            className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Confirmă semnată olograf</span>
                          </button>
                        </div>
                      </div>
                    )}
                </div>

                {!rejectingMode ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      {selectedRequest.status === 'in_asteptare' && (
                        <button
                          type="button"
                          disabled={processing}
                          onClick={() => void handleMarkInProgress()}
                          className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          În lucru
                        </button>
                      )}
                      {selectedRequest.status !== 'aprobata' && (
                        <button
                          type="button"
                          disabled={processing}
                          onClick={() => setRejectingMode(true)}
                          className="px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Respinge</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedRequest.status === 'aprobata' ? (
                        <>
                          {selectedRequest.signedScanDataUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadScan(selectedRequest)
                              }
                              className="px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Download
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                              <span>Exemplar scanat</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void handleDownloadExisting(selectedRequest)
                            }
                            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] rounded-lg inline-flex items-center gap-2 cursor-pointer"
                          >
                            <Download className="w-4 h-4" aria-hidden="true" />
                            <span>Descarcă PDF</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={processing}
                          onClick={() => void handleForwardToDean()}
                          className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 rounded-lg inline-flex items-center gap-2 cursor-pointer"
                        >
                          <CheckCircle2
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                          <span>
                            {selectedRequest.status === 'la_decan'
                              ? 'Actualizează & retrimite la Decan'
                              : signatureMode === 'olografa'
                              ? 'Trimite la Decan (olografă)'
                              : 'Trimite la Decan (electronic)'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg space-y-3">
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Motivul respingerii (vizibil studentului)..."
                      className="w-full px-3 py-2 text-sm bg-white border border-red-200 rounded-lg"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRejectingMode(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                      >
                        Anulează
                      </button>
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => void handleReject()}
                        className="px-4 py-1.5 text-xs font-medium text-white bg-red-700 rounded-lg cursor-pointer"
                      >
                        Confirmă respingerea
                      </button>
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
                registrationNumber={regNumber}
                issuedAt={issuedAt}
                verificationCode={selectedRequest.verificationCode}
                applyDigitalSignature={
                  selectedRequest.status === 'aprobata'
                    ? selectedRequest.applyDigitalSignature
                    : signatureMode === 'electronica'
                }
                applyOfficialStamp={applyOfficialStamp}
                signatureMode={signatureMode}
                isApproved={selectedRequest.status === 'aprobata'}
                previewApprovals={selectedRequest.status !== 'aprobata'}
                compact
              />
            </>
          )}
        </section>
      </div>
    </main>
  );
}
