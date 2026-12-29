import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Copy,
  Database,
  Download,
  FileText,
  Lock,
  Mail,
  PenTool,
  Plus,
  Presentation,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings2,
  X,
  XCircle,
} from 'lucide-react';
import { ReexamDocumentPreview } from '../components/ReexamDocumentPreview.tsx';
import { ReexamExecutiveOverview } from '../components/ReexamExecutiveOverview.tsx';
import { ReexamFlowStepper } from '../components/ReexamFlowStepper.tsx';
import { ReexamStatusBadge } from '../components/ReexamStatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  decideDeanReexamDoc,
  decideSmeReexamDoc,
  decideTitularReexamDoc,
  DEFAULT_REEXAM_CONFIG,
  fetchReexamConfig,
  fetchReexamDisciplines,
  fetchReexamReports,
  formatReexamAuditDate,
  saveReexamConfig,
  saveReexamDiscipline,
  seedDefaultReexamDisciplines,
} from '../lib/reexamService.ts';
import {
  buildNotificationDraft,
  buildPowerAutomateHtmlTemplate,
  buildReexamRegistryCsv,
  buildTestingReportMarkdown,
  getDaysSinceSubmission,
  isReexamOpenStatus,
} from '../shared/reexamTemplate.ts';
import type {
  ReexamConfig,
  ReexamDiscipline,
  ReexamExamDateMeaning,
  ReexaminationReport,
  StudyYear,
} from '../shared/types.ts';
import {
  REEXAM_EXAM_DATE_MEANING_LABELS,
  REEXAM_STATUS_LABELS,
  reexamConfigSchema,
} from '../shared/validation.ts';
import { downloadReexamPdf } from '../utils/reexamPdfGenerator.ts';

type ConsoleTab =
  | 'prezentare'
  | 'titular'
  | 'sme'
  | 'decan'
  | 'registru'
  | 'catalog'
  | 'config'
  | 'html';

const SPECIALIZATIONS = [
  'Rachete și artilerie antiaeriană',
  'Radiolocație și sisteme de supraveghere',
  'Război electronic în aviație și apărare antiaeriană',
] as const;

const STUDY_YEARS: StudyYear[] = ['I', 'II', 'III', 'IV'];

const READINESS_STORAGE_KEY = 'fssa_reexam_readiness_v1';

const READINESS_ITEMS = [
  {
    id: 'f0_env',
    phase: 'Faza 0',
    label: 'Mediu Power Platform „FSSA-Test” și site SharePoint de test',
  },
  {
    id: 'f0_dlp',
    phase: 'Faza 0',
    label: 'Politici DLP (Forms, SharePoint, OneDrive, Approvals, Outlook în „Business”)',
  },
  {
    id: 'f0_svc',
    phase: 'Faza 0',
    label: 'Cont de serviciu licențiat (ex. flux.fssa@afahc.ro) cu MFA',
  },
  {
    id: 'f0_mfa',
    phase: 'Faza 0',
    label: 'MFA obligatoriu activat pentru studenți (Conditional Access)',
  },
  {
    id: 'f0_audit',
    phase: 'Faza 0',
    label: 'Jurnal de audit verificat în Microsoft Purview + etichetă retenție record',
  },
  {
    id: 'f0_accounts',
    phase: 'Faza 0',
    label: 'Conturi de test separate pentru studenți fictivi, titulari, SME și Decan',
  },
  {
    id: 'f0b_sec',
    phase: 'Faza 0b',
    label: 'Aviz responsabil de securitate (prelucrare date conform regulilor MaPN)',
  },
  {
    id: 'f0b_sme',
    phase: 'Faza 0b',
    label: 'Clarificare SME: cine avizează, registru și semnificația „data examenului”',
  },
  {
    id: 'f3_cf',
    phase: 'Faza 3',
    label: 'Aviz juridic și adoptarea Hotărârii Consiliului Facultății FSSA',
  },
] as const;

function hasDiacriticsOrSpecial(text?: string): boolean {
  if (!text) return false;
  return /[ăâîșțĂÂÎȘȚ„”"';&<>()]/.test(text);
}

function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ReexamWorkflowConsole() {
  const { user } = useAuth();
  const isDean = user?.role === 'dean';

  const [tab, setTab] = useState<ConsoleTab>(isDean ? 'decan' : 'prezentare');
  const [reports, setReports] = useState<ReexaminationReport[]>([]);
  const [disciplines, setDisciplines] = useState<ReexamDiscipline[]>([]);
  const [config, setConfig] = useState<ReexamConfig>(DEFAULT_REEXAM_CONFIG);
  const [configDraft, setConfigDraft] = useState<ReexamConfig>(DEFAULT_REEXAM_CONFIG);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [registrySearch, setRegistrySearch] = useState('');
  const [registryStatusFilter, setRegistryStatusFilter] = useState<string>('all');

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Per-discipline titular comments keyed by `${reportId}:${index}`
  const [titularComments, setTitularComments] = useState<Record<string, string>>(
    {}
  );
  // SME controls
  const [smeRegNumber, setSmeRegNumber] = useState('');
  const [smeComment, setSmeComment] = useState('');
  // Dean controls
  const [deanComment, setDeanComment] = useState('');

  // Add discipline form
  const [discCode, setDiscCode] = useState('');
  const [discName, setDiscName] = useState('');
  const [discYear, setDiscYear] = useState<StudyYear>('I');
  const [discSemester, setDiscSemester] = useState<'I' | 'II'>('I');
  const [discSpec, setDiscSpec] = useState<string>(SPECIALIZATIONS[0]);
  const [discTitularName, setDiscTitularName] = useState('');
  const [discTitularEmail, setDiscTitularEmail] = useState('');

  const [copiedHtml, setCopiedHtml] = useState(false);
  const [copiedNotif, setCopiedNotif] = useState(false);

  const [readinessDone, setReadinessDone] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(READINESS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const toggleReadiness = (id: string) => {
    setReadinessDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(READINESS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const htmlTemplate = useMemo(
    () =>
      buildPowerAutomateHtmlTemplate({
        councilResolutionNumber: config.councilResolutionNumber,
        examDateMeaning: config.examDateMeaning,
        serviceAccountEmail: config.serviceAccountEmail,
      }),
    [config.councilResolutionNumber, config.examDateMeaning, config.serviceAccountEmail]
  );

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [reportList, discList, loadedConfig] = await Promise.all([
        fetchReexamReports(user.role, user.id),
        fetchReexamDisciplines(),
        fetchReexamConfig(),
      ]);
      setReports(reportList);
      setDisciplines(discList);
      setConfig(loadedConfig);
      setConfigDraft(loadedConfig);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nu s-au putut încărca rapoartele de reexaminare.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const titularQueue = useMemo(
    () => reports.filter((r) => r.status === 'la_titular'),
    [reports]
  );
  const smeQueue = useMemo(
    () => reports.filter((r) => r.status === 'la_sme'),
    [reports]
  );
  const deanQueue = useMemo(
    () => reports.filter((r) => r.status === 'la_decan'),
    [reports]
  );

  const atRiskReports = useMemo(
    () =>
      reports.filter(
        (r) =>
          isReexamOpenStatus(r.status) &&
          getDaysSinceSubmission(r.createdAt) >= config.slaWarningDays
      ),
    [reports, config.slaWarningDays]
  );

  const visibleList = useMemo(() => {
    if (tab === 'titular') return titularQueue;
    if (tab === 'sme') return smeQueue;
    if (tab === 'decan') return deanQueue;
    if (tab === 'registru') {
      const q = registrySearch.trim().toLowerCase();
      return reports.filter((r) => {
        if (registryStatusFilter !== 'all' && r.status !== registryStatusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          r.studentFullName.toLowerCase().includes(q) ||
          r.studentEmail.toLowerCase().includes(q) ||
          (r.registrationNumber || '').toLowerCase().includes(q) ||
          r.targetSession.toLowerCase().includes(q) ||
          r.disciplines.some((d) => d.disciplineName.toLowerCase().includes(q))
        );
      });
    }
    return reports;
  }, [tab, titularQueue, smeQueue, deanQueue, reports, registrySearch, registryStatusFilter]);

  const selectedReport = useMemo(() => {
    if (!visibleList.length) return null;
    return visibleList.find((r) => r.id === selectedId) || visibleList[0];
  }, [visibleList, selectedId]);

  const notificationDraft = useMemo(() => {
    if (!selectedReport) return null;
    return buildNotificationDraft(selectedReport, {
      smeApproverEmail: config.smeApproverEmail,
      deanApproverEmail: config.deanApproverEmail,
    });
  }, [selectedReport, config.smeApproverEmail, config.deanApproverEmail]);

  useEffect(() => {
    if (!selectedReport) {
      setSmeRegNumber('');
      setSmeComment('');
      setDeanComment('');
      return;
    }
    const nextSeq = 100 + reports.length + 1;
    setSmeRegNumber(selectedReport.registrationNumber || `R-${nextSeq}/FSSA`);
    setSmeComment(selectedReport.smeComment || '');
    setDeanComment(selectedReport.deanComment || '');
  }, [selectedReport?.id, reports.length]);

  const scenarioChecks = useMemo(() => {
    const scenario1 = reports.some(
      (r) => r.disciplines.length === 1 && r.status === 'aprobat'
    );
    const scenario2 = reports.some((r) => {
      if (r.disciplines.length < 3) return false;
      const keys = new Set(
        r.disciplines.map((d) =>
          (d.titularEmail || d.titularName).trim().toLowerCase()
        )
      );
      return keys.size >= 3;
    });
    const scenario3 = reports.some((r) => {
      if (r.disciplines.length < 2) return false;
      const keys = r.disciplines.map((d) =>
        (d.titularEmail || d.titularName).trim().toLowerCase()
      );
      return new Set(keys).size < keys.length;
    });
    const scenario4 = reports.some((r) =>
      r.disciplines.some((d) => d.titularDecision === 'respins')
    );
    const scenario5 = reports.some((r) => r.status === 'respins_automat');
    const scenario6 = reports.some(
      (r) =>
        hasDiacriticsOrSpecial(r.studentNotes) ||
        r.auditTrail.some((e) => hasDiacriticsOrSpecial(e.comment))
    );

    return [
      {
        id: 's1',
        label: '1. O disciplină aprobată',
        detail: 'Un raport cu o singură disciplină parcurge Titular → SME → Decan.',
        done: scenario1,
      },
      {
        id: 's2',
        label: '2. Trei discipline cu titulari diferiți',
        detail: 'Un raport cu 3 discipline și 3 titulari distincți.',
        done: scenario2,
      },
      {
        id: 's3',
        label: '3. Același titular pentru două discipline',
        detail: 'Ex.: RAA-301 și RAA-302 (Conf. univ. dr. ing. Andrei Popescu).',
        done: scenario3,
      },
      {
        id: 's4',
        label: '4. Respingere la titular',
        detail: 'Cel puțin o disciplină respinsă închide raportul ca Respins.',
        done: scenario4,
      },
      {
        id: 's5',
        label: '5. Al 4-lea raport/disciplină în același an',
        detail: 'Depășirea limitei anuale de 3 generează Respins automat.',
        done: scenario5,
      },
      {
        id: 's6',
        label: '6. Comentariu cu diacritice / caractere speciale',
        detail: 'Testați comentarii cu ă â î ș ț, ghilimele sau paranteze în PDF.',
        done: scenario6,
      },
    ];
  }, [reports]);

  const replaceReportInState = (updated: ReexaminationReport) => {
    setReports((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleTitularDecision = async (
    report: ReexaminationReport,
    disciplineIndex: number,
    decision: 'aprobat' | 'respins'
  ) => {
    if (!user) return;
    const disc = report.disciplines[disciplineIndex];
    if (
      config.enforceStrictTitularEmail &&
      disc.titularEmail &&
      user.email.toLowerCase() !== disc.titularEmail.toLowerCase()
    ) {
      setError(
        `Modul strict este activ: doar contul ${disc.titularEmail} poate aviza această disciplină.`
      );
      return;
    }

    const key = `tit-${report.id}-${disciplineIndex}`;
    setBusyKey(key);
    setError(null);
    setSuccess(null);
    try {
      const comment = titularComments[`${report.id}:${disciplineIndex}`] || '';
      const updated = await decideTitularReexamDoc({
        report,
        disciplineIndex,
        decision,
        comment,
        actorName: user.displayName || user.email,
        actorEmail: user.email,
      });
      replaceReportInState(updated);
      setSuccess(
        updated.status === 'la_sme'
          ? 'Toate disciplinele au fost avizate. Raportul a trecut automat la SME.'
          : updated.status === 'respins'
            ? 'Disciplina a fost respinsă, iar raportul a fost închis cu statusul Respins.'
            : 'Avizul titularului a fost consemnat în jurnalul electronic.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Eroare la salvarea avizului titularului.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleSmeDecision = async (
    report: ReexaminationReport,
    decision: 'aprobat' | 'respins'
  ) => {
    if (!user) return;
    setBusyKey(`sme-${report.id}`);
    setError(null);
    setSuccess(null);
    try {
      const updated = await decideSmeReexamDoc({
        report,
        decision,
        registrationNumber: smeRegNumber,
        comment: smeComment,
        actorName: user.displayName || user.email,
        actorEmail: user.email,
      });
      replaceReportInState(updated);
      setSuccess(
        decision === 'aprobat'
          ? `Raportul (Nr. ${updated.registrationNumber}) a fost avizat de SME și trimis la Decan.`
          : 'Raportul a fost respins la etapa SME.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la salvarea avizului SME.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeanDecision = async (
    report: ReexaminationReport,
    decision: 'aprobat' | 'respins'
  ) => {
    if (!user) return;
    setBusyKey(`dean-${report.id}`);
    setError(null);
    setSuccess(null);
    try {
      const updated = await decideDeanReexamDoc({
        report,
        decision,
        comment: deanComment,
        actorName: user.displayName || user.email,
        actorEmail: user.email,
      });
      replaceReportInState(updated);
      setSuccess(
        decision === 'aprobat'
          ? 'Rezoluția favorabilă a Decanului a fost înregistrată. PDF-ul final este disponibil.'
          : 'Rezoluția de respingere a fost consemnată în circuitul electronic.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Eroare la salvarea rezoluției Decanului.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDownload = async (report: ReexaminationReport) => {
    setDownloadingId(report.id);
    setError(null);
    try {
      await downloadReexamPdf(report);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la generarea fișierului PDF.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSeedCatalog = async () => {
    setBusyKey('seed');
    setError(null);
    setSuccess(null);
    try {
      const seeded = await seedDefaultReexamDisciplines();
      setDisciplines(seeded);
      setSuccess('Catalogul de test cu 7 discipline a fost salvat în baza de date.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nu s-a putut inițializa catalogul de test.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddDiscipline = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !discCode.trim() ||
      !discName.trim() ||
      !discTitularName.trim() ||
      !discTitularEmail.trim()
    ) {
      setError('Completați toate câmpurile pentru disciplină.');
      return;
    }
    setBusyKey('add-disc');
    setError(null);
    setSuccess(null);
    try {
      const saved = await saveReexamDiscipline({
        code: discCode,
        name: discName,
        studyYear: discYear,
        semester: discSemester,
        specialization: discSpec,
        titularName: discTitularName,
        titularEmail: discTitularEmail,
        active: true,
      });
      setDisciplines((prev) =>
        [...prev, saved].sort((a, b) => a.code.localeCompare(b.code))
      );
      setDiscCode('');
      setDiscName('');
      setDiscTitularName('');
      setDiscTitularEmail('');
      setSuccess(`Disciplina ${saved.code} a fost adăugată în catalogul închis.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la salvarea disciplinei.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = reexamConfigSchema.safeParse({
      academicYear: configDraft.academicYear,
      councilResolutionNumber: configDraft.councilResolutionNumber,
      examDateMeaning: configDraft.examDateMeaning,
      smeApproverName: configDraft.smeApproverName,
      smeApproverEmail: configDraft.smeApproverEmail,
      deanApproverName: configDraft.deanApproverName,
      deanApproverEmail: configDraft.deanApproverEmail,
      serviceAccountEmail: configDraft.serviceAccountEmail,
      enforceStrictTitularEmail: configDraft.enforceStrictTitularEmail,
      slaWarningDays: Number(configDraft.slaWarningDays),
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message || 'Verificați câmpurile de configurare.'
      );
      return;
    }

    setBusyKey('save-config');
    try {
      const saved = await saveReexamConfig(parsed.data);
      setConfig(saved);
      setConfigDraft(saved);
      setSuccess('Configurarea pilotului FSSA a fost salvată în baza de date.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nu s-a putut salva configurarea.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(htmlTemplate);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      setError('Nu s-a putut copia șablonul HTML în clipboard.');
    }
  };

  const handleDownloadHtml = () => {
    triggerFileDownload(
      htmlTemplate,
      'Sablon-Anexa1-PowerAutomate-FSSA.html',
      'text/html;charset=utf-8'
    );
  };

  const handleExportCsv = () => {
    const csv = buildReexamRegistryCsv(reports);
    triggerFileDownload(
      csv,
      `Registru-Reexaminari-FSSA-${config.academicYear}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleExportTestReport = () => {
    const md = buildTestingReportMarkdown(reports, scenarioChecks, config);
    triggerFileDownload(
      md,
      `Raport-Testare-FSSA-${config.academicYear}.md`,
      'text/markdown;charset=utf-8'
    );
  };

  const handleCopyNotification = async () => {
    if (!notificationDraft) return;
    try {
      const fullText = `Către: ${notificationDraft.to}\nSubiect: ${notificationDraft.subject}\n\n${notificationDraft.body}`;
      await navigator.clipboard.writeText(fullText);
      setCopiedNotif(true);
      setTimeout(() => setCopiedNotif(false), 2000);
    } catch {
      setError('Nu s-a putut copia textul notificării.');
    }
  };

  const navTabs: Array<{
    id: ConsoleTab;
    label: string;
    count?: number;
    Icon: typeof Clock;
  }> = [
    { id: 'prezentare', label: 'Sinteză Decan', Icon: Presentation },
    { id: 'titular', label: 'Aviz Titular', count: titularQueue.length, Icon: Clock },
    { id: 'sme', label: 'Aviz SME', count: smeQueue.length, Icon: ClipboardCheck },
    { id: 'decan', label: 'Rezoluție Decan', count: deanQueue.length, Icon: PenTool },
    { id: 'registru', label: 'Registru complet', count: reports.length, Icon: FileText },
    { id: 'catalog', label: 'Discipline & Scenarii', count: disciplines.length, Icon: BookOpen },
    { id: 'config', label: 'Configurare', Icon: Settings2 },
    { id: 'html', label: 'Șablon HTML', Icon: Code2 },
  ];

  const isQueueTab =
    tab === 'titular' || tab === 'sme' || tab === 'decan' || tab === 'registru';

  const readinessCompletedCount = READINESS_ITEMS.filter(
    (item) => readinessDone[item.id]
  ).length;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Pilot FSSA · Anexa nr. 1 (art. 40) · {config.academicYear}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1E3A5F] mt-0.5">
            Flux electronic reexaminări
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Circuit impus: Student → Limită 3/an → Titular(i) → SME → Decan → PDF cu „Circuitul electronic al documentului”.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          {reports.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Reîmprospătează
          </button>
        </div>
      </div>

      {/* SLA 30-day alert banner */}
      {atRiskReports.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-300 rounded-md text-xs text-amber-950"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <p className="flex-1">
            <strong>Atenție limită 30 zile (Power Automate):</strong>{' '}
            {atRiskReports.length}{' '}
            {atRiskReports.length === 1
              ? 'raport deschis a atins'
              : 'rapoarte deschise au atins'}{' '}
            pragul de avertizare de {config.slaWarningDays} zile de la depunere.
            Urmăriți aprobările întârziate pentru a evita expirarea fluxului.
          </p>
        </div>
      )}

      {/* Feedback banners */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700"
            aria-label="Închide eroarea"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {success && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1">{success}</span>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="text-emerald-600 hover:text-emerald-800"
            aria-label="Închide mesajul"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-1 border-b border-slate-200">
        {navTabs.map(({ id, label, count, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setSelectedId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-[#1E3A5F] text-[#1E3A5F]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
              {typeof count === 'number' && (
                <span
                  className={`text-[10.5px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                    active
                      ? 'bg-[#1E3A5F]/10 text-[#1E3A5F]'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Executive Overview tab */}
      {tab === 'prezentare' && (
        <ReexamExecutiveOverview
          reports={reports}
          config={config}
          scenariosCompleted={scenarioChecks.filter((s) => s.done).length}
          readinessCompleted={readinessCompletedCount}
          readinessTotal={READINESS_ITEMS.length}
          onJumpToTab={(target) => {
            setTab(target);
            setSelectedId(null);
          }}
        />
      )}

      {/* Queue / Registry view */}
      {isQueueTab && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left list */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-md divide-y divide-slate-200">
            <div className="px-3.5 py-2.5 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {tab === 'titular'
                  ? 'În așteptare la Titular'
                  : tab === 'sme'
                    ? 'În așteptare la SME'
                    : tab === 'decan'
                      ? 'În așteptare la Decan'
                      : 'Arhivă căutabilă'}
              </span>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                {visibleList.length}
              </span>
            </div>

            {tab === 'registru' && (
              <div className="p-2.5 bg-slate-50/40 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={registrySearch}
                    onChange={(e) => setRegistrySearch(e.target.value)}
                    placeholder="Caută nume, nr. înreg., disciplină..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <select
                  value={registryStatusFilter}
                  onChange={(e) => setRegistryStatusFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                >
                  <option value="all">Toate statusurile</option>
                  {Object.entries(REEXAM_STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {loading ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Se încarcă rapoartele...
              </div>
            ) : visibleList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Nu există rapoarte în această etapă.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                {visibleList.map((r) => {
                  const active = selectedReport?.id === r.id;
                  const daysOpen = isReexamOpenStatus(r.status)
                    ? getDaysSinceSubmission(r.createdAt)
                    : 0;
                  const isSlaRisk =
                    isReexamOpenStatus(r.status) &&
                    daysOpen >= config.slaWarningDays;
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(r.id)}
                        className={`w-full text-left px-3.5 py-3 transition-colors ${
                          active
                            ? 'bg-[#1E3A5F]/5 border-l-2 border-l-[#1E3A5F]'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {r.studentFullName}
                          </span>
                          <span className="text-[10.5px] font-mono text-slate-500 shrink-0">
                            {r.registrationNumber || 'Neînreg.'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {r.disciplines.map((d) => d.disciplineName).join(', ')}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <ReexamStatusBadge status={r.status} />
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              isSlaRisk
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-400'
                            }`}
                          >
                            {isSlaRisk
                              ? `${daysOpen}/30 zile`
                              : formatReexamAuditDate(r.createdAt)}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right detail & decision panel */}
          <div className="lg:col-span-8 space-y-4">
            {!selectedReport ? (
              <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-xs text-slate-500">
                Selectați un raport pentru a examina Anexa nr. 1 și a consemna decizia.
              </div>
            ) : (
              <>
                {/* Action card */}
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-sm font-bold text-slate-900">
                          {selectedReport.studentFullName}
                        </h2>
                        <ReexamStatusBadge status={selectedReport.status} />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {selectedReport.studentEmail} · Anul{' '}
                        {selectedReport.studyYear} · {selectedReport.targetSession} ·
                        Cotă utilizată anterior: {selectedReport.yearlyCountAtSubmission}/3
                        {isReexamOpenStatus(selectedReport.status) && (
                          <>
                            {' '}· Deschis de{' '}
                            <span className="font-mono">
                              {getDaysSinceSubmission(selectedReport.createdAt)}/30 zile
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Printează A4
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload(selectedReport)}
                        disabled={downloadingId === selectedReport.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#1E3A5F]/5 border border-[#1E3A5F]/20 rounded-md hover:bg-[#1E3A5F]/10 disabled:opacity-50 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {downloadingId === selectedReport.id
                          ? 'Se generează...'
                          : 'Descarcă PDF'}
                      </button>
                    </div>
                  </div>

                  {/* Live 5-step electronic progress tracker */}
                  <ReexamFlowStepper report={selectedReport} />

                  {/* Stage 1: Titular per-discipline approvals */}
                  {selectedReport.status === 'la_titular' && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Avizul titularilor (fiecare disciplină se avizează individual)
                      </p>
                      <div className="space-y-2.5">
                        {selectedReport.disciplines.map((d, idx) => {
                          const commentKey = `${selectedReport.id}:${idx}`;
                          const isBusy =
                            busyKey === `tit-${selectedReport.id}-${idx}`;
                          const isTitularLocked =
                            config.enforceStrictTitularEmail &&
                            Boolean(d.titularEmail) &&
                            user?.email.toLowerCase() !==
                              d.titularEmail.toLowerCase();
                          return (
                            <div
                              key={`${d.disciplineId}-${idx}`}
                              className="border border-slate-200 rounded-md p-3 bg-slate-50/60 space-y-2"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <p className="text-xs font-semibold text-slate-900">
                                    {idx + 1}. {d.disciplineName} (nota actuală:{' '}
                                    {d.currentGrade})
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    Titular desemnat: {d.titularName}
                                    {d.titularEmail ? ` (${d.titularEmail})` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    d.titularDecision === 'aprobat'
                                      ? 'text-emerald-700'
                                      : d.titularDecision === 'respins'
                                        ? 'text-red-700'
                                        : 'text-amber-700'
                                  }`}
                                >
                                  {d.titularDecision === 'aprobat'
                                    ? 'Avizat favorabil'
                                    : d.titularDecision === 'respins'
                                      ? 'Respins'
                                      : 'În așteptare'}
                                </span>
                              </div>

                              {d.titularDecision === 'in_asteptare' &&
                                (isTitularLocked ? (
                                  <p className="text-[11px] text-amber-800 flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                                    <Lock className="w-3.5 h-3.5 shrink-0" />
                                    Mod strict activ: această disciplină poate fi avizată doar din contul{' '}
                                    <span className="font-mono">{d.titularEmail}</span>.
                                  </p>
                                ) : (
                                  <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                      type="text"
                                      value={titularComments[commentKey] || ''}
                                      onChange={(e) =>
                                        setTitularComments((prev) => ({
                                          ...prev,
                                          [commentKey]: e.target.value,
                                        }))
                                      }
                                      placeholder="Comentariu opțional (acceptă diacritice ă â î ș ț)"
                                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                                    />
                                    <div className="flex gap-2 shrink-0">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleTitularDecision(
                                            selectedReport,
                                            idx,
                                            'aprobat'
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        Avizează
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleTitularDecision(
                                            selectedReport,
                                            idx,
                                            'respins'
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 disabled:opacity-50"
                                      >
                                        <XCircle className="w-3.5 h-3.5" />
                                        Respinge
                                      </button>
                                    </div>
                                  </div>
                                ))}
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Notă audit: decizia se semnează electronic cu contul conectat curent ({user?.email}).
                        {!config.enforceStrictTitularEmail &&
                          ' Modul strict per titular poate fi activat din tabul Configurare.'}
                      </p>
                    </div>
                  )}

                  {/* Stage 2: SME */}
                  {selectedReport.status === 'la_sme' && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Aviz Secția Management Educațional (SME)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Nr. înregistrare
                          </label>
                          <input
                            type="text"
                            value={smeRegNumber}
                            onChange={(e) => setSmeRegNumber(e.target.value)}
                            placeholder="ex. R-101/FSSA"
                            className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Observații SME (opțional)
                          </label>
                          <input
                            type="text"
                            value={smeComment}
                            onChange={(e) => setSmeComment(e.target.value)}
                            placeholder="Verificat conform art. 40, limita anuală respectată."
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyKey === `sme-${selectedReport.id}`}
                          onClick={() =>
                            void handleSmeDecision(selectedReport, 'aprobat')
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162d4a] disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Avizează &amp; trimite la Decan
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `sme-${selectedReport.id}`}
                          onClick={() =>
                            void handleSmeDecision(selectedReport, 'respins')
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Respinge
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Stage 3: Dean */}
                  {selectedReport.status === 'la_decan' && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Rezoluție finală Decan
                      </p>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Observații / rezoluție (opțional)
                        </label>
                        <input
                          type="text"
                          value={deanComment}
                          onChange={(e) => setDeanComment(e.target.value)}
                          placeholder="Se aprobă reexaminarea conform art. 40 din Regulament."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyKey === `dean-${selectedReport.id}`}
                          onClick={() =>
                            void handleDeanDecision(selectedReport, 'aprobat')
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aprobă raportul (semnătură electronică)
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `dean-${selectedReport.id}`}
                          onClick={() =>
                            void handleDeanDecision(selectedReport, 'respins')
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Respinge
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Finalized info */}
                  {(selectedReport.status === 'aprobat' ||
                    selectedReport.status === 'respins' ||
                    selectedReport.status === 'respins_automat') && (
                    <p className="text-xs text-slate-600">
                      Circuit închis. Documentul PDF final include tabelul{' '}
                      <strong>„Circuitul electronic al documentului”</strong> cu ID-uri unice pentru fiecare etapă, fără semnătură scanată lipită pe PDF.
                    </p>
                  )}

                  {/* Notification draft ready for Outlook/Teams */}
                  {notificationDraft && (
                    <div className="border-t border-slate-100 pt-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#1E3A5F]" />
                          Notificare pregătită ({notificationDraft.channelHint})
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyNotification()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            {copiedNotif ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedNotif ? 'Copiat' : 'Copiază text'}
                          </button>
                          {notificationDraft.to && (
                            <a
                              href={`mailto:${encodeURIComponent(notificationDraft.to)}?subject=${encodeURIComponent(notificationDraft.subject)}&body=${encodeURIComponent(notificationDraft.body)}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] bg-[#1E3A5F]/5 border border-[#1E3A5F]/20 rounded hover:bg-[#1E3A5F]/10"
                            >
                              <Mail className="w-3 h-3" />
                              Deschide email
                            </a>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Către:{' '}
                        <span className="font-mono text-slate-700">
                          {notificationDraft.to || '—'}
                        </span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Live Anexa nr. 1 preview */}
                <ReexamDocumentPreview
                  studentFullName={selectedReport.studentFullName}
                  studentEmail={selectedReport.studentEmail}
                  studyYear={selectedReport.studyYear}
                  specialization={selectedReport.specialization}
                  academicYear={selectedReport.academicYear}
                  targetSession={selectedReport.targetSession}
                  yearlyCountAtSubmission={selectedReport.yearlyCountAtSubmission}
                  disciplines={selectedReport.disciplines}
                  auditTrail={selectedReport.auditTrail}
                  registrationNumber={selectedReport.registrationNumber}
                  createdAt={selectedReport.createdAt}
                  status={selectedReport.status}
                  councilResolutionNumber={selectedReport.councilResolutionNumber}
                  declarationText={selectedReport.studentDeclarationText}
                  examDateMeaning={selectedReport.examDateMeaning}
                  compact
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Catalog & 6 Test Scenarios */}
      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Closed disciplines catalog */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Catalog închis de discipline
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    RAA-301 și RAA-302 au același titular pentru testarea scenariului 3.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSeedCatalog()}
                  disabled={busyKey === 'seed'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-[#1E3A5F]/30 rounded-md hover:bg-[#1E3A5F]/5 disabled:opacity-50"
                >
                  <Database className="w-3.5 h-3.5" />
                  {busyKey === 'seed'
                    ? 'Se salvează...'
                    : 'Inițializează catalog test'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 bg-slate-50/40">
                      <th className="py-2 px-3">Cod</th>
                      <th className="py-2 px-3">Disciplină</th>
                      <th className="py-2 px-3">An / Sem.</th>
                      <th className="py-2 px-3">Titular</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {disciplines.map((d) => (
                      <tr key={d.id}>
                        <td className="py-2 px-3 font-mono text-[11px] font-semibold text-[#1E3A5F] whitespace-nowrap">
                          {d.code}
                        </td>
                        <td className="py-2 px-3">
                          <p className="font-medium text-slate-900">{d.name}</p>
                          <p className="text-[10.5px] text-slate-500">
                            {d.specialization}
                          </p>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                          {d.studyYear} / Sem. {d.semester}
                        </td>
                        <td className="py-2 px-3">
                          <p className="text-slate-800">{d.titularName}</p>
                          <p className="text-[10.5px] font-mono text-slate-400">
                            {d.titularEmail}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Add discipline form */}
            <form
              onSubmit={(e) => void handleAddDiscipline(e)}
              className="bg-white border border-slate-200 rounded-md p-4 space-y-3"
            >
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-[#1E3A5F]" />
                Adaugă disciplină în catalog
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={discCode}
                  onChange={(e) => setDiscCode(e.target.value)}
                  placeholder="Cod (ex. RAA-401)"
                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
                <input
                  type="text"
                  value={discName}
                  onChange={(e) => setDiscName(e.target.value)}
                  placeholder="Denumire disciplină"
                  className="sm:col-span-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
                <select
                  value={discYear}
                  onChange={(e) => setDiscYear(e.target.value as StudyYear)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A5F]"
                >
                  {STUDY_YEARS.map((y) => (
                    <option key={y} value={y}>
                      Anul {y}
                    </option>
                  ))}
                </select>
                <select
                  value={discSemester}
                  onChange={(e) =>
                    setDiscSemester(e.target.value as 'I' | 'II')
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A5F]"
                >
                  <option value="I">Semestrul I</option>
                  <option value="II">Semestrul II</option>
                </select>
                <select
                  value={discSpec}
                  onChange={(e) => setDiscSpec(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A5F]"
                >
                  {SPECIALIZATIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={discTitularName}
                  onChange={(e) => setDiscTitularName(e.target.value)}
                  placeholder="Nume titular"
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
                <input
                  type="email"
                  value={discTitularEmail}
                  onChange={(e) => setDiscTitularEmail(e.target.value)}
                  placeholder="Email titular (@afahc.ro)"
                  className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <button
                type="submit"
                disabled={busyKey === 'add-disc'}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162d4a] disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Salvează disciplina
              </button>
            </form>
          </div>

          {/* 6 mandatory test scenarios from Dean's PDF p. 6 */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Cele 6 scenarii obligatorii de testare
                </h2>
                <p className="text-[11px] text-slate-500">
                  Detectate automat din rapoartele salvate în registru.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportTestReport}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#1E3A5F] bg-white border border-[#1E3A5F]/30 rounded hover:bg-[#1E3A5F]/5 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Raport .md
              </button>
            </div>
            <ul className="divide-y divide-slate-100">
              {scenarioChecks.map((sc) => (
                <li key={sc.id} className="px-4 py-3 flex items-start gap-2.5">
                  <span
                    className={`mt-0.5 shrink-0 ${
                      sc.done ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        sc.done ? 'text-emerald-800' : 'text-slate-800'
                      }`}
                    >
                      {sc.label}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {sc.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600">
              Progres:{' '}
              <strong className="font-mono text-[#1E3A5F]">
                {scenarioChecks.filter((s) => s.done).length} / 6
              </strong>{' '}
              scenarii executate. Comparați fiecare PDF descărcat cu modelul Anexa nr. 1.
            </div>
          </div>
        </div>
      )}

      {/* Configurare & Readiness tab (equivalent to SharePoint Configurare list + Faza 0/0b/3 checklist) */}
      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={(e) => void handleSaveConfig(e)}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden"
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                Parametri flux (lista „Configurare”)
              </h2>
              <p className="text-[11px] text-slate-500">
                Salvați în baza de date și folosiți automat în formularul studentului, previzualizare, PDF și șablonul HTML.
              </p>
            </div>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    An universitar activ
                  </label>
                  <input
                    type="text"
                    value={configDraft.academicYear}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        academicYear: e.target.value,
                      }))
                    }
                    placeholder="2026-2027"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Prag avertizare termen 30 zile (Power Automate)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={configDraft.slaWarningDays}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        slaWarningDays: Number(e.target.value),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Referință Hotărâre Consiliul Facultății FSSA
                </label>
                <input
                  type="text"
                  value={configDraft.councilResolutionNumber}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      councilResolutionNumber: e.target.value,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
                  Semnificația câmpului „Data examenului” din Anexa nr. 1 (întrebarea 3 SME)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['data_notei', 'data_dorita'] as ReexamExamDateMeaning[]).map(
                    (mode) => {
                      const selected = configDraft.examDateMeaning === mode;
                      const meta = REEXAM_EXAM_DATE_MEANING_LABELS[mode];
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            setConfigDraft((prev) => ({
                              ...prev,
                              examDateMeaning: mode,
                            }))
                          }
                          className={`text-left p-2.5 rounded-md border transition-colors ${
                            selected
                              ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-900">
                            {meta.short}
                          </p>
                          <p className="text-[10.5px] text-slate-500 mt-0.5">
                            {meta.description}
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Nume avizator SME
                  </label>
                  <input
                    type="text"
                    value={configDraft.smeApproverName}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        smeApproverName: e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Email SME
                  </label>
                  <input
                    type="email"
                    value={configDraft.smeApproverEmail}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        smeApproverEmail: e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Nume Decan
                  </label>
                  <input
                    type="text"
                    value={configDraft.deanApproverName}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        deanApproverName: e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Email Decan
                  </label>
                  <input
                    type="email"
                    value={configDraft.deanApproverEmail}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        deanApproverEmail: e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Cont de serviciu flux (Microsoft 365)
                </label>
                <input
                  type="email"
                  value={configDraft.serviceAccountEmail}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      serviceAccountEmail: e.target.value,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 border border-slate-200 bg-slate-50 rounded-md cursor-pointer">
                <input
                  type="checkbox"
                  checked={configDraft.enforceStrictTitularEmail}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      enforceStrictTitularEmail: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-[#1E3A5F]"
                />
                <span className="text-[11px] text-slate-700 leading-relaxed">
                  <strong>Mod strict: nimeni nu aprobă în numele altcuiva.</strong>{' '}
                  Blochează avizarea titularului dacă emailul conectat nu coincide exact cu emailul titularului din catalog. Lăsați debifat doar pentru testarea rapidă dintr-un singur cont.
                </span>
              </label>

              <button
                type="submit"
                disabled={busyKey === 'save-config'}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162d4a] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {busyKey === 'save-config'
                  ? 'Se salvează...'
                  : 'Salvează configurarea'}
              </button>
            </div>
          </form>

          {/* Governance & M365 Readiness Checklist (PDF p. 6-7) */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                Listă verificare Faza 0 / 0b / 3
              </h2>
              <p className="text-[11px] text-slate-500">
                Pașii externi Microsoft 365 și avizele instituționale din document (salvați local în browser).
              </p>
            </div>
            <ul className="divide-y divide-slate-100">
              {READINESS_ITEMS.map((item) => {
                const checked = Boolean(readinessDone[item.id]);
                return (
                  <li key={item.id}>
                    <label className="flex items-start gap-2.5 px-4 py-2.5 cursor-pointer hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReadiness(item.id)}
                        className="mt-0.5 rounded border-slate-300 text-emerald-700"
                      />
                      <span className="text-xs leading-snug text-slate-700">
                        <span className="text-[10px] font-mono font-semibold text-[#1E3A5F] mr-1.5">
                          {item.phase}
                        </span>
                        <span className={checked ? 'line-through text-slate-400' : ''}>
                          {item.label}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600">
              Pregătire externă:{' '}
              <strong className="font-mono text-[#1E3A5F]">
                {readinessCompletedCount} / {READINESS_ITEMS.length}
              </strong>{' '}
              pași bifați.
            </div>
          </div>
        </div>
      )}

      {/* Power Automate HTML Template tab */}
      {tab === 'html' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Șablon HTML pentru Power Automate → OneDrive PDF
              </h2>
              <p className="text-[11px] text-slate-500">
                Actualizat dinamic din Configurare (Hotărâre CF, „{REEXAM_EXAM_DATE_MEANING_LABELS[config.examDateMeaning].short}”, cont serviciu).
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleCopyHtml()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                {copiedHtml ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedHtml ? 'Copiat' : 'Copiază HTML'}
              </button>
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162d4a]"
              >
                <Download className="w-3.5 h-3.5" />
                Descarcă .html
              </button>
            </div>
          </div>

          <div className="px-4 py-3 bg-amber-50/70 border-b border-amber-200 text-[11.5px] text-amber-900 space-y-1">
            <p className="font-semibold">
              Note operaționale Microsoft 365 (conform documentului FSSA):
            </p>
            <ul className="list-disc list-inside space-y-0.5 text-amber-800">
              <li>
                Un flux Power Automate nu poate rula mai mult de 30 de zile — urmăriți aprobările întârziate.
              </li>
              <li>
                Folosiți contul de serviciu separat (<span className="font-mono">{config.serviceAccountEmail}</span>) și etichetă de retenție de tip <em>record</em> în SharePoint.
              </li>
              <li>
                La popularea variabilelor în flux, scapați caracterele HTML speciale din comentariile cu diacritice sau paranteze.
              </li>
            </ul>
          </div>

          <pre className="p-4 text-[11px] font-mono leading-relaxed text-slate-800 bg-slate-950/5 overflow-x-auto max-h-[540px]">
            <code>{htmlTemplate}</code>
          </pre>
        </div>
      )}
    </main>
  );
}
