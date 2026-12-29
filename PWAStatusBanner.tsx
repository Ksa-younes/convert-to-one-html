import React, { useState } from 'react';
import { WifiOff, RefreshCw, Download, Check, Share, X } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAStatusBanner: React.FC = () => {
  const { isOnline, justReconnected } = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  return (
    <>
      {/* Offline Alert Bar */}
      {!isOnline && (
        <div className="w-full bg-[#78350F] text-[#FEF3C7] px-4 py-1.5 text-xs font-medium flex items-center justify-between border-b border-[#92400E] z-40 select-none">
          <div className="flex items-center gap-2 mx-auto">
            <WifiOff className="w-3.5 h-3.5 text-[#FDE68A] animate-pulse" />
            <span>Mode Hors-Ligne Actif — Vos données (999MB+) et fonctionnalités fonctionnent à 100%.</span>
          </div>
        </div>
      )}

      {/* Just Reconnected Notification Bar */}
      {isOnline && justReconnected && (
        <div className="w-full bg-[#14532D] text-[#DCFCE7] px-4 py-1.5 text-xs font-medium flex items-center justify-between border-b border-[#166534] z-40 select-none animate-fadeIn">
          <div className="flex items-center gap-2 mx-auto">
            <RefreshCw className="w-3.5 h-3.5 text-[#86EFAC] animate-spin" />
            <span>Connexion internet rétablie — Vérification et synchronisation de la dernière version du serveur en cours...</span>
          </div>
        </div>
      )}

      {/* iOS Safari Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm bg-white border-2 border-neutral-900 p-6 shadow-2xl relative">
            <button
              onClick={() => setShowIOSModal(false)}
              className="absolute top-3 right-3 text-neutral-500 hover:text-neutral-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-semibold text-[#4A0E17] mb-2" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Installer sur iPhone / iPad
            </h3>
            <p className="text-xs text-neutral-600 mb-4 leading-relaxed">
              Pour utiliser Roya Nova Système hors-ligne comme une application native :
            </p>
            <ol className="text-xs text-neutral-800 space-y-2 mb-5 list-decimal list-inside">
              <li>Appuyez sur le bouton <strong className="inline-flex items-center gap-1 font-semibold text-[#4A0E17]"><Share className="w-3.5 h-3.5 inline" /> Partager</strong> dans Safari.</li>
              <li>Faites défiler vers le bas et touchez <strong>Sur l'écran d'accueil</strong>.</li>
              <li>Confirmez en appuyant sur <strong>Ajouter</strong> en haut à droite.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2 bg-[#4A0E17] text-white text-xs font-semibold hover:bg-[#380910] cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="h-9 px-3 flex items-center gap-1.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/30 transition-colors cursor-pointer rounded-none"
        title="Installer l'application sur votre appareil pour un accès hors-ligne instantané"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Installer l'app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSModal(true)}
          className="h-9 px-3 flex items-center gap-1.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/30 transition-colors cursor-pointer rounded-none"
          title="Installer sur iOS"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Installer (iOS)</span>
        </button>

        {showIOSModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm bg-white border-2 border-neutral-900 p-6 shadow-2xl relative text-neutral-900">
              <button
                onClick={() => setShowIOSModal(false)}
                className="absolute top-3 right-3 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-semibold text-[#4A0E17] mb-2" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                Installer sur iPhone / iPad
              </h3>
              <p className="text-xs text-neutral-600 mb-4 leading-relaxed">
                Pour utiliser Roya Nova Système hors-ligne :
              </p>
              <ol className="text-xs text-neutral-800 space-y-2 mb-5 list-decimal list-inside">
                <li>Appuyez sur le bouton <strong>Partager</strong> dans Safari.</li>
                <li>Touchez <strong>Sur l'écran d'accueil</strong>.</li>
                <li>Appuyez sur <strong>Ajouter</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="w-full py-2 bg-[#4A0E17] text-white text-xs font-semibold hover:bg-[#380910] cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
