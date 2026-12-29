import { useId } from 'react';
import {
  computeDocumentSignatureDigest,
  DEFAULT_SIGNATURE_SVG_PATH,
} from '../shared/signatureUtils.ts';
import { renderCertificateDocument } from '../shared/templateEngine.ts';
import type {
  CertificateRequest,
  CertificateTemplate,
  InstitutionSettings,
  SignatureMode,
  StudentProfile,
  StudyForm,
} from '../shared/types.ts';

interface OfficialDocumentPreviewProps {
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
  applyDigitalSignature?: boolean;
  applyOfficialStamp?: boolean;
  signatureMode?: SignatureMode;
  isApproved?: boolean;
  previewApprovals?: boolean;
  compact?: boolean;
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

function RedCircularStampSvg() {
  const uid = useId().replace(/:/g, '');
  const topArcId = `stamp-top-${uid}`;
  const bottomArcId = `stamp-bottom-${uid}`;
  const innerTopArcId = `stamp-inner-top-${uid}`;

  return (
    <svg
      viewBox="0 0 180 180"
      className="w-28 h-28 sm:w-32 sm:h-32 pointer-events-none select-none opacity-85"
      aria-hidden="true"
    >
      <defs>
        <path id={topArcId} d="M 28,90 A 62,62 0 0,1 152,90" />
        <path id={bottomArcId} d="M 22,92 A 68,68 0 0,0 158,92" />
        <path id={innerTopArcId} d="M 46,90 A 44,44 0 0,1 134,90" />
      </defs>

      <circle
        cx="90"
        cy="90"
        r="82"
        fill="none"
        stroke="#B91C1C"
        strokeWidth="2.4"
      />
      <circle
        cx="90"
        cy="90"
        r="77"
        fill="none"
        stroke="#B91C1C"
        strokeWidth="0.9"
      />
      <circle
        cx="90"
        cy="90"
        r="53"
        fill="none"
        stroke="#B91C1C"
        strokeWidth="1.1"
      />

      <text
        fill="#B91C1C"
        fontSize="12.5"
        fontWeight="700"
        letterSpacing="2.4"
        fontFamily="serif"
      >
        <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
          * ROMÂNIA *
        </textPath>
      </text>

      <text
        fill="#B91C1C"
        fontSize="10.2"
        fontWeight="700"
        letterSpacing="0.7"
        fontFamily="serif"
      >
        <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
          MINISTERUL APĂRĂRII NAȚIONALE
        </textPath>
      </text>

      <text
        fill="#B91C1C"
        fontSize="7.4"
        fontWeight="700"
        letterSpacing="0.6"
        fontFamily="serif"
      >
        <textPath
          href={`#${innerTopArcId}`}
          startOffset="50%"
          textAnchor="middle"
        >
          A.F.A.H.C. · F.S.S.A.
        </textPath>
      </text>

      <g transform="translate(65, 58) scale(0.62)">
        <g
          stroke="#B91C1C"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <path d="M40 8 L45 14 L40 18 L35 14 Z" fill="#B91C1C" />
          <path d="M32 18 C24 14, 14 18, 12 30 C18 28, 23 30, 26 35 C19 35, 14 40, 14 49 C20 46, 25 47, 29 51" />
          <path d="M48 18 C56 14, 66 18, 68 30 C62 28, 57 30, 54 35 C61 35, 66 40, 66 49 C60 46, 55 47, 51 51" />
          <path d="M29 28 L51 28 L51 50 C51 61, 40 69, 40 69 C40 69, 29 61, 29 50 Z" />
          <path d="M40 28 L40 69 M29 48 L51 48" strokeWidth="1.8" />
          <path d="M33 66 L26 78 M47 66 L54 78" />
          <path d="M22 78 C32 84, 48 84, 58 78" />
        </g>
      </g>

      <text
        x="90"
        y="129"
        textAnchor="middle"
        fill="#B91C1C"
        fontSize="8"
        fontWeight="700"
        fontFamily="serif"
        letterSpacing="0.8"
      >
        BRAȘOV
      </text>
    </svg>
  );
}

export function OfficialDocumentPreview({
  profile,
  studentEmail,
  typeId,
  purpose,
  destinationInstitution,
  academicYear,
  studyForm,
  includeAddress,
  template,
  settings,
  registrationNumber,
  issuedAt,
  verificationCode,
  applyDigitalSignature = true,
  applyOfficialStamp = true,
  signatureMode = 'electronica',
  isApproved = false,
  previewApprovals = false,
  compact = false,
}: OfficialDocumentPreviewProps) {
  const rendered = renderCertificateDocument({
    profile,
    studentEmail,
    typeId,
    purpose: purpose || template.defaultPurpose,
    destinationInstitution:
      destinationInstitution || template.defaultDestination,
    academicYear,
    studyForm,
    includeAddress,
    template,
    settings,
    registrationNumber,
    issuedAt,
    verificationCode,
  });

  const showApprovals = isApproved || previewApprovals;
  const isHolographic = signatureMode === 'olografa';
  const showStampVisual =
    showApprovals && applyOfficialStamp && (isApproved || !isHolographic);
  const showSignatureVisual =
    showApprovals && applyDigitalSignature && (isApproved || !isHolographic);
  const signatureDigest = computeDocumentSignatureDigest({
    registrationNumber,
    issuedAt: issuedAt || new Date().toISOString().slice(0, 10),
    studentEmail,
    studentFullName: rendered.studentFullName,
    typeId,
    purpose: purpose || template.defaultPurpose,
    signatoryName: settings.signatoryName,
  });

  const academyParts = splitAcademyLines(settings.academyLine.toUpperCase());

  return (
    <div
      className={`a4-print-sheet bg-white border border-slate-200 shadow-sm text-slate-900 ${
        compact ? 'p-6 sm:p-8' : 'p-8 sm:p-12'
      }`}
      style={{ fontFamily: 'var(--font-serif)' }}
    >
      {/* Authentic MApN Top-Left Centered Letterhead */}
      <div className="flex justify-start mb-10 sm:mb-12">
        <div className="text-center max-w-[310px] space-y-0.5 text-slate-900">
          <p className="text-[11px] font-bold tracking-[0.26em]">ROMÂNIA</p>
          <p className="text-[10.5px] font-bold tracking-[0.03em]">
            {settings.ministryLine.toUpperCase()}
          </p>

          <div className="flex justify-center py-1.5">
            <img
              src="/assets/aistudio/image_29b72cbc.png"
              alt="Stema Academiei Forțelor Aeriene „Henri Coandă”"
              className="h-14 w-auto object-contain"
            />
          </div>

          <div className="pt-0.5 space-y-0.5">
            {academyParts.map((line) => (
              <p
                key={line}
                className="text-[10.5px] sm:text-[11px] font-bold leading-tight tracking-[0.02em]"
              >
                {line}
              </p>
            ))}
            <p className="text-[9.5px] sm:text-[10px] font-bold leading-tight tracking-[0.02em]">
              {settings.facultyLine.toUpperCase()}
            </p>
          </div>

          <p className="text-[11.5px] font-bold tabular-nums pt-0.5">
            {rendered.registrationLine}
          </p>
          <p className="text-[11.5px] font-bold">{settings.city}</p>
        </div>
      </div>

      {/* Centered Spaced Document Title (No Underline) */}
      <div className="text-center mb-8 sm:mb-9">
        <h2 className="text-[17px] sm:text-[20px] font-bold tracking-[0.34em] text-slate-900 uppercase">
          ADEVERINȚĂ
        </h2>
      </div>

      {/* Formal Body Paragraphs */}
      <div className="space-y-4 text-[13.5px] sm:text-[14.5px] leading-[1.78] text-slate-900 text-justify">
        <p className="indent-8">{rendered.paragraph1}</p>
        <p className="indent-8">{rendered.paragraph2}</p>
      </div>

      {/* Signatories, Overlapping Red Circular Stamp & Blue-Ink Signature */}
      <div className="grid grid-cols-12 gap-4 items-start pt-12 sm:pt-14 pb-4 text-[12px] sm:text-[13px]">
        {/* Secondary Signatory (Secretar șef) */}
        <div className="col-span-5 text-left space-y-1 pt-2">
          <p className="font-bold text-slate-900 uppercase text-[11px] sm:text-[11.5px] tracking-wide">
            {settings.secondarySignatoryTitle}
          </p>
          <p className="font-semibold text-slate-800 text-[12px]">
            {settings.secondarySignatoryName}
          </p>
        </div>

        {/* Primary Signatory (Decan) with Overlapping Stamp & Signature */}
        <div className="col-span-7 relative text-center min-h-[128px] pt-2">
          {showStampVisual && (
            <div className="absolute -left-2 sm:left-4 -top-5 z-10 pointer-events-none">
              {settings.stampImageDataUrl ? (
                <img
                  src={settings.stampImageDataUrl}
                  alt="Ștampilă oficială"
                  className="h-28 w-28 sm:h-32 sm:w-32 object-contain opacity-85"
                />
              ) : (
                <RedCircularStampSvg />
              )}
            </div>
          )}

          <p className="relative z-0 font-bold text-slate-900 uppercase tracking-wide text-[12.5px] sm:text-[13.5px]">
            {settings.signatoryTitle}
          </p>

          {showSignatureVisual && (
            <div className="relative z-20 flex justify-center -my-1 pointer-events-none">
              {settings.signatureImageDataUrl ? (
                <img
                  src={settings.signatureImageDataUrl}
                  alt={`Semnătură ${settings.signatoryName}`}
                  className="h-12 sm:h-14 object-contain -rotate-2 translate-x-6"
                />
              ) : (
                <svg
                  viewBox="0 0 160 46"
                  className="h-11 w-36 text-[#1E3A8A] -rotate-3 translate-x-5"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d={DEFAULT_SIGNATURE_SVG_PATH}
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
          )}

          <p
            className={`relative z-0 font-bold text-slate-900 text-[12.5px] sm:text-[13.5px] ${
              showSignatureVisual ? 'mt-0.5' : 'mt-9'
            }`}
          >
            {settings.signatoryName}
          </p>

          {showSignatureVisual && !isHolographic && (
            <p className="relative z-0 mt-2 text-[9px] font-mono tabular-nums text-slate-500">
              {isApproved ? 'Semnat electronic' : 'Previzualizare semnătură'} ·{' '}
              {rendered.issuedDateFormatted} · {signatureDigest}
            </p>
          )}
          {isApproved && isHolographic && (
            <p className="relative z-0 mt-2 text-[9px] font-mono tabular-nums text-slate-500">
              Semnat olograf · {rendered.issuedDateFormatted}
            </p>
          )}
          {!isApproved && isHolographic && showApprovals && (
            <p className="relative z-0 mt-2 text-[9px] text-slate-400">
              Spațiu rezervat pentru semnare olografă și ștampilă fizică
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
