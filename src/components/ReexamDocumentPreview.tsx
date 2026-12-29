import { formatRomanianDateTime } from '../shared/reexamTemplate.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type {
  ReexamAuditEntry,
  ReexamDisciplineItem,
  ReexamStatus,
} from '../shared/types.ts';
import {
  REEXAM_COUNCIL_RESOLUTION_DEFAULT,
  REEXAM_DECLARATION_TEXT,
  REEXAM_STATUS_LABELS,
} from '../shared/validation.ts';

interface ReexamDocumentPreviewProps {
  studentFullName: string;
  studentEmail: string;
  studyYear: string;
  specialization: string;
  academicYear: string;
  targetSession: string;
  yearlyCountAtSubmission: number;
  disciplines: ReexamDisciplineItem[];
  auditTrail?: ReexamAuditEntry[];
  registrationNumber?: string;
  createdAt?: string;
  status?: ReexamStatus;
  councilResolutionNumber?: string;
  declarationText?: string;
  examDateMeaning?: 'data_notei' | 'data_dorita';
  compact?: boolean;
}

export function ReexamDocumentPreview({
  studentFullName,
  studentEmail,
  studyYear,
  specialization,
  academicYear,
  targetSession,
  yearlyCountAtSubmission,
  disciplines,
  auditTrail = [],
  registrationNumber,
  createdAt,
  status,
  councilResolutionNumber = REEXAM_COUNCIL_RESOLUTION_DEFAULT,
  declarationText = REEXAM_DECLARATION_TEXT,
  examDateMeaning = 'data_notei',
  compact = false,
}: ReexamDocumentPreviewProps) {
  return (
    <div
      className={`a4-print-sheet bg-white border border-slate-200 shadow-sm text-slate-900 ${
        compact ? 'p-5 sm:p-7' : 'p-7 sm:p-10'
      }`}
      style={{ fontFamily: 'var(--font-serif)' }}
    >
      <p
        className="text-right text-[10.5px] font-semibold text-slate-500 mb-3"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        Anexa nr. 1 (art. 40 din Regulament)
      </p>

      {/* Top-Left Official Letterhead */}
      <div className="flex justify-start mb-6">
        <div className="text-center max-w-[295px] space-y-0.5 text-slate-900">
          <p className="text-[10.5px] font-bold tracking-[0.24em]">ROMÂNIA</p>
          <p className="text-[10px] font-bold">MINISTERUL APĂRĂRII NAȚIONALE</p>
          <div className="flex justify-center py-1">
            <img
              src="/assets/aistudio/image_29b72cbc.png"
              alt="Stema Academiei Forțelor Aeriene „Henri Coandă”"
              className="h-12 w-auto object-contain"
            />
          </div>
          <p className="text-[10px] font-bold leading-tight">
            ACADEMIA FORȚELOR AERIENE
          </p>
          <p className="text-[10px] font-bold leading-tight">„HENRI COANDĂ”</p>
          <p className="text-[9px] font-bold leading-tight">
            FACULTATEA DE SISTEME ȘI SECURITATE AERIANĂ
          </p>
          <p className="text-[10.5px] font-bold tabular-nums pt-0.5">
            Nr. {registrationNumber || '_______'} din{' '}
            {formatRomanianDate(createdAt)}
          </p>
          <p className="text-[10.5px] font-bold">Brașov</p>
        </div>
      </div>

      {/* Title */}
      <div className="text-center mb-5">
        <h2 className="text-lg sm:text-xl font-bold tracking-[0.3em] text-[#1E3A5F]">
          RAPORT
        </h2>
      </div>

      {/* Body */}
      <p className="text-[12.5px] sm:text-[13.5px] leading-[1.68] text-justify indent-7 mb-4">
        Subsemnatul(a) <strong>{studentFullName}</strong>,
        student(ă) înmatriculat(ă) în anul <strong>{studyYear}</strong>,
        specializarea <strong>„{specialization}”</strong>, anul universitar{' '}
        <strong className="tabular-nums">{academicYear}</strong>, solicit
        aprobarea reexaminării în vederea măririi notei în cadrul sesiunii{' '}
        <strong>{targetSession}</strong>, pentru următoarele discipline:
      </p>

      {/* Disciplines Table */}
      <div className="overflow-x-auto mb-4">
        <table
          className="w-full text-left border-collapse text-[11px]"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          <thead>
            <tr className="bg-slate-50 text-slate-700 border border-slate-300">
              <th className="py-1.5 px-2 border-r border-slate-300 w-8">Nr.</th>
              <th className="py-1.5 px-2 border-r border-slate-300">
                Disciplina
              </th>
              <th className="py-1.5 px-2 border-r border-slate-300">Titular</th>
              <th className="py-1.5 px-2 border-r border-slate-300 whitespace-nowrap">
                {examDateMeaning === 'data_dorita' ? 'Data dorită' : 'Data exam.'}
              </th>
              <th className="py-1.5 px-2 border-r border-slate-300 text-center">
                Nota
              </th>
              <th className="py-1.5 px-2 whitespace-nowrap">Aviz</th>
            </tr>
          </thead>
          <tbody>
            {disciplines.length === 0 ? (
              <tr className="border border-slate-300 text-slate-400">
                <td colSpan={6} className="py-3 px-2 text-center">
                  Selectați cel puțin o disciplină din formular.
                </td>
              </tr>
            ) : (
              disciplines.map((d, idx) => (
                <tr
                  key={`${d.disciplineId}-${idx}`}
                  className="border border-slate-300 align-top"
                >
                  <td className="py-1.5 px-2 border-r border-slate-300 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-1.5 px-2 border-r border-slate-300 font-medium text-slate-900">
                    {d.disciplineName || (
                      <span className="text-slate-400 italic font-normal">
                        Completați denumirea disciplinei
                      </span>
                    )}
                    {d.titularComment && (
                      <p className="text-[10px] font-normal text-slate-500 mt-0.5">
                        {d.titularComment}
                      </p>
                    )}
                  </td>
                  <td className="py-1.5 px-2 border-r border-slate-300 text-slate-600">
                    <p>
                      {d.titularName || (
                        <span className="text-slate-400 italic">
                          Completați titularul
                        </span>
                      )}
                    </p>
                  </td>
                  <td className="py-1.5 px-2 border-r border-slate-300 tabular-nums whitespace-nowrap">
                    {formatRomanianDate(d.examDate)}
                  </td>
                  <td className="py-1.5 px-2 border-r border-slate-300 text-center font-bold tabular-nums">
                    {d.currentGrade}
                  </td>
                  <td className="py-1.5 px-2 whitespace-nowrap font-semibold">
                    {d.titularDecision === 'aprobat' ? (
                      <span className="text-emerald-700">Avizat</span>
                    ) : d.titularDecision === 'respins' ? (
                      <span className="text-red-700">Respins</span>
                    ) : (
                      <span className="text-slate-400 font-normal">
                        În așteptare
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Explicit Electronic Declaration */}
      <div
        className="border border-slate-200 bg-slate-50 rounded-md px-3 py-2 text-[10px] leading-relaxed text-slate-700 mb-4"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        <strong className="text-slate-900">
          Declarație de asumare a semnăturii electronice simple:
        </strong>{' '}
        {declarationText}
      </div>

      {status && (
        <p
          className="text-[11px] font-bold text-[#1E3A5F] mb-4"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          Rezoluție curentă:{' '}
          {(REEXAM_STATUS_LABELS[status] || status).toUpperCase()}
        </p>
      )}

      {/* Electronic Approval Trail */}
      {auditTrail.length > 0 && (
        <div
          className="mt-5 pt-2"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          <p className="text-[10.5px] font-bold tracking-wide text-[#1E3A5F] border-b border-[#1E3A5F] pb-1 mb-2">
            CIRCUITUL ELECTRONIC AL DOCUMENTULUI
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[10px]">
              <thead>
                <tr className="bg-slate-50 border border-slate-300 text-slate-700">
                  <th className="py-1.5 px-2 border-r border-slate-300">Etapă</th>
                  <th className="py-1.5 px-2 border-r border-slate-300">
                    Nume
                  </th>
                  <th className="py-1.5 px-2 border-r border-slate-300">
                    Decizie
                  </th>
                  <th className="py-1.5 px-2 border-r border-slate-300 whitespace-nowrap">
                    Data / ora
                  </th>
                  <th className="py-1.5 px-2 border-r border-slate-300 whitespace-nowrap">
                    ID etapă
                  </th>
                  <th className="py-1.5 px-2">Observații</th>
                </tr>
              </thead>
              <tbody>
                {auditTrail.map((entry) => (
                  <tr
                    key={entry.stepId}
                    className="border border-slate-300 align-top"
                  >
                    <td className="py-1.5 px-2 border-r border-slate-300 font-semibold text-slate-900">
                      {entry.stage}
                    </td>
                    <td className="py-1.5 px-2 border-r border-slate-300">
                      <p className="text-slate-900">{entry.actorName}</p>
                    </td>
                    <td className="py-1.5 px-2 border-r border-slate-300 font-semibold text-[#1E3A5F]">
                      {entry.decisionLabel}
                    </td>
                    <td className="py-1.5 px-2 border-r border-slate-300 font-mono text-[9.5px] tabular-nums whitespace-nowrap">
                      {formatRomanianDateTime(entry.timestamp)}
                    </td>
                    <td className="py-1.5 px-2 border-r border-slate-300 font-mono text-[9px] text-slate-500 whitespace-nowrap">
                      {entry.stepId}
                    </td>
                    <td className="py-1.5 px-2 text-slate-600">
                      {entry.comment || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p
        className="mt-4 text-[9px] text-slate-500 leading-relaxed"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        Temei normativ intern: {councilResolutionNumber}. Document generat
        electronic fără semnătură scanată lipită pe PDF; dovada autenticității o
        constituie contul instituțional, jurnalul etapelor și arhiva electronică.
      </p>
    </div>
  );
}
