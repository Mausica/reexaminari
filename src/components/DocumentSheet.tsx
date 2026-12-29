import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Printer, ZoomIn, ZoomOut } from 'lucide-react';
import type { ReexaminationReport } from '../shared/types.ts';
import { ReexamDocumentPreview } from './ReexamDocumentPreview.tsx';
import { Button } from './ui.tsx';

const SHEET_WIDTH = 760;

/** The official A4 form. On narrow screens it is scaled to fit, with a zoom. */
export function DocumentSheet({
  printable = false,
  ...preview
}: ComponentProps<typeof ReexamDocumentPreview> & { printable?: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [enlarged, setEnlarged] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) =>
      setFit(Math.min(1, entry.contentRect.width / SHEET_WIDTH))
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div>
      <div className="-ml-5 mb-2 flex">
        {fit < 0.9 && (
          <Button variant="quiet" onClick={() => setEnlarged((v) => !v)}>
            {enlarged ? (
              <ZoomOut className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ZoomIn className="h-5 w-5" aria-hidden="true" />
            )}
            {enlarged ? 'Micșorează' : 'Mărește'}
          </Button>
        )}
        {printable && (
          <Button variant="quiet" onClick={() => window.print()}>
            <Printer className="h-5 w-5" aria-hidden="true" />
            Printează
          </Button>
        )}
      </div>
      <div ref={boxRef} className="a4-zoom overflow-x-auto">
        <div
          className="a4-zoom"
          style={{ width: SHEET_WIDTH, zoom: enlarged ? 1 : fit }}
        >
          <ReexamDocumentPreview {...preview} />
        </div>
      </div>
    </div>
  );
}

export function ReportDocument({ report }: { report: ReexaminationReport }) {
  return (
    <DocumentSheet
      printable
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
    />
  );
}
