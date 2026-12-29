import React, { useState, useRef, useEffect } from 'react';
import { Download, Upload, CheckCircle2, AlertCircle, Database, ShieldCheck, FileCheck, HardDriveDownload, HardDriveUpload, AlertTriangle, RefreshCw } from 'lucide-react';
import { storage, SmartMergeReport, FullTransferReport } from '../../services/storage';

export const SettingsPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const transferFileInputRef = useRef<HTMLInputElement>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [transferDownloadSuccess, setTransferDownloadSuccess] = useState<string | null>(null);
  const [uploadReport, setUploadReport] = useState<SmartMergeReport | null>(null);
  const [transferReport, setTransferReport] = useState<FullTransferReport | null>(null);
  const [pendingTransfer, setPendingTransfer] = useState<{
    filename: string;
    rawJson: any;
    indexedDBKeys: number;
    localStorageKeys: number;
    clientsCount: number;
    creditsCount: number;
    exportedAt: string | null;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Live storage statistics
  const [stats, setStats] = useState(() => getStorageStats());

  function getStorageStats() {
    const data = storage.getAllData();
    const clients = Array.isArray(data.client_profiles) ? data.client_profiles.length : 0;
    const credits = Array.isArray(data.credit_clients) ? data.credit_clients.length : 0;
    const lastBackup = storage.get<string | null>('last_backup_download', null);
    return { clients, credits, lastBackup };
  }

  const refreshStats = () => {
    setStats(getStorageStats());
  };

  useEffect(() => {
    const handleStorageChange = () => {
      refreshStats();
    };
    window.addEventListener('roya_nova_storage_change', handleStorageChange);
    return () => window.removeEventListener('roya_nova_storage_change', handleStorageChange);
  }, []);

  const handleDownloadBackup = () => {
    try {
      setErrorMessage(null);
      setUploadReport(null);
      setTransferReport(null);
      setTransferDownloadSuccess(null);
      const res = storage.downloadBackup();
      refreshStats();
      setDownloadSuccess(
        `Sauvegarde réussie ! Le fichier "${res.filename}" a été téléchargé avec l'intégralité des données (${res.totalItems} enregistrements).`
      );
      setTimeout(() => setDownloadSuccess(null), 8000);
    } catch (err: any) {
      setErrorMessage(`Erreur lors du téléchargement : ${err?.message || 'Erreur inconnue'}`);
    }
  };

  const handleUploadClick = () => {
    setErrorMessage(null);
    setDownloadSuccess(null);
    setTransferDownloadSuccess(null);
    setTransferReport(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setDownloadSuccess(null);
    setTransferDownloadSuccess(null);
    setUploadReport(null);
    setTransferReport(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        const report = storage.smartMergeBackup(parsed);
        setUploadReport(report);
        refreshStats();
      } catch (err: any) {
        setErrorMessage(
          `Impossible de lire le fichier : ${err?.message || 'Vérifiez qu\'il s\'agit bien d\'un fichier JSON de sauvegarde valide.'}`
        );
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setErrorMessage("Erreur lors de la lecture du fichier sur votre ordinateur.");
      setIsProcessing(false);
    };

    reader.readAsText(file);
  };

  const handleDownloadFullTransfer = async () => {
    try {
      setIsProcessing(true);
      setErrorMessage(null);
      setDownloadSuccess(null);
      setUploadReport(null);
      setTransferReport(null);
      const res = await storage.downloadFullTransfer();
      setTransferDownloadSuccess(
        `Transfert complet exporté ! "${res.filename}" contient ${res.indexedDBKeys} clé(s) IndexedDB et ${res.localStorageKeys} clé(s) localStorage (${res.clientsCount} clients, ${res.creditsCount} crédits) copiées à l'identique.`
      );
    } catch (err: any) {
      setErrorMessage(`Erreur lors de l'export complet : ${err?.message || 'Erreur inconnue'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTransferUploadClick = () => {
    setErrorMessage(null);
    setDownloadSuccess(null);
    setTransferDownloadSuccess(null);
    setUploadReport(null);
    setTransferReport(null);
    if (transferFileInputRef.current) {
      transferFileInputRef.current.value = '';
      transferFileInputRef.current.click();
    }
  };

  const handleTransferFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setDownloadSuccess(null);
    setTransferDownloadSuccess(null);
    setUploadReport(null);
    setTransferReport(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        const summary = storage.inspectTransferPayload(parsed);
        setPendingTransfer({
          filename: file.name,
          rawJson: parsed,
          indexedDBKeys: summary.indexedDBKeys,
          localStorageKeys: summary.localStorageKeys,
          clientsCount: summary.clientsCount,
          creditsCount: summary.creditsCount,
          exportedAt: summary.exportedAt,
        });
      } catch (err: any) {
        setErrorMessage(
          `Impossible de lire le fichier de transfert : ${err?.message || 'Fichier JSON invalide.'}`
        );
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setErrorMessage("Erreur lors de la lecture du fichier sur votre ordinateur.");
      setIsProcessing(false);
    };

    reader.readAsText(file);
  };

  const handleConfirmFullTransfer = async () => {
    if (!pendingTransfer) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const report = await storage.restoreFullTransfer(pendingTransfer.rawJson);
      setPendingTransfer(null);
      setTransferReport(report);
      refreshStats();
    } catch (err: any) {
      setPendingTransfer(null);
      setErrorMessage(`Erreur lors du transfert complet : ${err?.message || 'Erreur inconnue'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return 'Aucune sauvegarde téléchargée récemment';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="w-full flex-1 flex flex-col bg-[#FDFBF7] rounded-none font-noto">
      {/* Top Banner / Header section */}
      <div className="w-full px-8 py-6 border-b border-[#e5e0d8] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#4A0E17]/10 flex items-center justify-center rounded-none text-[#4A0E17]">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-medium text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Sauvegarde & Restauration des Données
            </h1>
            <p className="text-xs text-neutral-500 font-noto">
              Exportation et importation sécurisée de l'ensemble de votre système Roya Nova
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-none font-medium">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Stockage Local & Hors-Ligne Sécurisé</span>
        </div>
      </div>

      <div className="w-full max-w-4xl mx-auto px-6 py-8 flex-1 flex flex-col justify-center space-y-6">
        {/* Success feedback for Download */}
        {downloadSuccess && (
          <div className="w-full p-4 bg-emerald-50 border-2 border-emerald-600 text-emerald-900 rounded-none flex items-start gap-3 animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">{downloadSuccess}</p>
              <p className="text-xs text-emerald-700 mt-1">
                Le fichier porte toujours le nom fixe <code className="bg-emerald-100 px-1 py-0.5 font-bold">roya-nova-backup.json</code> afin de remplacer automatiquement l'ancienne version dans votre dossier.
              </p>
            </div>
          </div>
        )}

        {/* Success feedback for Raw Full Transfer Download */}
        {transferDownloadSuccess && (
          <div className="w-full p-4 bg-neutral-900 border-2 border-neutral-900 text-white rounded-none flex items-start gap-3 animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">{transferDownloadSuccess}</p>
              <p className="text-xs text-neutral-300 mt-1">
                Ouvrez le nouveau lien (vide), cliquez sur « Importer le Transfert Complet » et sélectionnez ce fichier.
              </p>
            </div>
          </div>
        )}

        {/* Detailed feedback for Upload / Smart Merge */}
        {uploadReport && (
          <div className="w-full p-5 bg-white border-2 border-neutral-900 rounded-none shadow-sm animate-fadeIn">
            <div className="flex items-center gap-2 text-emerald-700 mb-3 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>Fusion Intelligente Terminée avec Succès</span>
            </div>
            <p className="text-sm text-neutral-700 mb-4">{uploadReport.message}</p>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-neutral-200 text-center">
              <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-none">
                <span className="block text-xl font-bold text-emerald-800">{uploadReport.stats.added}</span>
                <span className="text-xs text-emerald-700 uppercase font-medium">Nouveautés Ajoutées</span>
              </div>
              <div className="bg-blue-50 border border-blue-200 p-2.5 rounded-none">
                <span className="block text-xl font-bold text-blue-800">{uploadReport.stats.updated}</span>
                <span className="text-xs text-blue-700 uppercase font-medium">Éléments Mis à Jour</span>
              </div>
              <div className="bg-neutral-100 border border-neutral-200 p-2.5 rounded-none">
                <span className="block text-xl font-bold text-neutral-700">{uploadReport.stats.skipped}</span>
                <span className="text-xs text-neutral-600 uppercase font-medium">Doublons Ignorés</span>
              </div>
            </div>

            <div className="mt-3 text-xs text-neutral-500 text-center">
              Aucun doublon n'a été créé. Vos données existantes sont intégralement préservées.
            </div>
          </div>
        )}

        {/* Detailed feedback for Raw Full Transfer Import */}
        {transferReport && (
          <div className="w-full p-5 bg-white border-2 border-neutral-900 rounded-none shadow-sm animate-fadeIn">
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Transfert Complet Exact Terminé</span>
              </div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-medium rounded-none cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Recharger l'application
              </button>
            </div>
            <p className="text-sm text-neutral-700 mb-4">
              Toutes les données ont été copiées à l'identique sans aucun filtrage ni vérification de doublons.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-neutral-200 text-center">
              <div className="bg-neutral-100 border border-neutral-300 p-2.5 rounded-none">
                <span className="block text-xl font-bold text-neutral-900">{transferReport.indexedDBKeys}</span>
                <span className="text-[11px] text-neutral-600 uppercase font-medium">Clés IndexedDB</span>
              </div>
              <div className="bg-neutral-100 border border-neutral-300 p-2.5 rounded-none">
                <span className="block text-xl font-bold text-neutral-900">{transferReport.localStorageKeys}</span>
                <span className="text-[11px] text-neutral-600 uppercase font-medium">Clés localStorage</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-none">
                <span className="block text-xl font-bold text-emerald-800">{transferReport.clientsCount}</span>
                <span className="text-[11px] text-emerald-700 uppercase font-medium">Clients</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-none">
                <span className="block text-xl font-bold text-emerald-800">{transferReport.creditsCount}</span>
                <span className="text-[11px] text-emerald-700 uppercase font-medium">Crédits</span>
              </div>
            </div>
          </div>
        )}

        {/* Error message */}
        {errorMessage && (
          <div className="w-full p-4 bg-red-50 border-2 border-red-600 text-red-900 rounded-none flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">Une erreur est survenue :</p>
              <p className="text-xs mt-1 text-red-700">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* The Two Main Action Cards & Buttons (Smart Merge) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 1. BUTTON 1: DOWNLOAD BACKUP */}
          <div className="bg-white border-2 border-neutral-900 p-6 flex flex-col justify-between rounded-none shadow-sm">
            <div>
              <div className="w-12 h-12 bg-[#4A0E17]/10 flex items-center justify-center text-[#4A0E17] mb-4">
                <Download className="w-6 h-6" />
              </div>
              <h2
                className="text-lg font-medium text-[#4A0E17] mb-2"
                style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              >
                1. Télécharger la Sauvegarde
              </h2>
              <p className="text-xs text-neutral-600 leading-relaxed mb-6">
                Exporte l'intégralité des données de l'application (clients, crédits) dans un fichier JSON unique nommé <strong className="text-neutral-900">roya-nova-backup.json</strong>.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadBackup}
              disabled={isProcessing}
              className="w-full py-3.5 px-4 bg-[#4A0E17] text-white hover:bg-[#380910] active:bg-[#28060b] transition-colors rounded-none font-medium text-sm flex items-center justify-center gap-2.5 cursor-pointer border-2 border-[#4A0E17] disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Télécharger le Fichier JSON</span>
            </button>
          </div>

          {/* 2. BUTTON 2: UPLOAD BACKUP */}
          <div className="bg-white border-2 border-neutral-900 p-6 flex flex-col justify-between rounded-none shadow-sm">
            <div>
              <div className="w-12 h-12 bg-[#4A0E17]/10 flex items-center justify-center text-[#4A0E17] mb-4">
                <Upload className="w-6 h-6" />
              </div>
              <h2
                className="text-lg font-medium text-[#4A0E17] mb-2"
                style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              >
                2. Téléverser la Sauvegarde
              </h2>
              <p className="text-xs text-neutral-600 leading-relaxed mb-6">
                Importe le fichier JSON avec système intelligent anti-doublons. Si une donnée existe déjà, elle est ignorée ; seules les nouveautés sont ajoutées sans rien écraser.
              </p>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".json,application/json"
              className="hidden"
            />

            <button
              type="button"
              onClick={handleUploadClick}
              disabled={isProcessing}
              className="w-full py-3.5 px-4 bg-white text-[#4A0E17] hover:bg-[#4A0E17]/5 active:bg-[#4A0E17]/10 transition-colors rounded-none font-medium text-sm flex items-center justify-center gap-2.5 cursor-pointer border-2 border-[#4A0E17] disabled:opacity-50"
            >
              <Upload className="w-4 h-4 text-[#4A0E17]" />
              <span>{isProcessing ? 'Traitement en cours...' : 'Téléverser le Fichier JSON'}</span>
            </button>
          </div>
        </div>

        {/* Raw Full Transfer Section (1:1 Exact Clone from 0 to a New Link) */}
        <div className="bg-white border-2 border-neutral-900 p-6 rounded-none shadow-sm space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-[#e5e0d8] pb-4 flex-wrap">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 bg-neutral-900 flex items-center justify-center text-white shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h2
                  className="text-lg font-medium text-neutral-900"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  Transfert Brut Complet (De 0 vers un Nouveau Lien)
                </h2>
                <p className="text-xs text-neutral-600 leading-relaxed mt-1">
                  Copie brute <strong>100% exacte</strong> de tout le stockage du navigateur (<code className="bg-neutral-100 px-1 py-0.5 font-semibold">IndexedDB</code> + <code className="bg-neutral-100 px-1 py-0.5 font-semibold">localStorage</code>). Aucun scan de doublons, aucun filtrage, aucun champ modifié : chaque clé et chaque caractère sont transférés tels quels.
                </p>
              </div>
            </div>
          </div>

          <input
            type="file"
            ref={transferFileInputRef}
            onChange={handleTransferFileChange}
            accept=".json,application/json"
            className="hidden"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={handleDownloadFullTransfer}
              disabled={isProcessing}
              className="w-full py-3.5 px-4 bg-neutral-900 text-white hover:bg-neutral-800 active:bg-black transition-colors rounded-none font-medium text-sm flex items-center justify-center gap-2.5 cursor-pointer border-2 border-neutral-900 disabled:opacity-50"
            >
              <HardDriveDownload className="w-4 h-4" />
              <span>Exporter Transfert Brut (JSON)</span>
            </button>

            <button
              type="button"
              onClick={handleTransferUploadClick}
              disabled={isProcessing}
              className="w-full py-3.5 px-4 bg-white text-neutral-900 hover:bg-neutral-100 active:bg-neutral-200 transition-colors rounded-none font-medium text-sm flex items-center justify-center gap-2.5 cursor-pointer border-2 border-neutral-900 disabled:opacity-50"
            >
              <HardDriveUpload className="w-4 h-4" />
              <span>{isProcessing ? 'Traitement en cours...' : 'Importer Transfert Brut (JSON)'}</span>
            </button>
          </div>
        </div>

        {/* Current Database Summary / Assurance Card */}
        <div className="bg-white border border-[#e5e0d8] p-5 rounded-none">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#e5e0d8]">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700 uppercase tracking-wider">
              <FileCheck className="w-4 h-4 text-[#4A0E17]" />
              <span>État Actuel des Données Enregistrées</span>
            </div>
            <div className="text-xs text-neutral-500">
              Dernier téléchargement : <strong className="text-neutral-700">{formatDate(stats.lastBackup)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="p-4 bg-[#FDFBF7] border border-[#e5e0d8]">
              <span className="block text-2xl font-bold text-[#4A0E17]">{stats.clients}</span>
              <span className="text-xs text-neutral-600 font-medium">Fiches Clients Enregistrées</span>
            </div>
            <div className="p-4 bg-[#FDFBF7] border border-[#e5e0d8]">
              <span className="block text-2xl font-bold text-[#4A0E17]">{stats.credits}</span>
              <span className="text-xs text-neutral-600 font-medium">Dossiers Crédit Actifs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Raw Full Transfer */}
      {pendingTransfer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border-2 border-neutral-900 rounded-none shadow-xl p-6 font-noto">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto mb-4 rounded-none">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3
              className="font-semibold text-lg text-neutral-900 text-center mb-2"
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            >
              Confirmer le transfert brut complet
            </h3>
            <p className="text-xs text-neutral-600 text-center mb-4">
              Ce fichier remplacera <strong>exactement</strong> toutes les données locales actuelles sans aucun scan de doublons.
            </p>

            <div className="bg-[#FDFBF7] border border-[#e5e0d8] p-3 mb-5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-neutral-500">Fichier :</span>
                <span className="font-semibold text-neutral-900 truncate max-w-[210px]">{pendingTransfer.filename}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Clés IndexedDB :</span>
                <span className="font-semibold text-neutral-900">{pendingTransfer.indexedDBKeys}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Clés localStorage :</span>
                <span className="font-semibold text-neutral-900">{pendingTransfer.localStorageKeys}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Clients / Crédits :</span>
                <span className="font-semibold text-[#4A0E17]">{pendingTransfer.clientsCount} / {pendingTransfer.creditsCount}</span>
              </div>
              {pendingTransfer.exportedAt && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Exporté le :</span>
                  <span className="font-medium text-neutral-800">{formatDate(pendingTransfer.exportedAt)}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPendingTransfer(null)}
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 border-2 border-neutral-300 text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmFullTransfer}
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 bg-neutral-900 text-white hover:bg-black text-sm rounded-none font-medium cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? 'Transfert...' : 'Tout remplacer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

