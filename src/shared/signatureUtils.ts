export const DEFAULT_SIGNATURE_SVG_PATH =
  'M 6 34 C 14 12, 26 8, 22 26 C 19 37, 13 36, 30 23 C 38 17, 43 29, 50 24 C 56 19, 60 13, 64 23 C 68 31, 76 18, 86 22 C 96 25, 104 12, 112 22 C 120 29, 130 19, 148 21 M 12 39 Q 78 32, 144 35';

export const ROMANIA_HERALDIC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 92" fill="none">
  <g stroke="#334155" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M40 8 L45 14 L40 18 L35 14 Z" fill="#475569"/>
    <path d="M32 18 C24 14, 14 18, 12 30 C18 28, 23 30, 26 35 C19 35, 14 40, 14 49 C20 46, 25 47, 29 51"/>
    <path d="M48 18 C56 14, 66 18, 68 30 C62 28, 57 30, 54 35 C61 35, 66 40, 66 49 C60 46, 55 47, 51 51"/>
    <path d="M29 28 L51 28 L51 50 C51 61, 40 69, 40 69 C40 69, 29 61, 29 50 Z" fill="#f8fafc"/>
    <path d="M40 28 L40 69 M29 48 L51 48" stroke-width="1.5"/>
    <path d="M33 66 L26 78 M47 66 L54 78" stroke-width="2"/>
    <path d="M22 78 C32 84, 48 84, 58 78" stroke-width="1.8"/>
    <circle cx="40" cy="38" r="3" fill="#475569"/>
  </g>
</svg>`;

function fnvMix(input: string, seed: number): string {
  let h1 = 0x811c9dc5 ^ seed;
  let h2 = 0x9e3779b9 ^ seed;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (c + i) & 0xff;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `${p1}${p2}`;
}

export function computeDocumentSignatureDigest(params: {
  registrationNumber?: string;
  issuedAt?: string;
  studentEmail: string;
  studentFullName: string;
  typeId: string;
  purpose: string;
  signatoryName: string;
}): string {
  const canonical = [
    (params.registrationNumber || 'DRAFT').trim(),
    (params.issuedAt || '').trim(),
    params.studentEmail.trim().toLowerCase(),
    params.studentFullName.trim().toUpperCase(),
    params.typeId.trim(),
    params.purpose.trim(),
    params.signatoryName.trim(),
  ].join('|');

  const raw = fnvMix(canonical, 0x2026f55a);
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function generateCalligraphicSignatureDataUrl(
  signatoryName: string
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 440;
  canvas.height = 132;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const display = signatoryName.trim() || 'Gherman Laurian';
  ctx.save();
  ctx.fillStyle = '#1E3A8A';
  ctx.strokeStyle = '#1E3A8A';
  ctx.font =
    'italic 42px "Brush Script MT", "Segoe Script", "Snell Roundhand", "Source Serif 4", Georgia, serif';
  ctx.textBaseline = 'middle';

  let fontSize = 42;
  while (ctx.measureText(display).width > 380 && fontSize > 24) {
    fontSize -= 2;
    ctx.font = `italic ${fontSize}px "Brush Script MT", "Segoe Script", "Snell Roundhand", "Source Serif 4", Georgia, serif`;
  }

  ctx.translate(28, 58);
  ctx.rotate(-0.045);
  ctx.fillText(display, 0, 0);

  const width = Math.min(ctx.measureText(display).width + 18, 380);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, 24);
  ctx.quadraticCurveTo(width * 0.45, 16, width, 22);
  ctx.stroke();
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export async function prepareSignedScanDataUrl(file: File): Promise<string> {
  if (file.type === 'application/pdf') {
    if (file.size > 480_000) {
      throw new Error(
        'Fișierul PDF scanat depășește 480 KB. Încărcați un PDF comprimat sau o fotografie/imagine (JPG/PNG).'
      );
    }
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Nu s-a putut citi fișierul PDF.'));
      reader.readAsDataURL(file);
    });
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Selectați o imagine (JPG, PNG) sau un fișier PDF.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Imaginea nu a putut fi încărcată.'));
      el.src = objectUrl;
    });

    const maxWidth = 1240;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Eroare la procesarea imaginii.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    if (dataUrl.length > 650_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    }
    if (dataUrl.length > 680_000) {
      throw new Error('Imaginea scanată este prea mare. Reduceți rezoluția.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
