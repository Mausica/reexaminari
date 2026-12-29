import { formatRomanianDateTime } from './reexamTemplate.ts';
import { formatRomanianDate } from './templateEngine.ts';
import type {
  ReexamAuditEntry,
  ReexamDisciplineItem,
  ReexaminationReport,
} from './types.ts';

/** The words of Anexa nr. 1, shared by the on-screen document and the PDF. */

export function documentIntro(
  r: Pick<
    ReexaminationReport,
    | 'studentFullName'
    | 'studyYear'
    | 'specialization'
    | 'academicYear'
    | 'targetSession'
  >
): string {
  const session = r.targetSession.replace(/^Sesiunea\s+/i, '');
  return `Subsemnatul(a) ${r.studentFullName}, student(ă) înmatriculat(ă) în anul ${r.studyYear}, specializarea „${r.specialization}”, anul universitar ${r.academicYear}, solicit aprobarea reexaminării în vederea măririi notei în cadrul sesiunii ${session}, pentru:`;
}

export function documentDiscipline(
  d: ReexamDisciplineItem,
  examDateMeaning: ReexaminationReport['examDateMeaning']
): string {
  const date = formatRomanianDate(d.examDate);
  return `${d.disciplineName}, titular ${d.titularName}, nota ${d.currentGrade}, ${
    examDateMeaning === 'data_dorita'
      ? `data dorită ${date}`
      : `examen din ${date}`
  }`;
}

export interface DocumentStep {
  key: string;
  role: string;
  name: string;
  decision: string;
  when: string;
  /** Account and step ID: the proof that stands in for a signature. */
  proof: string;
  /** The discipline, when the report has more than one. */
  subject?: string;
  comment?: string;
}

export function documentSteps(trail: ReexamAuditEntry[]): DocumentStep[] {
  const titularSteps = trail.filter((e) => e.stage.startsWith('Aviz titular'));
  return trail.map((e) => {
    const isTitular = e.stage.startsWith('Aviz titular');
    return {
      key: e.stepId,
      role:
        e.action === 'depus'
          ? 'Student'
          : e.action === 'respins_automat'
            ? 'Verificare'
            : isTitular
              ? 'Titular'
              : e.stage.startsWith('Aviz SME')
                ? 'SME'
                : 'Decan',
      name: e.actorName,
      decision:
        e.action === 'depus'
          ? 'Depus'
          : e.decisionLabel.replace(/ favorabil$| \(Nr\. .*\)$/, ''),
      when: formatRomanianDateTime(e.timestamp),
      proof: [e.actorEmail, e.stepId].filter(Boolean).join(', ID '),
      subject:
        isTitular && titularSteps.length > 1
          ? e.stage.split(' · ').slice(1).join(' · ') || undefined
          : undefined,
      comment: e.comment,
    };
  });
}

export function documentFootnote(councilResolutionNumber: string): string {
  return `Art. 40 din Regulament. ${councilResolutionNumber}. Document emis electronic, fără semnătură olografă.`;
}
