import {
  documentDiscipline,
  documentFootnote,
  documentIntro,
  documentSteps,
} from '../shared/reexamDocument.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type {
  ReexamAuditEntry,
  ReexamDisciplineItem,
  ReexaminationReport,
} from '../shared/types.ts';
import {
  REEXAM_COUNCIL_RESOLUTION_DEFAULT,
  REEXAM_DECLARATION_TEXT,
} from '../shared/validation.ts';

interface ReexamDocumentPreviewProps {
  studentFullName: string;
  studyYear: ReexaminationReport['studyYear'];
  specialization: string;
  academicYear: string;
  targetSession: string;
  disciplines: ReexamDisciplineItem[];
  auditTrail?: ReexamAuditEntry[];
  registrationNumber?: string;
  createdAt?: string;
  councilResolutionNumber?: string;
  declarationText?: string;
  examDateMeaning?: 'data_notei' | 'data_dorita';
}

/** Mirrors the PDF: plain text and hairlines. Paper stays white in dark mode. */
export function ReexamDocumentPreview({
  disciplines,
  auditTrail = [],
  registrationNumber,
  createdAt,
  councilResolutionNumber = REEXAM_COUNCIL_RESOLUTION_DEFAULT,
  declarationText = REEXAM_DECLARATION_TEXT,
  examDateMeaning = 'data_notei',
  ...person
}: ReexamDocumentPreviewProps) {
  const steps = documentSteps(auditTrail);
  return (
    <div
      className="a4-print-sheet relative bg-white px-[79px] py-14 text-[16px] leading-[1.5] text-[#12171f]"
      style={{ fontFamily: 'var(--font-serif)' }}
    >
      <p className="absolute right-[79px] top-14 text-[13px]">Anexa nr. 1</p>

      {/* Top-Left Official Letterhead */}
      <div className="-ml-5 mb-12 flex justify-start">
        <div className="text-center max-w-[295px] space-y-0.5">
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

      <h2 className="mb-6 text-center text-[20px] font-bold">RAPORT</h2>

      <p className="indent-9">{documentIntro(person)}</p>
      <ol className="my-3 list-decimal space-y-1 pl-15">
        {disciplines.map((d, i) => (
          <li key={`${d.disciplineId}-${i}`}>
            {documentDiscipline(d, examDateMeaning)}
            {i === disciplines.length - 1 ? '.' : ';'}
          </li>
        ))}
      </ol>
      <p className="indent-9">{declarationText}</p>

      {steps.length > 0 && (
        <section className="mt-7 text-[14.5px] leading-snug">
          <h3 className="mb-2 font-bold">Circuitul electronic al documentului</h3>
          {steps.map((step) => (
            <div
              key={step.key}
              className="grid grid-cols-[88px_1fr_110px_auto] border-t border-[#ccd1d9] py-2"
            >
              <span>{step.role}</span>
              <span>{step.name}</span>
              <span>{step.decision}</span>
              <span className="tabular-nums">{step.when}</span>
              <span className="col-span-3 col-start-2 break-words text-[12px] text-[#616975]">
                {step.subject && <span className="block">{step.subject}</span>}
                <span className="block">{step.proof}</span>
                {step.comment && (
                  <span className="block">„{step.comment}”</span>
                )}
              </span>
            </div>
          ))}
        </section>
      )}

      <p className="mt-10 text-[11px] text-[#616975]">
        {documentFootnote(councilResolutionNumber)}
      </p>
    </div>
  );
}
