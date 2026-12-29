import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ReexamConfig, ReexaminationReport } from '../shared/types.ts';

interface ReexamExecutiveOverviewProps {
  reports: ReexaminationReport[];
  config: ReexamConfig;
  scenariosCompleted: number;
  readinessCompleted: number;
  readinessTotal: number;
  onJumpToTab: (tab: 'titular' | 'sme' | 'decan' | 'catalog' | 'config' | 'html') => void;
}

const OPTIONS_COMPARISON = [
  {
    variant: 'Hârtie (situația actuală)',
    cost: '0',
    effort: 'Drumuri la 3 birouri',
    evidence: 'Semnătură olografă, dar foaia se poate pierde',
    external: 'Da',
    recommended: false,
  },
  {
    variant: 'Semnătură scanată lipită în PDF',
    cost: '0',
    effort: 'Mic',
    evidence: 'Aproape nulă: imaginea se copiază ușor',
    external: 'Nu',
    recommended: false,
  },
  {
    variant: 'Certificat calificat per student',
    cost: 'Abonament anual / student',
    effort: 'Identificare video, aplicație dedicată',
    evidence: 'Foarte puternică',
    external: 'Da',
    recommended: false,
  },
  {
    variant: 'SharePoint eSignature',
    cost: 'Plată per cerere + Azure',
    effort: 'Mic',
    evidence: 'Bună',
    external: 'Parțial',
    recommended: false,
  },
  {
    variant: 'Cont instituțional + flux M365',
    cost: '0 (licențe existente)',
    effort: 'Un formular, de pe telefon',
    evidence: 'Bună: cont + MFA, jurnal, PDF arhivat',
    external: 'Intern FSSA',
    recommended: true,
  },
] as const;

const ROADMAP_PHASES = [
  { phase: 'Faza 0', title: 'Pregătirea tenantului', duration: '1 săptămână', note: 'Mediu FSSA-Test, DLP, cont serviciu, MFA, Purview, retenție.' },
  { phase: 'Faza 0b', title: 'Avize externe', duration: 'în paralel', note: 'Responsabil securitate MaPN, clarificare SME, aviz juridic.' },
  { phase: 'Faza 1', title: 'Construcție în mediu test', duration: '2–3 săptămâni', note: 'Liste SharePoint, formular, flux Power Automate, șablon PDF.' },
  { phase: 'Faza 2', title: 'Testare (6 scenarii)', duration: '1 săptămână', note: 'Toate scenariile obligatorii verificate față de Anexa nr. 1.' },
  { phase: 'Faza 3', title: 'Cadrul formal', duration: 'în paralel', note: 'Aviz juridic și adoptarea Hotărârii Consiliului Facultății.' },
  { phase: 'Faza 4', title: 'Pilot pe o grupă', duration: '1 sesiune', note: 'Mutare pe contul de serviciu; hârtia rămâne paralel disponibilă.' },
  { phase: 'Faza 5', title: 'Evaluare și extindere', duration: 'după pilot', note: 'Raport prezentat Consiliului Facultății și extindere.' },
] as const;

const FIRST_MEETING_QUESTIONS = [
  'Cine din echipă își asumă fiecare rol (formular, flux, permisiuni, șablon/testare, documentare)?',
  'Ce conturi de test și ce drepturi primește fiecare membru al echipei?',
  'În Anexa nr. 1, „în data de [Data examenului]” înseamnă data obținerii notei sau data dorită?',
  'Ce grupă propunem pentru pilot și în ce sesiune?',
  'Ce al doilea raport ar merita digitalizat după pilot?',
  'Cum măsurăm succesul pilotului (timp mediu de soluționare, rapoarte pierdute, feedback)?',
] as const;

const GLOSSARY_TERMS = [
  { term: 'Semnătură electronică simplă', def: 'Date electronice prin care cineva își asumă un document; aici, trimiterea din contul instituțional + declarație explicită.' },
  { term: 'Semnătură calificată', def: 'Semnătură cu certificat de la un prestator calificat eIDAS; echivalentă cu semnătura olografă oriunde în UE.' },
  { term: 'eIDAS (art. 25 alin. 1)', def: 'Regulamentul (UE) nr. 910/2014: o semnătură electronică nu poate fi refuzată doar pentru că este electronică.' },
  { term: 'MFA', def: 'Autentificare multifactor: parolă plus un al doilea factor (telefon, aplicație).' },
  { term: 'DLP', def: 'Politici de prevenire a pierderii datelor în Power Platform care stabilesc ce conectori pot lucra împreună.' },
  { term: 'Etichetă de retenție (record)', def: 'Setare Purview care împiedică modificarea sau ștergerea unui document pentru o perioadă stabilită.' },
] as const;

export function ReexamExecutiveOverview({
  reports,
  config,
  scenariosCompleted,
  readinessCompleted,
  readinessTotal,
  onJumpToTab,
}: ReexamExecutiveOverviewProps) {
  const totalCount = reports.length;
  const approvedCount = reports.filter((r) => r.status === 'aprobat').length;
  const autoRejectedCount = reports.filter(
    (r) => r.status === 'respins_automat'
  ).length;
  const pendingTitular = reports.filter((r) => r.status === 'la_titular').length;
  const pendingSme = reports.filter((r) => r.status === 'la_sme').length;
  const pendingDean = reports.filter((r) => r.status === 'la_decan').length;
  const pendingTotal = pendingTitular + pendingSme + pendingDean;

  // Real average resolution time (only from actually finalized approved/rejected reports)
  const finalized = reports.filter(
    (r) => r.status === 'aprobat' || r.status === 'respins'
  );
  const avgResolutionHours =
    finalized.length > 0
      ? Math.max(
          0.1,
          finalized.reduce((sum, r) => {
            const start = new Date(r.createdAt).getTime();
            const end = new Date(r.updatedAt).getTime();
            return sum + Math.max(0, end - start) / (1000 * 60 * 60);
          }, 0) / finalized.length
        )
      : null;

  const avgResolutionLabel =
    avgResolutionHours === null
      ? '—'
      : avgResolutionHours < 1
        ? `${Math.max(1, Math.round(avgResolutionHours * 60))} min`
        : avgResolutionHours < 48
          ? `${avgResolutionHours.toFixed(1)} ore`
          : `${(avgResolutionHours / 24).toFixed(1)} zile`;

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <section className="bg-[#1E3A5F] text-white rounded-md p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-200">
            Facultatea de Sisteme și Securitate Aeriană · Pilot Anexa nr. 1 (art. 40)
          </p>
          <h2 className="text-xl sm:text-2xl font-bold leading-snug text-white">
            Semnătura electronică pentru rapoartele studenților
          </h2>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            Studentul depune electronic o singură dată, fără drumuri între birouri.
            Fluxul verifică automat limita de 3 reexaminări/an, impune ordinea{' '}
            <strong>Titular(i) → SME → Decan</strong> și generează PDF-ul final cu
            tabelul <strong>„Circuitul electronic al documentului”</strong>.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onJumpToTab('decan')}
              className="px-3.5 py-2 text-xs font-semibold bg-white text-[#1E3A5F] rounded-md hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Deschide Rezoluție Decan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <a
              href="/assets/aistudio/Semnatura-electronica-FSSA-baza-discutie-echipa_e5e87337.pdf"
              download="Semnatura-electronica-FSSA-baza-discutie-echipa.pdf"
              className="px-3.5 py-2 text-xs font-medium text-white border border-white/30 rounded-md hover:bg-white/10 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Documentul sursă (PDF)</span>
            </a>
          </div>
        </div>

        {/* 3 headline facts from PDF p. 2 */}
        <div className="grid grid-cols-3 gap-3 shrink-0 lg:w-[340px]">
          <div className="bg-white/10 border border-white/15 rounded-md p-3">
            <p className="text-xl sm:text-2xl font-bold tabular-nums">0 lei</p>
            <p className="text-[10.5px] text-slate-200 mt-0.5 leading-snug">
              cost suplimentar (licențe M365 existente)
            </p>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-md p-3">
            <p className="text-xl sm:text-2xl font-bold tabular-nums">0</p>
            <p className="text-[10.5px] text-slate-200 mt-0.5 leading-snug">
              instalări (browser sau telefon)
            </p>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-md p-3">
            <p className="text-xl sm:text-2xl font-bold tabular-nums">3 avize</p>
            <p className="text-[10.5px] text-slate-200 mt-0.5 leading-snug">
              în ordinea art. 40 din Regulament
            </p>
          </div>
        </div>
      </section>

      {/* Live Pilot KPIs (Strictly real Firestore values) */}
      <section className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <p className="text-[11px] text-slate-500">Total rapoarte</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
            {totalCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <p className="text-[11px] text-slate-500">În circuit acum</p>
          <p className="text-2xl font-bold text-[#1E3A5F] tabular-nums mt-0.5">
            {pendingTotal}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
            T:{pendingTitular} · SME:{pendingSme} · D:{pendingDean}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <p className="text-[11px] text-slate-500">Aprobate final</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-0.5">
            {approvedCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <p className="text-[11px] text-slate-500">Respinse automat</p>
          <p className="text-2xl font-bold text-red-700 tabular-nums mt-0.5">
            {autoRejectedCount}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">limită 3/an</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <p className="text-[11px] text-slate-500">Timp mediu</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
            {avgResolutionLabel}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {finalized.length} finalizate
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <p className="text-[11px] text-slate-500">Scenarii &amp; Faza 0</p>
          <p className="text-2xl font-bold text-[#1E3A5F] tabular-nums mt-0.5">
            {scenariosCompleted}/6
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
            pregătire: {readinessCompleted}/{readinessTotal}
          </p>
        </div>
      </section>

      {/* Official Flow Diagram (PDF p. 3) */}
      <section className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Circuitul oficial impus de art. 40 din Regulament
            </h3>
            <p className="text-[11.5px] text-slate-500">
              Orice decizie (inclusiv respingerea automată sau la titular) generează un PDF trasabil.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Temei: {config.councilResolutionNumber}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-stretch">
          {[
            { step: '1. Student', desc: 'Depune în portal / Forms + declarație', tone: 'border-slate-300 bg-slate-50' },
            { step: '2. Verificare', desc: 'Calcul automat max. 3/an', tone: 'border-sky-300 bg-sky-50/70' },
            { step: '3. Titular(i)', desc: 'Aviz individual pe disciplină', tone: 'border-amber-300 bg-amber-50/70' },
            { step: '4. SME', desc: 'Aviz + număr înregistrare', tone: 'border-sky-300 bg-sky-50/70' },
            { step: '5. Decan', desc: 'Aprobă / Respinge electronic', tone: 'border-[#1E3A5F] bg-[#1E3A5F]/5' },
            { step: '6. PDF Final', desc: 'Arhivat + tabel circuit electronic', tone: 'border-emerald-300 bg-emerald-50/70' },
          ].map((node, idx) => (
            <div
              key={node.step}
              className={`relative border rounded-md p-3 flex flex-col justify-between ${node.tone}`}
            >
              <p className="text-xs font-bold text-slate-900">{node.step}</p>
              <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                {node.desc}
              </p>
              {idx < 5 && (
                <ArrowRight
                  aria-hidden="true"
                  className="hidden sm:block w-3.5 h-3.5 text-slate-400 absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 bg-white rounded-full"
                />
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-[11.5px] text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">
                Ce ține loc de semnătură (semnătură electronică simplă)
              </p>
              <p>
                Identitatea din contul <span className="font-mono">@afahc.ro</span> cu MFA,
                bifa explicită de asumare înainte de trimitere, aprobările nominale
                legate de cont, ID unic pe fiecare etapă și Hotărârea Consiliului Facultății.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-[11.5px] text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">
                Limite asumate transparent (ce NU face soluția)
              </p>
              <p>
                Nu înlocuiește semnătura calificată pentru acte externe (transfer,
                retragere, rapoarte către Rector). PDF-ul nu are sigiliu criptografic;
                integritatea se bazează pe permisiuni, retenție record și jurnalul Purview.
                Fluxul Power Automate are limita de 30 de zile.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Option Comparison Table (PDF p. 4) */}
      <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            De ce această soluție și nu alta (comparație 5 variante)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 bg-slate-50/40">
                <th className="py-2.5 px-4">Variantă</th>
                <th className="py-2.5 px-4">Cost</th>
                <th className="py-2.5 px-4">Efort student</th>
                <th className="py-2.5 px-4">Dovadă la contestare</th>
                <th className="py-2.5 px-4">Valabil extern</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {OPTIONS_COMPARISON.map((row) => (
                <tr
                  key={row.variant}
                  className={
                    row.recommended ? 'bg-[#1E3A5F]/5 font-medium' : ''
                  }
                >
                  <td className="py-2.5 px-4 text-slate-900">
                    {row.variant}
                    {row.recommended && (
                      <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-[#1E3A5F]">
                        (Propunere)
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{row.cost}</td>
                  <td className="py-2.5 px-4 text-slate-700">{row.effort}</td>
                  <td className="py-2.5 px-4 text-slate-700">{row.evidence}</td>
                  <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                    {row.external}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Roadmap + Questions + Glossary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#1E3A5F]" />
              Planul de implementare (Fazele 0 → 5)
            </h3>
            <button
              type="button"
              onClick={() => onJumpToTab('config')}
              className="text-[11px] font-medium text-[#1E3A5F] hover:underline cursor-pointer"
            >
              Bifează checklist →
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {ROADMAP_PHASES.map((item) => (
              <li key={item.phase} className="px-4 py-2.5 flex items-start gap-3">
                <span className="text-[10.5px] font-mono font-bold text-[#1E3A5F] bg-[#1E3A5F]/5 px-2 py-0.5 rounded shrink-0 mt-0.5">
                  {item.phase}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <span className="text-[10.5px] text-slate-500 whitespace-nowrap">
                      {item.duration}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {item.note}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="lg:col-span-6 space-y-5">
          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#1E3A5F]" />
                Întrebări pentru prima ședință
              </h3>
            </div>
            <ol className="divide-y divide-slate-100 list-decimal list-inside">
              {FIRST_MEETING_QUESTIONS.map((q) => (
                <li
                  key={q}
                  className="px-4 py-2.5 text-xs text-slate-700 leading-relaxed"
                >
                  {q}
                </li>
              ))}
            </ol>
          </section>

          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-[#1E3A5F]" />
                Glosar esențial
              </h3>
            </div>
            <dl className="divide-y divide-slate-100">
              {GLOSSARY_TERMS.map((g) => (
                <div key={g.term} className="px-4 py-2 flex flex-col sm:flex-row sm:gap-3">
                  <dt className="text-[11px] font-semibold text-slate-900 sm:w-44 shrink-0">
                    {g.term}
                  </dt>
                  <dd className="text-[11px] text-slate-600">{g.def}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      {/* Quick actions footer for live meeting */}
      <section className="bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Demonstrație live: parcurgeți etapele reale din meniul de sus sau exportați livrabilele tehnice.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onJumpToTab('catalog')}
            className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
          >
            Vezi cele 6 scenarii
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab('html')}
            className="px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162d4a] cursor-pointer"
          >
            Șablon HTML Power Automate
          </button>
        </div>
      </section>
    </div>
  );
}
