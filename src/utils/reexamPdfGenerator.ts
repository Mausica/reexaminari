import fontkit from '@pdf-lib/fontkit';
import {
  PDFDocument,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from 'pdf-lib';
import {
  documentDiscipline,
  documentFootnote,
  documentIntro,
  documentSteps,
} from '../shared/reexamDocument.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type { ReexaminationReport } from '../shared/types.ts';

interface FontBundle {
  serifRegular: ArrayBuffer;
  serifBold: ArrayBuffer;
}

interface CrestShape {
  path: string;
  color: RGB;
}

/** The viewBox of the crest file. */
const CREST = { width: 595.68, height: 693.36 };

let cachedFonts: FontBundle | null = null;
let cachedCrest: CrestShape[] | null = null;

async function loadFonts(): Promise<FontBundle> {
  if (cachedFonts) return cachedFonts;
  const fetchBuf = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Nu s-a putut încărca fontul: ${url}`);
    return res.arrayBuffer();
  };
  const [serifRegular, serifBold] = await Promise.all([
    fetchBuf('/fonts/LiberationSerif-Regular.ttf'),
    fetchBuf('/fonts/LiberationSerif-Bold.ttf'),
  ]);
  cachedFonts = { serifRegular, serifBold };
  return cachedFonts;
}

/** The crest as shapes, so it stays sharp in the PDF at any size. */
async function loadCrest(): Promise<CrestShape[]> {
  if (cachedCrest) return cachedCrest;
  try {
    const res = await fetch('/assets/stema-afahc.svg');
    if (!res.ok) return [];
    const svg = await res.text();
    cachedCrest = [...svg.matchAll(/fill="#(\w{6})" d="([^"]+)"/g)].map(
      ([, hex, path]) => {
        const [r, g, b] = [0, 2, 4].map(
          (i) => parseInt(hex.slice(i, i + 2), 16) / 255
        );
        return { path, color: rgb(r, g, b) };
      }
    );
    return cachedCrest;
  } catch {
    return [];
  }
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  firstIndent = 0
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    const room = lines.length === 0 ? maxWidth - firstIndent : maxWidth;
    if (font.widthOfTextAtSize(candidate, size) <= room) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCenteredAt(
  page: PDFPage,
  text: string,
  cx: number,
  y: number,
  font: PDFFont,
  size: number,
  color = rgb(0.06, 0.09, 0.14)
) {
  const w = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: cx - w / 2, y, size, font, color });
}

export async function generateReexamPdfBytes(
  report: ReexaminationReport
): Promise<Uint8Array> {
  const fonts = await loadFonts();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  const serifRegular = await doc.embedFont(fonts.serifRegular);
  const serifBold = await doc.embedFont(fonts.serifBold);

  const ink = rgb(0.07, 0.09, 0.14);
  const muted = rgb(0.38, 0.41, 0.46);
  const hairline = rgb(0.8, 0.82, 0.85);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 46;
  // The text column, a little inside the letterhead margin.
  const bodyX = 62;
  const bodyWidth = pageWidth - bodyX * 2;
  const bottom = 62;

  let page = doc.addPage([pageWidth, pageHeight]);

  const annex = 'Anexa nr. 1';
  page.drawText(annex, {
    x: pageWidth - bodyX - serifRegular.widthOfTextAtSize(annex, 10),
    y: 788,
    size: 10,
    font: serifRegular,
    color: ink,
  });

  // Top-left official MApN/AFAHC letterhead
  const leftCx = marginX + 118;
  let y = 788;
  drawCenteredAt(page, 'R O M Â N I A', leftCx, y, serifBold, 9.5, ink);
  y -= 12;
  drawCenteredAt(
    page,
    'MINISTERUL APĂRĂRII NAȚIONALE',
    leftCx,
    y,
    serifBold,
    8.8,
    ink
  );

  const crest = await loadCrest();
  if (crest.length > 0) {
    const height = 44;
    const scale = height / CREST.height;
    for (const { path, color } of crest) {
      page.drawSvgPath(path, {
        x: leftCx - (CREST.width * scale) / 2,
        y: y - 7,
        scale,
        color,
      });
    }
    y -= height + 19;
  } else {
    y -= 14;
  }

  drawCenteredAt(
    page,
    'ACADEMIA FORȚELOR AERIENE „HENRI COANDĂ”',
    leftCx,
    y,
    serifBold,
    8.2,
    ink
  );
  y -= 11;
  drawCenteredAt(
    page,
    'FACULTATEA DE SISTEME ȘI SECURITATE AERIANĂ',
    leftCx,
    y,
    serifBold,
    7.8,
    ink
  );
  y -= 13;
  drawCenteredAt(
    page,
    `Nr. ${report.registrationNumber || '_______'} din ${formatRomanianDate(report.createdAt)}`,
    leftCx,
    y,
    serifBold,
    9.2,
    ink
  );
  y -= 11;
  drawCenteredAt(page, 'Brașov', leftCx, y, serifBold, 9.2, ink);

  /** Draws wrapped text at the current height and moves below it. */
  const write = (
    text: string,
    {
      x = bodyX,
      width = bodyWidth,
      size = 12,
      leading = 18,
      font = serifRegular,
      color = ink,
      firstIndent = 0,
    } = {}
  ) => {
    const lines = wrapText(text, font, size, width, firstIndent);
    lines.forEach((line, i) => {
      if (y < bottom) {
        page = doc.addPage([pageWidth, pageHeight]);
        y = 770;
      }
      page.drawText(line, {
        x: i === 0 ? x + firstIndent : x,
        y,
        size,
        font,
        color,
      });
      y -= leading;
    });
  };

  y = Math.min(y - 44, 620);
  drawCenteredAt(page, 'RAPORT', pageWidth / 2, y, serifBold, 15, ink);
  y -= 34;

  write(documentIntro(report), { firstIndent: 28 });
  y -= 6;

  report.disciplines.forEach((d, i) => {
    const top = y;
    const target = page;
    write(`${documentDiscipline(d, report.examDateMeaning)}${
      i === report.disciplines.length - 1 ? '.' : ';'
    }`, { x: bodyX + 46, width: bodyWidth - 46 });
    target.drawText(`${i + 1}.`, {
      x: bodyX + 28,
      y: top,
      size: 12,
      font: serifRegular,
      color: ink,
    });
    y -= 3;
  });
  y -= 7;

  write(report.studentDeclarationText, { firstIndent: 28 });
  y -= 16;

  // The electronic trail stands in for the signatures.
  const cols = { name: bodyX + 66, decision: bodyX + 285 };
  const nameWidth = cols.decision - cols.name - 10;
  const steps = documentSteps(report.auditTrail);
  if (steps.length > 0) {
    if (y < bottom + 70) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = 770;
    }
    write('Circuitul electronic al documentului', { font: serifBold, size: 11 });
    y += 6;
  }
  for (const step of steps) {
    const names = wrapText(step.name, serifRegular, 11, nameWidth);
    const small = [step.subject, step.proof, step.comment && `„${step.comment}”`]
      .filter((t): t is string => Boolean(t))
      .flatMap((t) =>
        wrapText(t, serifRegular, 9, pageWidth - bodyX - cols.name)
      );
    const height = names.length * 14 + small.length * 11.5 + 13;
    if (y - height < bottom) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = 784;
    }
    page.drawLine({
      start: { x: bodyX, y },
      end: { x: pageWidth - bodyX, y },
      thickness: 0.5,
      color: hairline,
    });
    y -= 15;
    const row = { y, size: 11, font: serifRegular, color: ink };
    page.drawText(step.role, { ...row, x: bodyX });
    page.drawText(step.decision, { ...row, x: cols.decision });
    page.drawText(step.when, {
      ...row,
      x: pageWidth - bodyX - serifRegular.widthOfTextAtSize(step.when, 11),
    });
    for (const line of names) {
      page.drawText(line, { ...row, x: cols.name, y });
      y -= 14;
    }
    y += 1;
    for (const line of small) {
      page.drawText(line, {
        x: cols.name,
        y,
        size: 9,
        font: serifRegular,
        color: muted,
      });
      y -= 11.5;
    }
    y += 1;
  }

  // Always at the foot of the last page.
  wrapText(
    documentFootnote(report.councilResolutionNumber),
    serifRegular,
    8.5,
    bodyWidth
  ).forEach((line, i) => {
    page.drawText(line, {
      x: bodyX,
      y: 46 - i * 10.5,
      size: 8.5,
      font: serifRegular,
      color: muted,
    });
  });

  const pages = doc.getPages();
  if (pages.length > 1) {
    pages.forEach((p, i) => {
      drawCenteredAt(p, `${i + 1} din ${pages.length}`, pageWidth / 2, 22, serifRegular, 9, muted);
    });
  }

  return doc.save();
}

export async function downloadReexamPdf(
  report: ReexaminationReport,
  fileName?: string
): Promise<void> {
  const bytes = await generateReexamPdfBytes(report);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download =
    fileName ||
    `raport-reexaminare-${(report.registrationNumber || report.id).replace(/[\\/]/g, '-')}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
