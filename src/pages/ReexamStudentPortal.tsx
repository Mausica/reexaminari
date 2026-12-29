import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ReexamDocumentPreview } from '../components/ReexamDocumentPreview.tsx';
import { ReexamFlowStepper } from '../components/ReexamFlowStepper.tsx';
import { ReexamStatusBadge } from '../components/ReexamStatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  createReexamReportDoc,
  DEFAULT_REEXAM_CONFIG,
  fetchReexamConfig,
  fetchReexamDisciplines,
  fetchReexamReports,
} from '../lib/reexamService.ts';
import {
  countUsedReexamQuota,
  REEXAM_SESSIONS,
} from '../shared/reexamTemplate.ts';
import { formatStudentFullName } from '../shared/templateEngine.ts';
import type {
  ReexamConfig,
  ReexamDiscipline,
  ReexamDisciplineItem,
  ReexaminationReport,
} from '../shared/types.ts';
import {
  createReexamReportSchema,
  REEXAM_DECLARATION_TEXT,
  REEXAM_EXAM_DATE_MEANING_LABELS,
  REEXAM_MAX_PER_YEAR,
} from '../shared/validation.ts';
import { downloadReexamPdf } from '../utils/reexamPdfGenerator.ts';

interface DraftDisciplineRow {
  disciplineName: string;
  titularName: string;
  titularEmail: string;
  examDate: string;
  currentGrade: number;
}

function createEmptyDisciplineRow(): DraftDisciplineRow {
  return {
    disciplineName: '',
    titularName: '',
    titularEmail: '',
    examDate: new Date().toISOString().slice(0, 10),
    currentGrade: 7,
  };
}

export function ReexamStudentPortal() {
  const { user } = useAuth();
  const [disciplines, setDisciplines] = useState<ReexamDiscipline[]>([]);
  const [reports, setReports] = useState<ReexaminationReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [config, setConfig] = useState<ReexamConfig>(DEFAULT_REEXAM_CONFIG);
  const academicYear = config.academicYear;
  const [targetSession, setTargetSession] = useState<string>(REEXAM_SESSIONS[0]);
  const [rows, setRows] = useState<DraftDisciplineRow[]>([
    createEmptyDisciplineRow(),
  ]);
  const [studentNotes, setStudentNotes] = useState('');
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [discList, reportList, loadedConfig] = await Promise.all([
        fetchReexamDisciplines(),
        fetchReexamReports('student', user.id),
        fetchReexamConfig(),
      ]);
      setDisciplines(discList);
      setReports(reportList);
      setConfig(loadedConfig);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nu s-au putut încărca datele pentru reexaminare.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const usedQuota = useMemo(() => {
    if (!user) return 0;
    return countUsedReexamQuota(reports, user.id, academicYear);
  }, [reports, user, academicYear]);

  const studentFullName = useMemo(() => {
    if (!user) return '';
    if (user.profile?.lastName && user.profile?.firstName) {
      return formatStudentFullName(user.profile);
    }
    return user.displayName || user.email;
  }, [user]);

  const resolvedDraftItems = useMemo<ReexamDisciplineItem[]>(() => {
    return rows.map((row, idx) => {
      const slug =
        row.disciplineName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 32) || `mat-${idx + 1}`;
      return {
        disciplineId: `custom-${slug}-${idx + 1}`,
        disciplineName: row.disciplineName.trim(),
        titularName: row.titularName.trim(),
        titularEmail: row.titularEmail.trim().toLowerCase(),
        examDate: row.examDate,
        currentGrade: row.currentGrade,
        titularDecision: 'in_asteptare',
      };
    });
  }, [rows]);

  const uniqueTitularNames = useMemo(
    () => Array.from(new Set(disciplines.map((d) => d.titularName))).sort(),
    [disciplines]
  );

  const handleAddRow = () => {
    if (rows.length >= REEXAM_MAX_PER_YEAR) return;
    setRows((prev) => [...prev, createEmptyDisciplineRow()]);
  };

  const handleRemoveRow = (index: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSuccess(null);

    const parsed = createReexamReportSchema.safeParse({
      academicYear,
      targetSession,
      studentDeclarationAccepted: declarationAccepted,
      studentNotes: studentNotes.trim() || undefined,
      disciplines: resolvedDraftItems.map((d) => ({
        disciplineId: d.disciplineId,
        disciplineName: d.disciplineName,
        titularName: d.titularName,
        titularEmail: d.titularEmail,
        examDate: d.examDate,
        currentGrade: d.currentGrade,
      })),
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message || 'Verificați câmpurile raportului.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createReexamReportDoc({
        studentId: user.id,
        studentEmail: user.email,
        studentFullName,
        studyYear: user.profile?.studyYear || 'I',
        specialization:
          user.profile?.specialization || 'Rachete și artilerie antiaeriană',
        academicYear: parsed.data.academicYear,
        targetSession: parsed.data.targetSession,
        studentNotes: parsed.data.studentNotes,
        disciplines: parsed.data.disciplines,
        existingReports: reports,
        councilResolutionNumber: config.councilResolutionNumber,
        examDateMeaning: config.examDateMeaning,
      });

      setReports((prev) => [created, ...prev]);
      setRows([createEmptyDisciplineRow()]);
      setStudentNotes('');
      setDeclarationAccepted(false);

      if (created.status === 'respins_automat') {
        setError(
          `Raportul a fost înregistrat cu statusul „Respins automat” deoarece depășește limita anuală de ${REEXAM_MAX_PER_YEAR} reexaminări (utilizate anterior: ${usedQuota}). Puteți descărca PDF-ul cu justificarea.`
        );
      } else {
        setSuccess(
          'Raportul (Anexa nr. 1) a fost depus electronic și transmis titularului(ilor) de disciplină pentru avizare.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Eroare la transmiterea raportului.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (report: ReexaminationReport) => {
    setDownloadingId(report.id);
    try {
      await downloadReexamPdf(report);
    } finally {
      setDownloadingId(null);
    }
  };

  const willExceed = usedQuota + resolvedDraftItems.length > REEXAM_MAX_PER_YEAR;

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Raport reexaminare (Anexa nr. 1)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Circuit electronic: Student → Titular(i) → SME → Decan · Semnătură
            electronică simplă pe baza contului instituțional
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-right shrink-0 min-w-[200px]">
          <p className="text-[11px] text-slate-500">
            Limită anuală art. 40 ({academicYear})
          </p>
          <p
            className={`text-lg font-bold tabular-nums ${
              usedQuota >= REEXAM_MAX_PER_YEAR
                ? 'text-red-700'
                : 'text-[#1E3A5F]'
            }`}
          >
            {usedQuota} / {REEXAM_MAX_PER_YEAR} utilizate
          </p>
          <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                usedQuota >= REEXAM_MAX_PER_YEAR
                  ? 'bg-red-600'
                  : 'bg-[#1E3A5F]'
              }`}
              style={{
                width: `${Math.min(100, (usedQuota / REEXAM_MAX_PER_YEAR) * 100)}%`,
              }}
            />
          </div>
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

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3.5 flex items-center justify-between gap-3 text-emerald-900 text-sm">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Depunere raport nou
            </h2>
            <p className="text-xs text-slate-500">
              Identitatea este preluată automat din cont:{' '}
              <span className="font-mono text-slate-700">{user?.email}</span>
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 py-8">Se încarcă...</p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Sesiune de reexaminare
                </label>
                <select
                  value={targetSession}
                  onChange={(e) => setTargetSession(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                >
                  {REEXAM_SESSIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    Discipline (completare manuală, max. 3)
                  </span>
                  {rows.length < REEXAM_MAX_PER_YEAR && (
                    <button
                      type="button"
                      onClick={handleAddRow}
                      className="text-xs font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Adaugă disciplină</span>
                    </button>
                  )}
                </div>

                {disciplines.length > 0 && (
                  <>
                    <datalist id="reexam-discipline-suggestions">
                      {disciplines.map((d) => (
                        <option key={d.id} value={d.name} />
                      ))}
                    </datalist>
                    <datalist id="reexam-titular-suggestions">
                      {uniqueTitularNames.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </>
                )}

                {rows.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 border border-slate-200 rounded-lg space-y-3 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#1E3A5F]">
                        Disciplina #{idx + 1}
                      </span>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(idx)}
                          className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                          title="Elimină disciplina"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Denumirea materiei / disciplinei
                      </label>
                      <input
                        type="text"
                        required
                        list="reexam-discipline-suggestions"
                        value={row.disciplineName}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, disciplineName: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="ex. Sisteme de rachete antiaeriene"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Numele și nomenclatura profesorului titular
                      </label>
                      <input
                        type="text"
                        required
                        list="reexam-titular-suggestions"
                        value={row.titularName}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, titularName: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="ex. Conf. univ. dr. ing. Popescu Andrei"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          {REEXAM_EXAM_DATE_MEANING_LABELS[config.examDateMeaning].formLabel}
                        </label>
                        <input
                          type="date"
                          required
                          value={row.examDate}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, examDate: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Nota actuală (5–9)
                        </label>
                        <select
                          value={row.currentGrade}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      currentGrade: Number(e.target.value),
                                    }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg tabular-nums"
                        >
                          {[5, 6, 7, 8, 9].map((grade) => (
                            <option key={grade} value={grade}>
                              {grade}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <p className="text-[10.5px] text-slate-500 leading-snug">
                      {REEXAM_EXAM_DATE_MEANING_LABELS[config.examDateMeaning].description}
                    </p>
                  </div>
                ))}
              </div>

              {willExceed && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  Atenție: cu această selecție depășiți limita anuală de{' '}
                  {REEXAM_MAX_PER_YEAR} reexaminări. Fluxul va înregistra
                  raportul cu statusul <strong>Respins automat</strong>.
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observații (opțional)
                </label>
                <textarea
                  rows={2}
                  value={studentNotes}
                  onChange={(e) => setStudentNotes(e.target.value)}
                  placeholder="Detalii utile pentru titular sau SME"
                  className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 border border-slate-200 bg-slate-50 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  onChange={(e) => setDeclarationAccepted(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#1E3A5F]"
                />
                <span className="text-[11px] leading-relaxed text-slate-700">
                  {REEXAM_DECLARATION_TEXT}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-60 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting ? 'Se înregistrează...' : 'Depune raportul electronic'}
                </span>
              </button>
            </>
          )}
        </form>

        {/* Live Preview */}
        <section className="lg:col-span-7">
          <ReexamDocumentPreview
            studentFullName={studentFullName}
            studentEmail={user?.email || ''}
            studyYear={user?.profile?.studyYear || 'I'}
            specialization={
              user?.profile?.specialization || 'Rachete și artilerie antiaeriană'
            }
            academicYear={academicYear}
            targetSession={targetSession}
            yearlyCountAtSubmission={usedQuota}
            disciplines={resolvedDraftItems}
            councilResolutionNumber={config.councilResolutionNumber}
            examDateMeaning={config.examDateMeaning}
            compact
          />
        </section>
      </div>

      {/* Submitted Reports History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">
            Rapoartele mele de reexaminare ({reports.length})
          </h2>
        </div>

        {reports.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nu aveți încă rapoarte de reexaminare depuse.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Nr. / Sesiune</th>
                  <th className="py-3 px-5">Discipline</th>
                  <th className="py-3 px-5 whitespace-nowrap">Etapă curentă</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">
                    Acțiuni
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((report) => {
                  const isExpanded = expandedReportId === report.id;
                  return (
                    <Fragment key={report.id}>
                      <tr className="hover:bg-slate-50/60">
                        <td className="py-4 px-5 align-top">
                          <p className="font-semibold text-slate-900 tabular-nums">
                            {report.registrationNumber
                              ? `Nr. ${report.registrationNumber}`
                              : 'Neînregistrat încă'}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {report.targetSession}
                          </p>
                        </td>
                        <td className="py-4 px-5 align-top">
                          <div className="space-y-1">
                            {report.disciplines.map((d, idx) => (
                              <p key={idx} className="text-xs text-slate-800">
                                {d.disciplineName}{' '}
                                <span className="text-slate-500">
                                  (nota {d.currentGrade} ·{' '}
                                  {d.titularDecision === 'aprobat'
                                    ? 'avizat'
                                    : d.titularDecision === 'respins'
                                      ? 'respins'
                                      : 'în așteptare'}
                                  )
                                </span>
                              </p>
                            ))}
                          </div>
                        </td>
                        <td className="py-4 px-5 align-top whitespace-nowrap">
                          <ReexamStatusBadge status={report.status} />
                          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            {report.auditTrail.length} etape în jurnal
                          </p>
                        </td>
                        <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReportId(isExpanded ? null : report.id)
                              }
                              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              <span>{isExpanded ? 'Ascunde' : 'Stadiu'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingId === report.id}
                              onClick={() => void handleDownloadPdf(report)}
                              className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {downloadingId === report.id ? 'PDF...' : 'Descarcă PDF'}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={4} className="p-4 sm:p-5 space-y-4">
                            <ReexamFlowStepper report={report} />
                            <ReexamDocumentPreview
                              studentFullName={report.studentFullName}
                              studentEmail={report.studentEmail}
                              studyYear={report.studyYear}
                              specialization={report.specialization}
                              academicYear={report.academicYear}
                              targetSession={report.targetSession}
                              yearlyCountAtSubmission={report.yearlyCountAtSubmission}
                              disciplines={report.disciplines}
                              auditTrail={report.auditTrail}
                              registrationNumber={report.registrationNumber}
                              createdAt={report.createdAt}
                              status={report.status}
                              councilResolutionNumber={report.councilResolutionNumber}
                              declarationText={report.studentDeclarationText}
                              examDateMeaning={report.examDateMeaning}
                              compact
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
