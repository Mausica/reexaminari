import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, Check, PenTool, Save, Trash2, Upload, X } from 'lucide-react';
import { SignaturePad } from '../components/SignaturePad.tsx';
import {
  loadSettingsAndTemplates,
  saveInstitutionSettingsDoc,
  saveTemplateDoc,
} from '../lib/firestoreService.ts';
import type {
  CertificateTemplate,
  CertificateTypeId,
  InstitutionSettings,
} from '../shared/types.ts';
import { CERTIFICATE_TYPE_IDS } from '../shared/validation.ts';

export function SecretariatSettings() {
  const [settings, setSettings] = useState<InstitutionSettings | null>(null);
  const [templates, setTemplates] = useState<Record<
    CertificateTypeId,
    CertificateTemplate
  > | null>(null);
  const [activeType, setActiveType] =
    useState<CertificateTypeId>('salubrizare');
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await loadSettingsAndTemplates(true);
      setSettings(cfg.settings);
      setTemplates(cfg.templates);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la încărcarea setărilor.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleImageUpload = (
    e: ChangeEvent<HTMLInputElement>,
    field: 'signatureImageDataUrl' | 'stampImageDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Sunt acceptate doar imagini PNG, JPEG sau WebP.');
      return;
    }
    if (file.size > 400 * 1024) {
      setError('Imaginea nu trebuie să depășească 400 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && settings) {
        setSettings({ ...settings, [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveInstitution = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setError(null);
    setSuccess(null);
    try {
      await saveInstitutionSettingsDoc(settings);
      setSuccess('Datele instituționale au fost salvate.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la salvare.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!templates) return;
    setSavingTemplate(true);
    setError(null);
    setSuccess(null);
    try {
      await saveTemplateDoc(templates[activeType]);
      setSuccess('Șablonul a fost salvat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la salvare.');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleApplySignatureImage = async (dataUrl: string) => {
    if (!settings) return;
    const nextSettings: InstitutionSettings = {
      ...settings,
      signatureImageDataUrl: dataUrl,
    };
    setSettings(nextSettings);
    setShowSignaturePad(false);
    setSavingSettings(true);
    setError(null);
    setSuccess(null);
    try {
      await saveInstitutionSettingsDoc(nextSettings);
      setSuccess('Semnătura electronică a fost salvată.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la salvarea semnăturii.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading || !settings || !templates) {
    return (
      <main className="max-w-[1320px] mx-auto px-4 sm:px-8 py-12 text-center text-sm text-slate-500">
        Se încarcă...
      </main>
    );
  }

  const currentTpl = templates[activeType];

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 space-y-6">
      <h1 className="text-xl font-bold text-slate-900">
        Setări instituționale și șabloane
      </h1>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-5 py-3.5 flex items-center justify-between text-red-900 text-sm"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3.5 flex items-center justify-between text-emerald-900 text-sm">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSaveInstitution}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Antet, semnatari și ștampilă
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Facultate
            </label>
            <input
              type="text"
              required
              value={settings.facultyLine}
              onChange={(e) =>
                setSettings({ ...settings, facultyLine: e.target.value })
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                An universitar
              </label>
              <input
                type="text"
                required
                value={settings.currentAcademicYear}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    currentAcademicYear: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 text-sm tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Următorul nr. înregistrare
              </label>
              <input
                type="number"
                min={1}
                required
                value={settings.nextSequenceNumber}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    nextSequenceNumber: Number(e.target.value) || 1,
                  })
                }
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Funcție semnatar 1
              </label>
              <input
                type="text"
                required
                value={settings.signatoryTitle}
                onChange={(e) =>
                  setSettings({ ...settings, signatoryTitle: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nume semnatar 1
              </label>
              <input
                type="text"
                required
                value={settings.signatoryName}
                onChange={(e) =>
                  setSettings({ ...settings, signatoryName: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Funcție semnatar 2
              </label>
              <input
                type="text"
                required
                value={settings.secondarySignatoryTitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    secondarySignatoryTitle: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nume semnatar 2
              </label>
              <input
                type="text"
                required
                value={settings.secondarySignatoryName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    secondarySignatoryName: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              {settings.signatureImageDataUrl ? (
                <div className="border border-slate-200 rounded-lg p-2 flex items-center justify-between">
                  <img
                    src={settings.signatureImageDataUrl}
                    alt="Semnătură"
                    className="h-8 object-contain"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        signatureImageDataUrl: undefined,
                      })
                    }
                    className="text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-1.5 px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Semnătură PNG</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) =>
                      handleImageUpload(e, 'signatureImageDataUrl')
                    }
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div>
              {settings.stampImageDataUrl ? (
                <div className="border border-slate-200 rounded-lg p-2 flex items-center justify-between">
                  <img
                    src={settings.stampImageDataUrl}
                    alt="Ștampilă"
                    className="h-8 object-contain"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({ ...settings, stampImageDataUrl: undefined })
                    }
                    className="text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-1.5 px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ștampilă PNG</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleImageUpload(e, 'stampImageDataUrl')}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowSignaturePad((v) => !v)}
              className="text-xs font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {showSignaturePad
                  ? 'Ascunde panoul de semnătură'
                  : 'Desenează sau generează semnătură electronică'}
              </span>
            </button>

            {showSignaturePad && (
              <div className="mt-3 pt-3 border-t border-slate-100">
                <SignaturePad
                  signatoryName={settings.signatoryName}
                  onApplySignature={(url) => void handleApplySignatureImage(url)}
                />
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{savingSettings ? 'Se salvează...' : 'Salvează'}</span>
            </button>
          </div>
        </form>

        <form
          onSubmit={handleSaveTemplate}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Șabloane adeverințe
          </h2>

          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg">
            {CERTIFICATE_TYPE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveType(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  activeType === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {templates[id].label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Titlu tip adeverință
              </label>
              <input
                type="text"
                required
                value={currentTpl.label}
                onChange={(e) =>
                  setTemplates({
                    ...templates,
                    [activeType]: { ...currentTpl, label: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Paragraf 1
              </label>
              <textarea
                rows={4}
                required
                value={currentTpl.bodyParagraph1}
                onChange={(e) =>
                  setTemplates({
                    ...templates,
                    [activeType]: {
                      ...currentTpl,
                      bodyParagraph1: e.target.value,
                    },
                  })
                }
                className="w-full px-3.5 py-2 text-sm leading-relaxed border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Paragraf 2
              </label>
              <textarea
                rows={2}
                required
                value={currentTpl.bodyParagraph2}
                onChange={(e) =>
                  setTemplates({
                    ...templates,
                    [activeType]: {
                      ...currentTpl,
                      bodyParagraph2: e.target.value,
                    },
                  })
                }
                className="w-full px-3.5 py-2 text-sm leading-relaxed border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingTemplate}
              className="px-4 py-2 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>
                {savingTemplate ? 'Se salvează...' : 'Salvează șablonul'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
