import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import {
  computeDocumentSignatureDigest,
  DEFAULT_SIGNATURE_SVG_PATH,
  ROMANIA_HERALDIC_SVG,
} from '../shared/signatureUtils.ts';
import { renderCertificateDocument } from '../shared/templateEngine.ts';
import type {
  CertificateRequest,
  CertificateTemplate,
  CertificateTypeId,
  InstitutionSettings,
  SignatureMode,
  StudentProfile,
  StudyForm,
} from '../shared/types.ts';

interface FontBundle {
  serifRegular: ArrayBuffer;
  serifBold: ArrayBuffer;
  serifItalic: ArrayBuffer;
  sansRegular: ArrayBuffer;
  sansBold: ArrayBuffer;
  monoRegular: ArrayBuffer;
}

let cachedFonts: FontBundle | null = null;
let cachedCrestPngBytes: ArrayBuffer | null = null;
let cachedRedStampPngBytes: ArrayBuffer | null = null;

async function loadFontBundle(): Promise<FontBundle> {
  if (cachedFonts) return cachedFonts;

  const fetchFont = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Nu s-a putut încărca fontul oficial: ${url}`);
    }
    return res.arrayBuffer();
  };

  const [
    serifRegular,
    serifBold,
    serifItalic,
    sansRegular,
    sansBold,
    monoRegular,
  ] = await Promise.all([
    fetchFont('/fonts/LiberationSerif-Regular.ttf'),
    fetchFont('/fonts/LiberationSerif-Bold.ttf'),
    fetchFont('/fonts/LiberationSerif-Italic.ttf'),
    fetchFont('/fonts/LiberationSans-Regular.ttf'),
    fetchFont('/fonts/LiberationSans-Bold.ttf'),
    fetchFont('/fonts/JetBrainsMono-Regular.ttf'),
  ]);

  cachedFonts = {
    serifRegular,
    serifBold,
    serifItalic,
    sansRegular,
    sansBold,
    monoRegular,
  };
  return cachedFonts;
}

function splitAcademyLines(academyLine: string): string[] {
  const quoteIdx = academyLine.search(/[„"]/);
  if (quoteIdx > 4) {
    const first = academyLine.slice(0, quoteIdx).trim();
    const second = academyLine.slice(quoteIdx).trim();
    if (first && second) return [first, second];
  }
  return [academyLine];
}

async function svgStringToPngBytes(
  svgMarkup: string,
  width: number,
  height: number
): Promise<ArrayBuffer | null> {
  if (typeof document === 'undefined') return null;
  const svgBlob = new Blob([svgMarkup], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('SVG render failed'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) return null;
    return await pngBlob.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function getHeraldicCrestPngBytes(): Promise<ArrayBuffer | null> {
  if (cachedCrestPngBytes) return cachedCrestPngBytes;
  try {
    const res = await fetch('/assets/aistudio/image_29b72cbc.png');
    if (res.ok) {
      const bytes = await res.arrayBuffer();
      cachedCrestPngBytes = bytes;
      return bytes;
    }
  } catch {
    // Fall back to vector crest below
  }
  try {
    const bytes = await svgStringToPngBytes(ROMANIA_HERALDIC_SVG, 160, 184);
    if (bytes) {
      cachedCrestPngBytes = bytes;
    }
    return bytes;
  } catch {
    return null;
  }
}

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  isTop: boolean,
  charSpacingFactor = 1.08
) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width * charSpacingFactor);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0);
  const totalAngle = totalWidth / radius;

  if (isTop) {
    let angle = -Math.PI / 2 - totalAngle / 2;
    for (let i = 0; i < chars.length; i += 1) {
      const charAngle = widths[i] / radius;
      const mid = angle + charAngle / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(mid) * radius, cy + Math.sin(mid) * radius);
      ctx.rotate(mid + Math.PI / 2);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      angle += charAngle;
    }
  } else {
    let angle = Math.PI / 2 + totalAngle / 2;
    for (let i = 0; i < chars.length; i += 1) {
      const charAngle = widths[i] / radius;
      const mid = angle - charAngle / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(mid) * radius, cy + Math.sin(mid) * radius);
      ctx.rotate(mid - Math.PI / 2);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      angle -= charAngle;
    }
  }
}

async function getRedOfficialStampPngBytes(): Promise<ArrayBuffer | null> {
  if (cachedRedStampPngBytes) return cachedRedStampPngBytes;
  if (typeof document === 'undefined') return null;

  try {
    const size = 360;
    const cx = size / 2;
    const cy = size / 2;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const stampRed = '#B91C1C';
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = stampRed;
    ctx.fillStyle = stampRed;

    // Outer & inner concentric rings
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 162, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 152, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 104, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Top arc text: * ROMÂNIA *
    ctx.font = 'bold 23px "Liberation Serif", Georgia, serif';
    drawArcText(ctx, '* ROMÂNIA *', cx, cy, 128, true, 1.24);

    // Bottom arc text: MINISTERUL APĂRĂRII NAȚIONALE
    ctx.font = 'bold 19px "Liberation Serif", Georgia, serif';
    drawArcText(
      ctx,
      'MINISTERUL APĂRĂRII NAȚIONALE',
      cx,
      cy,
      131,
      false,
      1.04
    );

    // Inner top arc: A.F.A.H.C. · F.S.S.A.
    ctx.font = 'bold 14px "Liberation Serif", Georgia, serif';
    drawArcText(ctx, 'A.F.A.H.C. · F.S.S.A.', cx, cy, 84, true, 1.12);

    // Center crest tinted crimson
    const redCrestSvg = ROMANIA_HERALDIC_SVG.replace(/#334155/g, stampRed)
      .replace(/#475569/g, stampRed)
      .replace(/#f8fafc/g, 'none');
    const crestBytes = await svgStringToPngBytes(redCrestSvg, 104, 120);
    if (crestBytes) {
      const crestUrl = URL.createObjectURL(
        new Blob([crestBytes], { type: 'image/png' })
      );
      try {
        const crestImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Crest load error'));
          el.src = crestUrl;
        });
        ctx.drawImage(crestImg, cx - 44, cy - 54, 88, 101);
      } finally {
        URL.revokeObjectURL(crestUrl);
      }
    }

    ctx.font = 'bold 15px "Liberation Serif", Georgia, serif';
    ctx.fillText('BRAȘOV', cx, cy + 70);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) return null;
    const arrayBuffer = await pngBlob.arrayBuffer();
    cachedRedStampPngBytes = arrayBuffer;
    return arrayBuffer;
  } catch {
    return null;
  }
}

interface WrappedParagraphLine {
  text: string;
  isFirstLine: boolean;
  isLastLine: boolean;
}

function wrapParagraphWithIndent(
  paragraph: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
  firstLineIndent: number
): WrappedParagraphLine[] {
  const words = paragraph.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const rawLines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const availWidth =
      rawLines.length === 0 ? maxWidth - firstLineIndent : maxWidth;
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= availWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) {
        rawLines.push(currentLine);
      }
      currentLine = word;
    }
  }
  if (currentLine) {
    rawLines.push(currentLine);
  }

  return rawLines.map((text, idx) => ({
    text,
    isFirstLine: idx === 0,
    isLastLine: idx === rawLines.length - 1,
  }));
}

function drawJustifiedLine(
  page: PDFPage,
  line: WrappedParagraphLine,
  x: number,
  y: number,
  maxWidth: number,
  firstLineIndent: number,
  font: PDFFont,
  fontSize: number,
  color: ReturnType<typeof rgb>
) {
  const startX = line.isFirstLine ? x + firstLineIndent : x;
  const lineWidth = line.isFirstLine ? maxWidth - firstLineIndent : maxWidth;

  if (line.isLastLine) {
    page.drawText(line.text, {
      x: startX,
      y,
      size: fontSize,
      font,
      color,
    });
    return;
  }

  const words = line.text.split(' ');
  if (words.length < 3) {
    page.drawText(line.text, {
      x: startX,
      y,
      size: fontSize,
      font,
      color,
    });
    return;
  }

  const wordsWidth = words.reduce(
    (sum, word) => sum + font.widthOfTextAtSize(word, fontSize),
    0
  );
  const gapCount = words.length - 1;
  const gapWidth = (lineWidth - wordsWidth) / gapCount;
  const normalSpace = font.widthOfTextAtSize(' ', fontSize);

  // Guard against overly wide word gaps on short lines
  if (gapWidth <= 0 || gapWidth > normalSpace * 3.4) {
    page.drawText(line.text, {
      x: startX,
      y,
      size: fontSize,
      font,
      color,
    });
    return;
  }

  let cursorX = startX;
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    page.drawText(word, {
      x: cursorX,
      y,
      size: fontSize,
      font,
      color,
    });
    cursorX += font.widthOfTextAtSize(word, fontSize) + gapWidth;
  }
}

function drawCenteredAtX(
  page: PDFPage,
  text: string,
  centerX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = rgb(0.06, 0.08, 0.12)
) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, {
    x: centerX - width / 2,
    y,
    size,
    font,
    color,
  });
}

async function embedImageFromDataUrl(doc: PDFDocument, dataUrl: string) {
  const res = await fetch(dataUrl);
  const bytes = await res.arrayBuffer();
  if (dataUrl.toLowerCase().includes('image/png')) {
    return doc.embedPng(bytes);
  }
  return doc.embedJpg(bytes);
}

export async function generateCertificatePdfBytes(params: {
  profile: StudentProfile;
  studentEmail: string;
  typeId: CertificateRequest['typeId'];
  purpose: string;
  destinationInstitution: string;
  academicYear: string;
  studyForm: StudyForm;
  includeAddress: boolean;
  template: CertificateTemplate;
  settings: InstitutionSettings;
  registrationNumber?: string;
  issuedAt?: string;
  verificationCode?: string;
  applyDigitalSignature: boolean;
  applyOfficialStamp: boolean;
  signatureMode?: SignatureMode;
  blankForWetInk?: boolean;
  isApproved: boolean;
}): Promise<Uint8Array> {
  const fonts = await loadFontBundle();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  const serifRegular = await doc.embedFont(fonts.serifRegular);
  const serifBold = await doc.embedFont(fonts.serifBold);
  const sansRegular = await doc.embedFont(fonts.sansRegular);
  const sansBold = await doc.embedFont(fonts.sansBold);
  const monoRegular = await doc.embedFont(fonts.monoRegular);

  const rendered = renderCertificateDocument({
    profile: params.profile,
    studentEmail: params.studentEmail,
    typeId: params.typeId,
    purpose: params.purpose,
    destinationInstitution: params.destinationInstitution,
    academicYear: params.academicYear,
    studyForm: params.studyForm,
    includeAddress: params.includeAddress,
    template: params.template,
    settings: params.settings,
    registrationNumber: params.registrationNumber,
    issuedAt: params.issuedAt,
    verificationCode: params.verificationCode,
  });

  // A4 Portrait (595.28 x 841.89 pt)
  const page = doc.addPage([595.28, 841.89]);
  const marginX = 62;
  const contentWidth = page.getWidth() - marginX * 2;
  const ink = rgb(0.07, 0.09, 0.12);
  const muted = rgb(0.38, 0.44, 0.52);
  const blueInk = rgb(0.12, 0.23, 0.54);
  const stampRed = rgb(0.73, 0.11, 0.11);

  // Authentic MApN Top-Left Centered Letterhead Block
  const leftBlockCenterX = marginX + 112;
  let headerY = 786;

  drawCenteredAtX(
    page,
    'R  O  M  Â  N  I  A',
    leftBlockCenterX,
    headerY,
    serifBold,
    9.5,
    ink
  );
  headerY -= 13;
  drawCenteredAtX(
    page,
    params.settings.ministryLine.toUpperCase(),
    leftBlockCenterX,
    headerY,
    serifBold,
    9.5,
    ink
  );

  // Official AFAHC Coat of Arms
  const crestBytes = await getHeraldicCrestPngBytes();
  if (crestBytes) {
    try {
      const crestImg = await doc.embedPng(crestBytes);
      const scaledCrest = crestImg.scaleToFit(46, 52);
      page.drawImage(crestImg, {
        x: leftBlockCenterX - scaledCrest.width / 2,
        y: headerY - scaledCrest.height - 6,
        width: scaledCrest.width,
        height: scaledCrest.height,
      });
      headerY -= scaledCrest.height + 17;
    } catch {
      headerY -= 16;
    }
  } else {
    headerY -= 16;
  }

  const academyParts = splitAcademyLines(
    params.settings.academyLine.toUpperCase()
  );
  for (const part of academyParts) {
    drawCenteredAtX(page, part, leftBlockCenterX, headerY, serifBold, 9.5, ink);
    headerY -= 12;
  }

  drawCenteredAtX(
    page,
    params.settings.facultyLine.toUpperCase(),
    leftBlockCenterX,
    headerY,
    serifBold,
    8.5,
    ink
  );
  headerY -= 14;

  drawCenteredAtX(
    page,
    rendered.registrationLine,
    leftBlockCenterX,
    headerY,
    serifBold,
    10,
    ink
  );
  headerY -= 13;

  drawCenteredAtX(
    page,
    params.settings.city,
    leftBlockCenterX,
    headerY,
    serifBold,
    10,
    ink
  );

  // Centered Spaced Document Title (no underline)
  const titleY = Math.min(headerY - 56, 610);
  drawCenteredAtX(
    page,
    'A D E V E R I N Ț Ă',
    page.getWidth() / 2,
    titleY,
    serifBold,
    14.5,
    ink
  );

  // Formal Justified Body Paragraphs
  let cursorY = titleY - 42;
  const bodySize = 11.5;
  const lineHeight = 20;
  const firstLineIndent = 28;

  const p1Lines = wrapParagraphWithIndent(
    rendered.paragraph1,
    serifRegular,
    bodySize,
    contentWidth,
    firstLineIndent
  );
  for (const line of p1Lines) {
    drawJustifiedLine(
      page,
      line,
      marginX,
      cursorY,
      contentWidth,
      firstLineIndent,
      serifRegular,
      bodySize,
      ink
    );
    cursorY -= lineHeight;
  }

  cursorY -= 10;

  const p2Lines = wrapParagraphWithIndent(
    rendered.paragraph2,
    serifRegular,
    bodySize,
    contentWidth,
    firstLineIndent
  );
  for (const line of p2Lines) {
    drawJustifiedLine(
      page,
      line,
      marginX,
      cursorY,
      contentWidth,
      firstLineIndent,
      serifRegular,
      bodySize,
      ink
    );
    cursorY -= lineHeight;
  }

  // Signatories, Overlapping Red Circular Stamp & Blue-Ink Signature
  const sigTopY = Math.min(cursorY - 56, 310);

  // Left: Secondary Signatory (Secretar șef)
  page.drawText(params.settings.secondarySignatoryTitle.toUpperCase(), {
    x: marginX,
    y: sigTopY,
    size: 9.5,
    font: serifBold,
    color: ink,
  });
  page.drawText(params.settings.secondarySignatoryName, {
    x: marginX,
    y: sigTopY - 16,
    size: 10,
    font: serifBold,
    color: ink,
  });

  // Right-center: Primary Signatory (Decan)
  const deanCenterX = 398;
  const drawApprovals = !params.blankForWetInk && params.isApproved;

  if (drawApprovals && params.applyOfficialStamp) {
    let customStampDrawn = false;
    if (params.settings.stampImageDataUrl) {
      try {
        const stampImg = await embedImageFromDataUrl(
          doc,
          params.settings.stampImageDataUrl
        );
        const scaled = stampImg.scaleToFit(94, 94);
        page.drawImage(stampImg, {
          x: deanCenterX - 92,
          y: sigTopY - 60,
          width: scaled.width,
          height: scaled.height,
          opacity: 0.85,
        });
        customStampDrawn = true;
      } catch {
        customStampDrawn = false;
      }
    }

    if (!customStampDrawn) {
      const redStampBytes = await getRedOfficialStampPngBytes();
      if (redStampBytes) {
        try {
          const redStampImg = await doc.embedPng(redStampBytes);
          page.drawImage(redStampImg, {
            x: deanCenterX - 96,
            y: sigTopY - 62,
            width: 96,
            height: 96,
            opacity: 0.86,
          });
          customStampDrawn = true;
        } catch {
          customStampDrawn = false;
        }
      }
    }

    if (!customStampDrawn) {
      // Pure vector fallback in crimson red
      const cx = deanCenterX - 48;
      const cy = sigTopY - 14;
      page.drawCircle({
        x: cx,
        y: cy,
        size: 38,
        borderColor: stampRed,
        borderWidth: 1.8,
        opacity: 0.8,
      });
      page.drawCircle({
        x: cx,
        y: cy,
        size: 32,
        borderColor: stampRed,
        borderWidth: 0.8,
        opacity: 0.8,
      });
      drawCenteredAtX(page, 'ROMÂNIA', cx, cy + 12, sansBold, 6.5, stampRed);
      drawCenteredAtX(page, 'A.F.A.H.C.', cx, cy, sansBold, 7.5, stampRed);
      drawCenteredAtX(page, 'F.S.S.A.', cx, cy - 11, sansRegular, 6, stampRed);
    }
  }

  drawCenteredAtX(
    page,
    params.settings.signatoryTitle.toUpperCase(),
    deanCenterX,
    sigTopY,
    serifBold,
    11,
    ink
  );

  const deanNameY = sigTopY - 38;
  drawCenteredAtX(
    page,
    params.settings.signatoryName,
    deanCenterX,
    deanNameY,
    serifBold,
    11,
    ink
  );

  if (drawApprovals && params.applyDigitalSignature) {
    const signatureDigest = computeDocumentSignatureDigest({
      registrationNumber: params.registrationNumber,
      issuedAt: params.issuedAt || new Date().toISOString().slice(0, 10),
      studentEmail: params.studentEmail,
      studentFullName: rendered.studentFullName,
      typeId: params.typeId,
      purpose: params.purpose,
      signatoryName: params.settings.signatoryName,
    });

    let sigImgDrawn = false;
    if (params.settings.signatureImageDataUrl) {
      try {
        const sigImg = await embedImageFromDataUrl(
          doc,
          params.settings.signatureImageDataUrl
        );
        const scaled = sigImg.scaleToFit(118, 42);
        page.drawImage(sigImg, {
          x: deanCenterX - scaled.width / 2 + 16,
          y: sigTopY - 34,
          width: scaled.width,
          height: scaled.height,
        });
        sigImgDrawn = true;
      } catch {
        sigImgDrawn = false;
      }
    }

    if (!sigImgDrawn) {
      page.drawSvgPath(DEFAULT_SIGNATURE_SVG_PATH, {
        x: deanCenterX - 38,
        y: sigTopY - 6,
        scale: 0.68,
        borderColor: blueInk,
        borderWidth: 1.7,
      });
    }

    const attestationText =
      params.signatureMode === 'olografa'
        ? `Semnat olograf · ${rendered.issuedDateFormatted}`
        : `Semnat electronic · ${rendered.issuedDateFormatted} · ${signatureDigest}`;

    drawCenteredAtX(
      page,
      attestationText,
      deanCenterX,
      deanNameY - 16,
      monoRegular,
      6.8,
      muted
    );
  }

  return doc.save();
}

export async function downloadCertificatePdf(
  params: Parameters<typeof generateCertificatePdfBytes>[0],
  fileName: string
): Promise<void> {
  const bytes = await generateCertificatePdfBytes(params);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRegistryCsv(
  requests: CertificateRequest[],
  templates: Record<CertificateTypeId, CertificateTemplate>
): void {
  const headers = [
    'Nr. înregistrare',
    'Data emiterii',
    'Cod verificare',
    'Student',
    'Email instituțional',
    'An studiu',
    'Specializare',
    'Tip adeverință',
    'Instituție destinatară',
    'Scop',
    'Status',
  ];

  const escapeCsv = (value: string | undefined) => {
    const str = (value || '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = requests.map((req) => [
    escapeCsv(req.registrationNumber || '—'),
    escapeCsv(req.issuedAt || req.createdAt.slice(0, 10)),
    escapeCsv(req.verificationCode || '—'),
    escapeCsv(
      `${req.studentSnapshot.lastName.toUpperCase()} ${req.studentSnapshot.fatherInitial}. ${req.studentSnapshot.firstName}`
    ),
    escapeCsv(req.studentEmail),
    escapeCsv(req.studentSnapshot.studyYear),
    escapeCsv(req.studentSnapshot.specialization),
    escapeCsv(templates[req.typeId]?.label || req.typeId),
    escapeCsv(req.destinationInstitution),
    escapeCsv(req.purpose),
    escapeCsv(req.status),
  ]);

  const csvContent =
    '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `registru-adeverinte-afahc-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
