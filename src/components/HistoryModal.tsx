import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Trash2, X } from 'lucide-react';
import { computePolygonAreaM2, formatAreaM2 } from '../layout';
import { HistoryEntry } from '../types';

interface HistoryModalProps {
  open: boolean;
  onClose: () => void;
  entries: HistoryEntry[];
  onApply: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
}

function formatSavedDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}

export function HistoryModal({
  open,
  onClose,
  entries,
  onApply,
  onDelete,
}: HistoryModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSelectedId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedId) {
          setSelectedId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, selectedId]);

  if (!open) return null;

  const selectedEntry = entries.find((e) => e.id === selectedId) ?? null;

  const handleApplySelected = () => {
    if (!selectedEntry) return;
    onApply(selectedEntry);
    setSelectedId(null);
    onClose();
  };

  const handleDeleteSelected = () => {
    if (!selectedEntry) return;
    onDelete(selectedEntry.id);
    setSelectedId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Historique des plans"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] bg-white border border-black shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-black px-3 sm:px-4 h-12 flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            {selectedEntry && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Retour à la liste"
                className="min-h-[38px] min-w-[38px] -ml-1 inline-flex items-center justify-center text-black hover:bg-neutral-100 active:bg-neutral-200 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={2} />
              </button>
            )}
            <h2 className="text-sm sm:text-base font-bold text-black truncate">
              {selectedEntry ? selectedEntry.title : `Historique · ${entries.length}`}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l’historique"
            className="inline-flex items-center justify-center gap-1.5 border border-black bg-white text-black px-3 min-h-[38px] text-xs font-medium hover:bg-black hover:text-white active:bg-neutral-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Fermer</span>
          </button>
        </div>

        {/* Body */}
        {!selectedEntry ? (
          <div className="flex-1 min-h-0 overflow-y-auto scroll-touch divide-y divide-neutral-200">
            {entries.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-1">
                <p className="text-sm font-medium text-black">Aucun plan enregistré</p>
                <p className="text-xs text-neutral-500">
                  Appuyez sur Save pour enregistrer le plan actuel dans l’historique.
                </p>
              </div>
            ) : (
              entries.map((entry) => {
                const area = computePolygonAreaM2(entry.data.coordinates);
                const ptCount = entry.data.coordinates.filter(
                  (pt) => pt.x.trim() !== '' || pt.y.trim() !== '',
                ).length;
                const dateLabel = formatSavedDate(entry.savedAt);

                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 px-3 sm:px-4 py-1 hover:bg-neutral-50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(entry.id)}
                      className="flex-1 min-w-0 text-left py-2.5 min-h-[52px] cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-black truncate">
                        {entry.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 font-mono-tabular">
                        {dateLabel && <span>{dateLabel}</span>}
                        <span aria-hidden="true">·</span>
                        <span>{ptCount} pts</span>
                        {area !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatAreaM2(area)}</span>
                          </>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(entry.id)}
                      aria-label={`Supprimer ${entry.title}`}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center border border-transparent text-neutral-400 hover:border-neutral-300 hover:text-black active:bg-neutral-100 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <DetailView
            entry={selectedEntry}
            onApply={handleApplySelected}
            onCancel={() => setSelectedId(null)}
            onDelete={handleDeleteSelected}
          />
        )}
      </div>
    </div>
  );
}

interface DetailViewProps {
  entry: HistoryEntry;
  onApply: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

function DetailView({ entry, onApply, onCancel, onDelete }: DetailViewProps) {
  const { data } = entry;
  const area = computePolygonAreaM2(data.coordinates);
  const dateLabel = formatSavedDate(entry.savedAt);
  const leftFilled = data.topLeft.filter((f) => f.label.trim() || f.value.trim());
  const rightFilled = data.topRight.filter((f) => f.label.trim() || f.value.trim());
  const coordsFilled = data.coordinates.filter((pt) => pt.x.trim() || pt.y.trim());

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto scroll-touch p-4 sm:p-5 space-y-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 font-mono-tabular">
            {dateLabel && <span>{dateLabel}</span>}
            {area !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatAreaM2(area)}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{data.scaleMode === 'scale' ? '1:N' : 'Ajuster'}</span>
            {data.legendEnabled && data.legendItems.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{data.legendItems.length} clés</span>
              </>
            )}
          </div>
          <p className="text-xs text-neutral-600">
            Voulez-vous appliquer ces données au plan actuel pour les modifier ?
          </p>
        </div>

        {(leftFilled.length > 0 || rightFilled.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-neutral-200">
            {leftFilled.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-neutral-500">En-tête gauche</h3>
                <dl className="space-y-1 text-xs">
                  {leftFilled.map((f) => (
                    <div key={f.id} className="flex gap-1.5">
                      <dt className="font-semibold text-black shrink-0">
                        {f.label.trim() || '—'} :
                      </dt>
                      <dd className="text-neutral-700 break-words">{f.value.trim() || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {rightFilled.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-neutral-500">En-tête droite</h3>
                <dl className="space-y-1 text-xs">
                  {rightFilled.map((f) => (
                    <div key={f.id} className="flex gap-1.5">
                      <dt className="font-semibold text-black shrink-0">
                        {f.label.trim() || '—'} :
                      </dt>
                      <dd className="text-neutral-700 break-words whitespace-pre-line">
                        {f.value.trim() || '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        )}

        <div className="space-y-2 pt-3 border-t border-neutral-200">
          <div className="flex items-center justify-between text-xs">
            <h3 className="font-semibold text-neutral-500">
              Coordonnées (m) · {coordsFilled.length}
            </h3>
            {data.coordTitleLine1.trim() && (
              <span className="text-neutral-500 truncate max-w-[60%]">
                {data.coordTitleLine1}
                {data.coordTitleLine2.trim() ? ` · ${data.coordTitleLine2}` : ''}
              </span>
            )}
          </div>

          {coordsFilled.length === 0 ? (
            <p className="text-xs text-neutral-500">Aucune coordonnée enregistrée.</p>
          ) : (
            <div className="border border-neutral-300 overflow-hidden">
              <table className="w-full text-xs font-mono-tabular">
                <thead className="bg-neutral-100 border-b border-neutral-300">
                  <tr>
                    <th className="py-1.5 px-2 text-center font-semibold text-black w-10">N°</th>
                    <th className="py-1.5 px-2 text-right font-semibold text-black">X (m)</th>
                    <th className="py-1.5 px-2 text-right font-semibold text-black">Y (m)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {coordsFilled.map((pt, idx) => (
                    <tr key={pt.id}>
                      <td className="py-1.5 px-2 text-center text-neutral-500">{idx + 1}</td>
                      <td className="py-1.5 px-2 text-right text-black">{pt.x || '—'}</td>
                      <td className="py-1.5 px-2 text-right text-black">{pt.y || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div className="shrink-0 border-t border-black px-3 sm:px-4 py-2.5 bg-white pb-safe flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center gap-1.5 min-h-[42px] lg:min-h-[36px] px-2.5 text-xs font-medium text-neutral-500 hover:text-black transition-colors cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Supprimer</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="border border-neutral-400 bg-white text-black min-h-[42px] lg:min-h-[36px] px-4 text-xs font-medium hover:border-black active:bg-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Non
          </button>
          <button
            type="button"
            onClick={onApply}
            className="inline-flex items-center gap-1.5 border border-black bg-black text-white min-h-[42px] lg:min-h-[36px] px-4 text-xs font-medium hover:bg-neutral-800 active:bg-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>Appliquer</span>
          </button>
        </div>
      </div>
    </>
  );
}
