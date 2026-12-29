import { useEffect } from 'react';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  A4FontSizes,
  A4SheetSettings,
  DEFAULT_A4_FONT_SIZES,
  SHEET_LABELS,
  SheetLanguage,
} from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: A4SheetSettings;
  onChange: (next: A4SheetSettings) => void;
  onResetDefaults: () => void;
}

interface FontSizeFieldDef {
  key: keyof A4FontSizes;
  label: string;
  min: number;
  max: number;
  step: number;
}

interface FontSizeGroupDef {
  title: string;
  fields: FontSizeFieldDef[];
}

const FONT_SIZE_GROUPS: FontSizeGroupDef[] = [
  {
    title: 'En-tête',
    fields: [
      { key: 'headerLeft', label: 'En-tête gauche', min: 6, max: 16, step: 0.2 },
      { key: 'headerRight', label: 'En-tête droite', min: 6, max: 16, step: 0.2 },
    ],
  },
  {
    title: 'Carte & Légende',
    fields: [
      { key: 'mapTitle', label: 'Titre du plan', min: 7, max: 20, step: 0.5 },
      { key: 'legendTitle', label: 'Légende — titre', min: 4.5, max: 13, step: 0.2 },
      { key: 'legendItem', label: 'Légende — éléments', min: 4, max: 11, step: 0.2 },
      { key: 'areaLabel', label: 'Superficie — libellé', min: 4.5, max: 12, step: 0.2 },
      { key: 'areaValue', label: 'Superficie — valeur', min: 4.5, max: 13, step: 0.2 },
    ],
  },
  {
    title: 'Boussole & Échelle',
    fields: [
      { key: 'compass', label: 'Boussole (N / M)', min: 5, max: 14, step: 0.2 },
      { key: 'scaleLabel', label: 'Échelle', min: 5, max: 14, step: 0.2 },
      { key: 'scaleBar', label: 'Barre d’échelle', min: 4, max: 10, step: 0.2 },
    ],
  },
  {
    title: 'Coordonnées',
    fields: [
      { key: 'coordTitle', label: 'Titre des coordonnées', min: 6, max: 18, step: 0.5 },
      { key: 'coordSubtitle', label: 'Sous-titre (à côté)', min: 5, max: 15, step: 0.5 },
      { key: 'coordTableHeader', label: 'Tableau — en-tête', min: 4.5, max: 13, step: 0.2 },
      { key: 'coordTableBody', label: 'Tableau — valeurs', min: 4.5, max: 13, step: 0.2 },
    ],
  },
];

function clampFontSize(value: number, min: number, max: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  return Math.round(clamped * 10) / 10;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  onResetDefaults,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const setLanguage = (language: SheetLanguage) => {
    onChange({
      ...settings,
      language,
    });
  };

  const setFontSize = (key: keyof A4FontSizes, value: number, min: number, max: number) => {
    onChange({
      ...settings,
      fontSizes: {
        ...settings.fontSizes,
        [key]: clampFontSize(value, min, max),
      },
    });
  };

  const activeLabels = SHEET_LABELS[settings.language];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Paramètres du plan A4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88dvh] bg-white border border-black shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-black px-3 sm:px-4 h-12 flex items-center justify-between gap-2 bg-white">
          <h2 className="text-sm sm:text-base font-bold text-black truncate">Paramètres</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="inline-flex items-center justify-center gap-1.5 border border-black bg-white text-black px-3 min-h-[38px] text-xs font-medium hover:bg-black hover:text-white active:bg-neutral-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Fermer</span>
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 min-h-0 overflow-y-auto scroll-touch p-4 sm:p-5 space-y-6">
          {/* Language switch for main A4 sheet labels only */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-black">Libellés A4</h3>
                <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                  {activeLabels.coordTitle} · {activeLabels.scale} · {activeLabels.area} ·{' '}
                  {activeLabels.legend}
                </p>
              </div>
              <div
                className="inline-flex border border-black shrink-0"
                role="group"
                aria-label="Langue des libellés principaux sur la feuille A4"
              >
                <button
                  type="button"
                  onClick={() => setLanguage('fr')}
                  aria-pressed={settings.language === 'fr'}
                  className={`min-h-[40px] lg:min-h-[32px] px-4 lg:px-3.5 text-xs font-semibold cursor-pointer transition-colors ${
                    settings.language === 'fr'
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-neutral-100'
                  }`}
                >
                  FR
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('ar')}
                  aria-pressed={settings.language === 'ar'}
                  className={`min-h-[40px] lg:min-h-[32px] px-4 lg:px-3.5 text-xs font-semibold border-l border-black cursor-pointer transition-colors ${
                    settings.language === 'ar'
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-neutral-100'
                  }`}
                >
                  AR
                </button>
              </div>
            </div>
          </section>

          {/* Font sizes per section */}
          {FONT_SIZE_GROUPS.map((group) => (
            <section key={group.title} className="space-y-3 pt-4 border-t border-neutral-200">
              <h3 className="text-xs font-semibold text-neutral-500">{group.title}</h3>
              <div className="space-y-3.5">
                {group.fields.map((field) => {
                  const val = settings.fontSizes[field.key];
                  const defVal = DEFAULT_A4_FONT_SIZES[field.key];
                  const isChanged = Math.abs(val - defVal) >= 0.05;

                  return (
                    <div key={field.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-black">
                          {field.label}
                          {isChanged && (
                            <span className="ml-1.5 text-[11px] font-normal text-neutral-400">
                              (défaut {defVal.toFixed(1)})
                            </span>
                          )}
                        </span>
                        <span className="font-mono-tabular font-semibold text-black shrink-0">
                          {val.toFixed(1)} pt
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFontSize(field.key, val - field.step, field.min, field.max)}
                          disabled={val <= field.min}
                          aria-label={`Réduire ${field.label}`}
                          className="h-9 w-9 lg:h-7 lg:w-7 flex items-center justify-center border border-neutral-300 bg-white text-black hover:border-black hover:bg-neutral-100 active:bg-neutral-200 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                        >
                          <Minus className="w-3.5 h-3.5" strokeWidth={2} />
                        </button>

                        <input
                          type="range"
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={val}
                          onChange={(e) =>
                            setFontSize(field.key, Number(e.target.value), field.min, field.max)
                          }
                          className="cad-range flex-1 accent-black cursor-pointer"
                          aria-label={`Taille de police : ${field.label}`}
                        />

                        <button
                          type="button"
                          onClick={() => setFontSize(field.key, val + field.step, field.min, field.max)}
                          disabled={val >= field.max}
                          aria-label={`Agrandir ${field.label}`}
                          className="h-9 w-9 lg:h-7 lg:w-7 flex items-center justify-center border border-neutral-300 bg-white text-black hover:border-black hover:bg-neutral-100 active:bg-neutral-200 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Footer actions */}
        <div className="shrink-0 border-t border-black px-3 sm:px-4 py-2.5 bg-white pb-safe flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 border border-neutral-400 bg-white text-black min-h-[42px] lg:min-h-[36px] px-3.5 text-xs font-medium hover:border-black hover:bg-neutral-100 active:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Par défaut</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center border border-black bg-black text-white min-h-[42px] lg:min-h-[36px] px-5 text-xs font-medium hover:bg-neutral-800 active:bg-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Terminé
          </button>
        </div>
      </div>
    </div>
  );
}
