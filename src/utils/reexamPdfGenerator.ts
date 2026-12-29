import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { formatRomanianDateTime } from '../shared/reexamTemplate.ts';
import { formatRomanianDate } from '../shared/templateEngine.ts';
import type { ReexaminationReport } from '../shared/types.ts';
import { REEXAM_STATUS_LABELS } from '../shared/validation.ts';

interface FontBundle {
  serifRegular: ArrayBuffer;
  serifBold: ArrayBuffer;
  sansRegular: ArrayBuffer;
  sansBold: ArrayBuffer;
  monoRegular: ArrayBuffer;
}

let cachedFonts: FontBundle | null = null;
let cachedCrestPng: ArrayBuffer | null = null;

async function loadFonts(): Promise<FontBundle> {
  if (cachedFonts) return cachedFonts;
  const fetchBuf = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Nu s-a putut încărca fontul: ${url}`);
    return res.arrayBuffer();
  };
  const [serifRegular, serifBold, sansRegular, sansBold, monoRegular] =
    await Promise.all([
      fetchBuf('/fonts/LiberationSerif-Regular.ttf'),
      fetchBuf('/fonts/LiberationSerif-Bold.ttf'),
      fetchBuf('/fonts/LiberationSans-Regular.ttf'),
      fetchBuf('/fonts/LiberationSans-Bold.ttf'),
      fetchBuf('/fonts/JetBrainsMono-Regular.ttf'),
    ]);
  cachedFonts = { serifRegular, serifBold, sansRegular, sansBold, monoRegular };
  return cachedFonts;
}

async function loadCrestPng(): Promise<ArrayBuffer | null> {
  if (cachedCrestPng) return cachedCrestPng;
  try {
    const res = await fetch('/assets/aistudio/image_29b72cbc.png');
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    cachedCrestPng = bytes;
    return bytes;
  } catch {
    return null;
  }
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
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
  const sansRegular = await doc.embedFont(fonts.sansRegular);
  const sansBold = await doc.embedFont(fonts.sansBold);
  const monoRegular = await doc.embedFont(fonts.monoRegular);

  const ink = rgb(0.07, 0.09, 0.14);
  const muted = rgb(0.36, 0.42, 0.5);
  const navy = rgb(0.12, 0.23, 0.37);
  const borderGray = rgb(0.75, 0.79, 0.85);
  const headerBg = rgb(0.95, 0.96, 0.98);
  const pageBgSoft = rgb(0.97, 0.98, 0.99);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 46;
  const contentWidth = pageWidth - marginX * 2;

  let page = doc.addPage([pageWidth, pageHeight]);

  // Top-right annex marker
  const annexLabel = 'Anexa nr. 1 (art. 40 din Regulament)';
  const annexW = sansBold.widthOfTextAtSize(annexLabel, 8.5);
  page.drawText(annexLabel, {
    x: pageWidth - marginX - annexW,
    y: 804,
    size: 8.5,
    font: sansBold,
    color: muted,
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

  const crestBytes = await loadCrestPng();
  if (crestBytes) {
    try {
      const img = await doc.embedPng(crestBytes);
      const scaled = img.scaleToFit(42, 48);
      page.drawImage(img, {
        x: leftCx - scaled.width / 2,
        y: y - scaled.height - 5,
        width: scaled.width,
        height: scaled.height,
      });
      y -= scaled.height + 15;
    } catch {
      y -= 14;
    }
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

  // Title
  y = Math.min(y - 34, 628);
  drawCenteredAt(page, 'R A P O R T', pageWidth / 2, y, serifBold, 14.5, navy);
  y -= 24;

  // Body paragraph
  const intro = `Subsemnatul(a) ${report.studentFullName}, student(ă) înmatriculat(ă) în anul ${report.studyYear}, specializarea „${report.specialization}”, anul universitar ${report.academicYear}, solicit aprobarea reexaminării în vederea măririi notei în cadrul sesiunii ${report.targetSession}, pentru următoarele discipline:`;
  const introLines = wrapText(intro, serifRegular, 10.5, contentWidth - 18);
  for (let i = 0; i < introLines.length; i += 1) {
    page.drawText(introLines[i], {
      x: i === 0 ? marginX + 18 : marginX,
      y,
      size: 10.5,
      font: serifRegular,
      color: ink,
    });
    y -= 15;
  }

  y -= 8;

  // Disciplines table
  const discCols = [26, 178, 128, 66, 44, 61];
  const discHeaders = [
    'Nr.',
    'Disciplina',
    'Titular',
    report.examDateMeaning === 'data_dorita' ? 'Data dorită' : 'Data exam.',
    'Nota',
    'Aviz',
  ];

  page.drawRectangle({
    x: marginX,
    y: y - 18,
    width: contentWidth,
    height: 18,
    color: headerBg,
    borderColor: borderGray,
    borderWidth: 0.6,
  });

  let colX = marginX;
  for (let i = 0; i < discCols.length; i += 1) {
    page.drawText(discHeaders[i], {
      x: colX + 4,
      y: y - 12.5,
      size: 7.8,
      font: sansBold,
      color: ink,
    });
    colX += discCols[i];
  }
  y -= 18;

  for (let idx = 0; idx < report.disciplines.length; idx += 1) {
    const d = report.disciplines[idx];
    const nameLines = wrapText(d.disciplineName, sansRegular, 8, discCols[1] - 8);
    const titLines = wrapText(d.titularName, sansRegular, 7.5, discCols[2] - 8);
    const rowLines = Math.max(nameLines.length, titLines.length, 1);
    const rowH = Math.max(20, rowLines * 10 + 8);

    page.drawRectangle({
      x: marginX,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      borderColor: borderGray,
      borderWidth: 0.5,
    });

    colX = marginX;
    page.drawText(String(idx + 1), {
      x: colX + 7,
      y: y - 13,
      size: 8,
      font: sansRegular,
      color: ink,
    });
    colX += discCols[0];

    nameLines.forEach((ln, li) => {
      page.drawText(ln, {
        x: colX + 4,
        y: y - 12 - li * 10,
        size: 8,
        font: sansRegular,
        color: ink,
      });
    });
    colX += discCols[1];

    titLines.forEach((ln, li) => {
      page.drawText(ln, {
        x: colX + 4,
        y: y - 12 - li * 9.5,
        size: 7.5,
        font: sansRegular,
        color: muted,
      });
    });
    colX += discCols[2];

    page.drawText(formatRomanianDate(d.examDate), {
      x: colX + 4,
      y: y - 13,
      size: 7.8,
      font: sansRegular,
      color: ink,
    });
    colX += discCols[3];

    page.drawText(String(d.currentGrade), {
      x: colX + 14,
      y: y - 13,
      size: 8.5,
      font: sansBold,
      color: ink,
    });
    colX += discCols[4];

    const decLabel =
      d.titularDecision === 'aprobat'
        ? 'Avizat'
        : d.titularDecision === 'respins'
          ? 'Respins'
          : 'În așteptare';
    const decColor =
      d.titularDecision === 'aprobat'
        ? rgb(0.02, 0.45, 0.25)
        : d.titularDecision === 'respins'
          ? rgb(0.7, 0.1, 0.1)
          : muted;
    page.drawText(decLabel, {
      x: colX + 4,
      y: y - 13,
      size: 7.6,
      font: sansBold,
      color: decColor,
    });

    y -= rowH;
  }

  y -= 10;

  // Declaration Box (replaces scanned signature per Dean's specification)
  const declLines = wrapText(
    `Declarație semnătură electronică simplă: ${report.studentDeclarationText}`,
    sansRegular,
    7.8,
    contentWidth - 16
  );
  const declH = declLines.length * 10.5 + 10;
  page.drawRectangle({
    x: marginX,
    y: y - declH,
    width: contentWidth,
    height: declH,
    color: pageBgSoft,
    borderColor: borderGray,
    borderWidth: 0.6,
  });
  declLines.forEach((ln, li) => {
    page.drawText(ln, {
      x: marginX + 8,
      y: y - 12 - li * 10.5,
      size: 7.8,
      font: sansRegular,
      color: ink,
    });
  });
  y -= declH + 14;

  // Resolution line
  const statusText = REEXAM_STATUS_LABELS[report.status] || report.status;
  page.drawText(`Rezoluție curentă: ${statusText.toUpperCase()}`, {
    x: marginX,
    y,
    size: 9.5,
    font: sansBold,
    color: navy,
  });
  y -= 20;

  // Electronic Trail Table Header
  page.drawText('CIRCUITUL ELECTRONIC AL DOCUMENTULUI', {
    x: marginX,
    y,
    size: 9.2,
    font: sansBold,
    color: navy,
  });
  page.drawLine({
    start: { x: marginX, y: y - 3 },
    end: { x: pageWidth - marginX, y: y - 3 },
    thickness: 1,
    color: navy,
  });
  y -= 12;

  const auditCols = [94, 118, 72, 74, 62, 83];
  const auditHeaders = [
    'Etapă',
    'Nume',
    'Decizie',
    'Data și ora',
    'ID etapă',
    'Observații',
  ];

  const drawAuditHeader = (targetPage: PDFPage, topY: number) => {
    targetPage.drawRectangle({
      x: marginX,
      y: topY - 17,
      width: contentWidth,
      height: 17,
      color: headerBg,
      borderColor: borderGray,
      borderWidth: 0.6,
    });
    let cx = marginX;
    for (let i = 0; i < auditCols.length; i += 1) {
      targetPage.drawText(auditHeaders[i], {
        x: cx + 3.5,
        y: topY - 11.5,
        size: 7.1,
        font: sansBold,
        color: ink,
      });
      cx += auditCols[i];
    }
    return topY - 17;
  };

  y = drawAuditHeader(page, y);

  for (const entry of report.auditTrail) {
    const stageLines = wrapText(entry.stage, sansBold, 6.8, auditCols[0] - 7);
    const actorLines = wrapText(
      entry.actorName,
      sansRegular,
      6.6,
      auditCols[1] - 7
    );
    const decLines = wrapText(
      entry.decisionLabel,
      sansBold,
      6.6,
      auditCols[2] - 7
    );
    const commentLines = wrapText(
      entry.comment || '—',
      sansRegular,
      6.4,
      auditCols[5] - 7
    );
    const maxLn = Math.max(
      stageLines.length,
      actorLines.length,
      decLines.length,
      commentLines.length,
      2
    );
    const rowH = Math.max(22, maxLn * 8.5 + 8);

    if (y - rowH < 56) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = 788;
      y = drawAuditHeader(page, y);
    }

    page.drawRectangle({
      x: marginX,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      borderColor: borderGray,
      borderWidth: 0.45,
    });

    let cx = marginX;
    stageLines.forEach((ln, li) => {
      page.drawText(ln, {
        x: cx + 3.5,
        y: y - 10 - li * 8.5,
        size: 6.8,
        font: sansBold,
        color: ink,
      });
    });
    cx += auditCols[0];

    actorLines.forEach((ln, li) => {
      page.drawText(ln, {
        x: cx + 3.5,
        y: y - 10 - li * 8.2,
        size: 6.4,
        font: sansRegular,
        color: li === 0 ? ink : muted,
      });
    });
    cx += auditCols[1];

    decLines.forEach((ln, li) => {
      page.drawText(ln, {
        x: cx + 3.5,
        y: y - 10 - li * 8.5,
        size: 6.6,
        font: sansBold,
        color: navy,
      });
    });
    cx += auditCols[2];

    page.drawText(formatRomanianDateTime(entry.timestamp), {
      x: cx + 3.5,
      y: y - 11,
      size: 6.3,
      font: monoRegular,
      color: ink,
    });
    cx += auditCols[3];

    page.drawText(entry.stepId, {
      x: cx + 3.5,
      y: y - 11,
      size: 6,
      font: monoRegular,
      color: muted,
    });
    cx += auditCols[4];

    commentLines.forEach((ln, li) => {
      page.drawText(ln, {
        x: cx + 3.5,
        y: y - 10 - li * 8.2,
        size: 6.4,
        font: sansRegular,
        color: ink,
      });
    });

    y -= rowH;
  }

  // Legal/pilot footnote
  y = Math.max(y - 16, 40);
  const foot = `Temei normativ: ${report.councilResolutionNumber}. Document emis electronic în baza contului instituțional (fără imagine de semnătură scanată lipită pe PDF).`;
  const footLines = wrapText(foot, sansRegular, 6.8, contentWidth);
  footLines.forEach((ln, li) => {
    page.drawText(ln, {
      x: marginX,
      y: y - li * 9,
      size: 6.8,
      font: sansRegular,
      color: muted,
    });
  });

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
    fileName || `raport-reexaminare-${report.registrationNumber || report.id}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
