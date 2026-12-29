import React, { useState, useRef, useEffect } from 'react';
import { 
  FileText, Download, Check, Loader2, 
  AlertCircle, UserCheck, Eye, Sparkles, Plus, RotateCcw
} from 'lucide-react';
import { exportElementToPdf } from '../../utils/pdfExport';
import { storage } from '../../services/storage';
import { ClientProfile } from '../../types/clientProfile';

export type TemplateModel = 'A' | 'B' | 'C' | 'D' | 'E';
export type OrganismeType = 'assurances' | 'cnops' | 'cnss' | 'far' | 'standard';
export type DocType = 'FACTURE' | 'DEVIS';

export const PdfGeneratorPage: React.FC = () => {
  // Load saved draft synchronously from storage
  const savedDraft = storage.get<Record<string, any> | null>('pdf_generator_form_draft', null);

  const getYearFromDate = (dStr: string) => {
    try {
      const y = new Date(dStr).getFullYear();
      return isNaN(y) ? new Date().getFullYear() : y;
    } catch {
      return new Date().getFullYear();
    }
  };

  // Document Type & Model
  const [docType, setDocType] = useState<DocType>(() => savedDraft?.docType || 'FACTURE');
  const [templateModel, setTemplateModel] = useState<TemplateModel>(() => savedDraft?.templateModel || 'A');
  const [organisme, setOrganisme] = useState<OrganismeType>(() => savedDraft?.organisme || 'assurances');
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // Available clients from client profile management
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');

  useEffect(() => {
    const loadedClients = storage.get<ClientProfile[]>('client_profiles', []);
    setClients(loadedClients);
  }, []);

  // Invoice form state - constant RN prefix across all models
  const [date, setDate] = useState(() => savedDraft?.date || new Date().toISOString().split('T')[0]);
  const [factureNo, setFactureNo] = useState(() => {
    if (savedDraft?.factureNo) return savedDraft.factureNo;
    const counter = storage.get<number>('last_rn_invoice_counter', 1);
    const yr = new Date().getFullYear();
    return `RN${String(counter).padStart(4, '0')}/${yr}`;
  });

  const [nom, setNom] = useState(() => savedDraft?.nom || '');
  const [prenom, setPrenom] = useState(() => savedDraft?.prenom || '');
  const [tel, setTel] = useState(() => savedDraft?.tel || '');
  const [medecin, setMedecin] = useState(() => savedDraft?.medecin || '');

  // Modèle E specific: Société & ICE
  const [societe, setSociete] = useState(() => savedDraft?.societe || '');
  const [ice, setIce] = useState(() => savedDraft?.ice || '');

  // Vision de Loin
  const [odSph, setOdSph] = useState(() => savedDraft?.odSph || '');
  const [odCyl, setOdCyl] = useState(() => savedDraft?.odCyl || '');
  const [odAxe, setOdAxe] = useState(() => savedDraft?.odAxe || '');

  const [ogSph, setOgSph] = useState(() => savedDraft?.ogSph || '');
  const [ogCyl, setOgCyl] = useState(() => savedDraft?.ogCyl || '');
  const [ogAxe, setOgAxe] = useState(() => savedDraft?.ogAxe || '');

  // Vision de Près
  const [presOdSph, setPresOdSph] = useState(() => savedDraft?.presOdSph || '');
  const [presOdCyl, setPresOdCyl] = useState(() => savedDraft?.presOdCyl || '');
  const [presOdAxe, setPresOdAxe] = useState(() => savedDraft?.presOdAxe || '');

  const [presOgSph, setPresOgSph] = useState(() => savedDraft?.presOgSph || '');
  const [presOgCyl, setPresOgCyl] = useState(() => savedDraft?.presOgCyl || '');
  const [presOgAxe, setPresOgAxe] = useState(() => savedDraft?.presOgAxe || '');

  // Verre & Monture
  const [verreType, setVerreType] = useState(() => savedDraft?.verreType || '');
  const [verrePrix, setVerrePrix] = useState(() => savedDraft?.verrePrix || '');
  const [montureType, setMontureType] = useState(() => savedDraft?.montureType || '');
  const [monturePrix, setMonturePrix] = useState(() => savedDraft?.monturePrix || '');

  // Payment mode & TVA
  const [modePaiement, setModePaiement] = useState(() => savedDraft?.modePaiement || 'Espèce');
  const [tvaRate, setTvaRate] = useState<number>(() => savedDraft?.tvaRate ?? 0);

  // Smart toggle to hide unpopulated vision sections
  const [hideEmptyRows, setHideEmptyRows] = useState<boolean>(() => savedDraft?.hideEmptyRows ?? false);

  const invoiceRef = useRef<HTMLDivElement>(null);

  // Increment invoice counter by +1 and persist in storage
  const handleIncrementFactureNo = () => {
    let nextCounter = 1;
    const match = factureNo.match(/^RN(\d+)/i);
    if (match) {
      nextCounter = parseInt(match[1], 10) + 1;
    } else {
      const currentCounter = storage.get<number>('last_rn_invoice_counter', 1);
      nextCounter = currentCounter + 1;
    }
    storage.set('last_rn_invoice_counter', nextCounter);
    const yr = getYearFromDate(date);
    const newNum = `RN${String(nextCounter).padStart(4, '0')}/${yr}`;
    setFactureNo(newNum);
  };

  // Date change automatically updates year in RNxxxx/YYYY
  const handleDateChange = (newDate: string) => {
    setDate(newDate);
    setFactureNo((prev: string) => {
      const match = prev.match(/^(RN\d+)\/(\d{4})$/i);
      if (match) {
        const yr = getYearFromDate(newDate);
        return `${match[1]}/${yr}`;
      }
      return prev;
    });
  };

  // Switch template model - RN number remains constant
  const handleModelChange = (model: TemplateModel) => {
    setTemplateModel(model);
  };

  // Clear all fields for a new document
  const handleResetForm = () => {
    setNom('');
    setPrenom('');
    setTel('');
    setMedecin('');
    setSociete('');
    setIce('');
    setOdSph('');
    setOdCyl('');
    setOdAxe('');
    setOgSph('');
    setOgCyl('');
    setOgAxe('');
    setPresOdSph('');
    setPresOdCyl('');
    setPresOdAxe('');
    setPresOgSph('');
    setPresOgCyl('');
    setPresOgAxe('');
    setVerreType('');
    setVerrePrix('');
    setMontureType('');
    setMonturePrix('');
    setSelectedClientId('');
  };

  // Auto-save form draft on any change so refresh never loses information
  useEffect(() => {
    storage.set('pdf_generator_form_draft', {
      docType,
      templateModel,
      organisme,
      factureNo,
      date,
      nom,
      prenom,
      tel,
      medecin,
      societe,
      ice,
      odSph,
      odCyl,
      odAxe,
      ogSph,
      ogCyl,
      ogAxe,
      presOdSph,
      presOdCyl,
      presOdAxe,
      presOgSph,
      presOgCyl,
      presOgAxe,
      verreType,
      verrePrix,
      montureType,
      monturePrix,
      modePaiement,
      tvaRate,
      hideEmptyRows
    });
  }, [
    docType, templateModel, organisme, factureNo, date, nom, prenom, tel,
    medecin, societe, ice, odSph, odCyl, odAxe, ogSph, ogCyl, ogAxe,
    presOdSph, presOdCyl, presOdAxe, presOgSph, presOgCyl, presOgAxe,
    verreType, verrePrix, montureType, monturePrix,
    modePaiement, tvaRate, hideEmptyRows
  ]);

  const parsePrescription = (str: string) => {
    if (!str) return { sphere: '', cylindre: '', axe: '' };
    const cleaned = str.trim();
    const match = cleaned.match(/^([+-]?\d+(?:\.\d+)?)(?:\s+([+-]?\d+(?:\.\d+)?))?(?:\s*(?:x|X)?\s*(\d+))?$/);
    if (match) {
      return {
        sphere: match[1] || '',
        cylindre: match[2] || '',
        axe: match[3] || ''
      };
    }
    return { sphere: cleaned, cylindre: '', axe: '' };
  };

  // Populate form from existing client profile
  const handleSelectClient = (clientId: string) => {
    setSelectedClientId(clientId);
    if (!clientId) return;

    const found = clients.find(c => c.id === clientId);
    if (!found) return;

    const parts = found.nom.split(' ');
    setNom(parts[0] || found.nom);
    setPrenom(parts.slice(1).join(' '));
    setTel(found.tel || '');
    if (found.monture) setMontureType(found.monture);
    if (found.verre) setVerreType(found.verre);
    if (found.prix) {
      setMonturePrix(Math.round(found.prix * 0.4).toString());
      setVerrePrix(Math.round(found.prix * 0.6).toString());
    }

    const pOdL = parsePrescription(found.odLoin || found.od || '');
    if (pOdL.sphere) setOdSph(pOdL.sphere);
    if (pOdL.cylindre) setOdCyl(pOdL.cylindre);
    if (pOdL.axe) setOdAxe(pOdL.axe);

    const pOgL = parsePrescription(found.ogLoin || found.og || '');
    if (pOgL.sphere) setOgSph(pOgL.sphere);
    if (pOgL.cylindre) setOgCyl(pOgL.cylindre);
    if (pOgL.axe) setOgAxe(pOgL.axe);

    const pOdP = parsePrescription(found.odPres || '');
    if (pOdP.sphere) setPresOdSph(pOdP.sphere);
    if (pOdP.cylindre) setPresOdCyl(pOdP.cylindre);
    if (pOdP.axe) setPresOdAxe(pOdP.axe);

    const pOgP = parsePrescription(found.ogPres || '');
    if (pOgP.sphere) setPresOgSph(pOgP.sphere);
    if (pOgP.cylindre) setPresOgCyl(pOgP.cylindre);
    if (pOgP.axe) setPresOgAxe(pOgP.axe);

    if (!found.odPres && found.add) {
      const addVal = parseFloat(found.add.replace(',', '.'));
      if (!isNaN(addVal)) {
        if (pOdL.sphere) {
          const sVal = parseFloat(pOdL.sphere);
          if (!isNaN(sVal)) {
            const res = sVal + addVal;
            setPresOdSph((res > 0 ? '+' : '') + res.toFixed(2));
            if (pOdL.cylindre) setPresOdCyl(pOdL.cylindre);
            if (pOdL.axe) setPresOdAxe(pOdL.axe);
          }
        }
        if (pOgL.sphere) {
          const sVal = parseFloat(pOgL.sphere);
          if (!isNaN(sVal)) {
            const res = sVal + addVal;
            setPresOgSph((res > 0 ? '+' : '') + res.toFixed(2));
            if (pOgL.cylindre) setPresOgCyl(pOgL.cylindre);
            if (pOgL.axe) setPresOgAxe(pOgL.axe);
          }
        }
      }
    }
  };

  const parsedVerrePrix = parseFloat(verrePrix) || 0;
  const parsedMonturePrix = parseFloat(monturePrix) || 0;

  // Total is the sum of glasses and frame directly
  const totalTtc = parsedVerrePrix + parsedMonturePrix;
  const totalHt = tvaRate === 20 ? totalTtc / 1.2 : totalTtc;
  const totalTva = tvaRate === 20 ? totalTtc - totalHt : 0;

  // Number to French words conversion
  const numberToFrenchWords = (num: number): string => {
    if (num <= 0) return 'ZÉRO';
    const units = ['', 'UN', 'DEUX', 'TROIS', 'QUATRE', 'CINQ', 'SIX', 'SEPT', 'HUIT', 'NEUF', 'DIX', 'ONZE', 'DOUZE', 'TREIZE', 'QUATORZE', 'QUINZE', 'SEIZE', 'DIX-SEPT', 'DIX-HUIT', 'DIX-NEUF'];
    const tens = ['', '', 'VINGT', 'TRENTE', 'QUARANTE', 'CINQUANTE', 'SOIXANTE', 'SOIXANTE-DIX', 'QUATRE-VINGT', 'QUATRE-VINGT-DIX'];

    if (num < 20) return units[num];
    if (num < 100) {
      const t = Math.floor(num / 10);
      const u = num % 10;
      if (t === 7 || t === 9) {
        return tens[t - 1] + '-' + units[10 + u];
      }
      return tens[t] + (u === 1 && t !== 8 ? '-ET-UN' : u > 0 ? '-' + units[u] : '');
    }
    if (num < 1000) {
      const h = Math.floor(num / 100);
      const rest = num % 100;
      const hStr = h === 1 ? 'CENT' : units[h] + ' CENTS';
      return hStr + (rest > 0 ? ' ' + numberToFrenchWords(rest) : '');
    }
    if (num < 1000000) {
      const th = Math.floor(num / 1000);
      const rest = num % 1000;
      const thStr = th === 1 ? 'MILLE' : numberToFrenchWords(th) + ' MILLE';
      return thStr + (rest > 0 ? ' ' + numberToFrenchWords(rest) : '');
    }
    return num.toString();
  };

  const amountInWords = totalTtc > 0 ? `${numberToFrenchWords(Math.round(totalTtc))} DIRHAMS TTC` : 'ZÉRO DIRHAMS';

  const handleDownloadPdf = async () => {
    if (!invoiceRef.current || isGenerating) return;
    setIsGenerating(true);
    setPdfError(null);
    setPdfSuccess(false);

    try {
      const cleanFacture = (factureNo || 'sans_numero').replace(/[/\\?%*:|"<>]/g, '_');
      const cleanNom = (nom || 'client').trim().replace(/[/\\?%*:|"<>]/g, '_');
      const filename = `${docType}_${cleanFacture}_${cleanNom}.pdf`;

      await exportElementToPdf(invoiceRef.current, { filename });
      setPdfSuccess(true);
      setTimeout(() => setPdfSuccess(false), 4000);
    } catch (err: any) {
      console.error('Error generating PDF:', err);
      setPdfError('Erreur lors de la génération du document PDF. Veuillez réessayer.');
    } finally {
      setIsGenerating(false);
    }
  };


  const formatDateStr = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const getTemplateBadge = () => {
    switch (organisme) {
      case 'assurances': return 'ASSURANCES';
      case 'cnops': return 'CNOPS';
      case 'cnss': return 'CNSS';
      case 'far': return 'F A R';
      default: return 'ROYA NOVA SARL';
    }
  };

  // Visibility flags based on Template Model
  const hasVisionLoin = templateModel === 'A' || templateModel === 'B';
  const hasVisionPres = templateModel === 'A' || templateModel === 'C';
  const isDirectSale = templateModel === 'D' || templateModel === 'E';

  const showLoinInTable = hasVisionLoin && (!hideEmptyRows || Boolean(odSph || odCyl || odAxe || ogSph || ogCyl || ogAxe));
  const showPresInTable = hasVisionPres && (!hideEmptyRows || Boolean(presOdSph || presOdCyl || presOdAxe || presOgSph || presOgCyl || presOgAxe));
  const showVerresInTable = !hideEmptyRows || Boolean(verreType || verrePrix);
  const showMontureInTable = !hideEmptyRows || Boolean(montureType || monturePrix);

  return (
    <div className="w-full flex-1 flex flex-col bg-[#FDFBF7] text-[#1a1a1a] font-noto">
      {/* Top Banner */}
      <div className="w-full px-8 py-5 border-b-2 border-neutral-900 flex flex-wrap items-center justify-between gap-4 bg-white/60 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#4A0E17]/10 flex items-center justify-center border-2 border-[#4A0E17] text-[#4A0E17]">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-medium text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Générateur de Factures & Devis PDF
            </h1>
            <p className="text-xs text-neutral-500 font-noto">
              Modèles : A (Loin+Près), B (Loin), C (Près), D (Monture/Verres), E (Solaires)
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleResetForm}
            className="flex items-center gap-1.5 px-3 py-2.5 text-neutral-800 hover:text-black border-2 border-neutral-900 text-xs font-bold bg-white hover:bg-neutral-100 transition-colors cursor-pointer"
            title="Effacer le formulaire pour un nouveau document"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Nouveau document</span>
          </button>
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleDownloadPdf}
            className={`flex items-center gap-2 px-6 py-2.5 text-white transition-colors rounded-none text-sm font-bold cursor-pointer border-2 border-neutral-900 shadow-sm ${
              isGenerating
                ? 'bg-neutral-700 cursor-wait opacity-90'
                : pdfSuccess
                ? 'bg-[#15803d] hover:bg-[#166534]'
                : 'bg-[#4A0E17] hover:bg-[#380910]'
            }`}
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Génération PDF...
              </>
            ) : pdfSuccess ? (
              <>
                <Check className="w-4 h-4" />
                PDF Téléchargé !
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Télécharger PDF (A4 Net)
              </>
            )}
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="w-full px-8 py-3 bg-red-100 border-b border-red-300 text-red-800 text-sm flex items-center gap-2 print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
          <span>{pdfError}</span>
        </div>
      )}

      <div className="w-full px-6 py-8 max-w-4xl mx-auto print:p-0 print:m-0 print:block print:max-w-none print:overflow-visible">
        {/* Left Column: Form Controls */}
        <div className="w-full bg-white border-2 border-neutral-900 p-8 space-y-6 shadow-sm print:hidden">
          
          {/* Document Type Toggle (Facture / Devis) */}
          <div>
            <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-900 mb-3">
              <h2 className="text-base font-bold text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                Type de Document & Modèle
              </h2>
              <div className="flex border-2 border-neutral-900">
                <button
                  type="button"
                  onClick={() => setDocType('FACTURE')}
                  className={`px-3 py-1 text-xs font-black transition-colors ${
                    docType === 'FACTURE' ? 'bg-black text-white' : 'bg-white text-neutral-800 hover:bg-neutral-100'
                  }`}
                >
                  FACTURE
                </button>
                <button
                  type="button"
                  onClick={() => setDocType('DEVIS')}
                  className={`px-3 py-1 text-xs font-black border-l-2 border-neutral-900 transition-colors ${
                    docType === 'DEVIS' ? 'bg-black text-white' : 'bg-white text-neutral-800 hover:bg-neutral-100'
                  }`}
                >
                  DEVIS
                </button>
              </div>
            </div>

            {/* Template Models */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {[
                { id: 'A' as TemplateModel, title: 'Modèle A', desc: 'Vision Complète (Loin & Près)', file: 'RN0000' },
                { id: 'B' as TemplateModel, title: 'Modèle B', desc: 'Vision de Loin Seule', file: 'RN0000' },
                { id: 'C' as TemplateModel, title: 'Modèle C', desc: 'Vision de Près Seule', file: 'RN0000' },
                { id: 'D' as TemplateModel, title: 'Modèle D', desc: 'Monture & Verres', file: 'RN0000' },
                { id: 'E' as TemplateModel, title: 'Modèle E', desc: 'Lunettes Solaires', file: 'RN0000' },
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModelChange(m.id)}
                  className={`p-2.5 text-left rounded-none border-2 transition-all cursor-pointer ${
                    templateModel === m.id
                      ? 'bg-[#4A0E17] text-white border-neutral-900 shadow-sm'
                      : 'bg-[#FDFBF7] text-neutral-800 border-neutral-300 hover:border-neutral-900'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center justify-between">
                    <span>{m.title}</span>
                    <span className={`text-[10px] px-1 py-0.2 border ${templateModel === m.id ? 'border-white/40 text-white' : 'border-neutral-400 text-neutral-600'}`}>
                      {m.file}
                    </span>
                  </div>
                  <div className={`text-[11px] mt-0.5 line-clamp-1 ${templateModel === m.id ? 'text-white/80' : 'text-neutral-500'}`}>
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>

            {/* Organisme / Mutuelle */}
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">
                Organisme / Mutuelle (En-tête officiel)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { id: 'assurances' as OrganismeType, label: 'Assurances' },
                  { id: 'cnops' as OrganismeType, label: 'CNOPS' },
                  { id: 'cnss' as OrganismeType, label: 'CNSS' },
                  { id: 'far' as OrganismeType, label: 'F A R' },
                  { id: 'standard' as OrganismeType, label: 'Standard' },
                ].map(org => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => setOrganisme(org.id)}
                    className={`py-1.5 px-1 text-center text-[10px] font-black rounded-none border-2 transition-all cursor-pointer ${
                      organisme === org.id
                        ? 'bg-black text-white border-black'
                        : 'bg-[#FDFBF7] text-neutral-800 border-neutral-300 hover:border-black'
                    }`}
                  >
                    {org.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick client loader from Fiches Clients */}
          {clients.length > 0 && (
            <div className="bg-[#FAF7F2] p-3 border-2 border-neutral-400">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold text-[#4A0E17] flex items-center gap-1.5 uppercase tracking-wide">
                  <UserCheck className="w-3.5 h-3.5" />
                  Remplir depuis une Fiche Client
                </label>
                <span className="text-[10px] text-neutral-500 font-bold">{clients.length} fiches</span>
              </div>
              <select
                value={selectedClientId}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full bg-white border-2 border-neutral-900 px-2.5 py-1.5 text-xs rounded-none focus:outline-none"
              >
                <option value="">-- Sélectionner un client enregistré --</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nom} {c.tel ? `(${c.tel})` : ''} - {c.vision || 'Optique'} {c.prix ? `[${c.prix} DH]` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Client & Invoice Info */}
          <div>
            <h2 className="text-base font-bold text-[#4A0E17] pb-2 border-b-2 border-neutral-900 mb-3" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Informations {docType} & Client
            </h2>

            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold">
                      {docType} N° *
                    </label>
                    <span className="text-[10px] text-neutral-500 font-mono font-bold">RN</span>
                  </div>
                  <div className="flex">
                    <input
                      type="text"
                      value={factureNo}
                      onChange={(e) => setFactureNo(e.target.value)}
                      className="w-full bg-[#FDFBF7] border-2 border-neutral-900 border-r-0 px-3 py-1.5 text-sm font-mono font-bold rounded-none focus:outline-none focus:border-[#4A0E17]"
                    />
                    <button
                      type="button"
                      onClick={handleIncrementFactureNo}
                      title="Incrémenter le N° (+1) et mémoriser"
                      className="px-2.5 bg-black hover:bg-[#4A0E17] text-white border-2 border-neutral-900 flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+1</span>
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Date *</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
              </div>

              {/* Société & ICE - ONLY shown in Modèle E */}
              {templateModel === 'E' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-amber-50/70 border-2 border-amber-400">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-amber-950 font-bold mb-1">
                      Société
                    </label>
                    <input
                      type="text"
                      value={societe}
                      onChange={(e) => setSociete(e.target.value)}
                      className="w-full bg-white border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-amber-950 font-bold mb-1">
                      ICE :
                    </label>
                    <input
                      type="text"
                      value={ice}
                      onChange={(e) => setIce(e.target.value)}
                      className="w-full bg-white border-2 border-neutral-900 px-3 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Nom *</label>
                  <input
                    type="text"
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Prénom</label>
                  <input
                    type="text"
                    value={prenom}
                    onChange={(e) => setPrenom(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Téléphone (TEL)</label>
                  <input
                    type="text"
                    value={tel}
                    onChange={(e) => setTel(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">
                    Médecin Prescripteur
                  </label>
                  <input
                    type="text"
                    value={medecin}
                    onChange={(e) => setMedecin(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Vision de Loin (Modèle A & B) */}
          {hasVisionLoin && (
            <div className="p-3 bg-[#FAF7F2] border-2 border-neutral-400 space-y-3">
              <div className="flex items-center justify-between border-b-2 border-neutral-300 pb-1.5">
                <h3 className="font-bold text-xs text-[#4A0E17] uppercase tracking-wider">
                  Vision de Loin (OD & OG)
                </h3>
                <span className="text-[10px] text-neutral-600 font-bold">Modèles A & B</span>
              </div>

              <div>
                <div className="text-[10px] font-bold text-neutral-800 mb-1">OD (Œil Droit)</div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">SPH</label>
                    <input type="text" value={odSph} onChange={(e) => setOdSph(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">CYL</label>
                    <input type="text" value={odCyl} onChange={(e) => setOdCyl(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">AXE</label>
                    <input type="text" value={odAxe} onChange={(e) => setOdAxe(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold text-neutral-800 mb-1">OG (Œil Gauche)</div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">SPH</label>
                    <input type="text" value={ogSph} onChange={(e) => setOgSph(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">CYL</label>
                    <input type="text" value={ogCyl} onChange={(e) => setOgCyl(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">AXE</label>
                    <input type="text" value={ogAxe} onChange={(e) => setOgAxe(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Vision de Près (Modèle A & C) */}
          {hasVisionPres && (
            <div className="p-3 bg-[#FAF7F2] border-2 border-neutral-400 space-y-3">
              <div className="flex items-center justify-between border-b-2 border-neutral-300 pb-1.5">
                <h3 className="font-bold text-xs text-[#4A0E17] uppercase tracking-wider">
                  Vision de Près (OD & OG)
                </h3>
                <span className="text-[10px] text-neutral-600 font-bold">Modèles A & C</span>
              </div>

              <div>
                <div className="text-[10px] font-bold text-neutral-800 mb-1">OD (Œil Droit)</div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">SPH</label>
                    <input type="text" value={presOdSph} onChange={(e) => setPresOdSph(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">CYL</label>
                    <input type="text" value={presOdCyl} onChange={(e) => setPresOdCyl(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">AXE</label>
                    <input type="text" value={presOdAxe} onChange={(e) => setPresOdAxe(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold text-neutral-800 mb-1">OG (Œil Gauche)</div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">SPH</label>
                    <input type="text" value={presOgSph} onChange={(e) => setPresOgSph(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">CYL</label>
                    <input type="text" value={presOgCyl} onChange={(e) => setPresOgCyl(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-neutral-600 font-bold uppercase">AXE</label>
                    <input type="text" value={presOgAxe} onChange={(e) => setPresOgAxe(e.target.value)} className="w-full bg-white border border-neutral-400 p-1 text-xs text-center font-mono" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Verre & Monture */}
          <div>
            <h3 className="font-bold text-xs text-[#4A0E17] uppercase tracking-wider pb-1.5 border-b-2 border-neutral-300 mb-3">
              Verre & Monture
            </h3>
            
            <div className="space-y-3">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-8">
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Type de Verre</label>
                  <input type="text" value={verreType} onChange={(e) => setVerreType(e.target.value)} className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none" />
                </div>
                <div className="col-span-4">
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Prix Verres (DH)</label>
                  <input type="number" value={verrePrix} onChange={(e) => setVerrePrix(e.target.value)} className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm font-mono font-bold rounded-none" />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-8">
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Monture</label>
                  <input type="text" value={montureType} onChange={(e) => setMontureType(e.target.value)} className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm rounded-none" />
                </div>
                <div className="col-span-4">
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Prix Monture (DH)</label>
                  <input type="number" value={monturePrix} onChange={(e) => setMonturePrix(e.target.value)} className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm font-mono font-bold rounded-none" />
                </div>
              </div>
            </div>
          </div>

          {/* Règlement & Options */}
          <div className="pt-2 border-t-2 border-neutral-300 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Mode de Paiement</label>
                <select
                  value={modePaiement}
                  onChange={(e) => setModePaiement(e.target.value)}
                  className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm font-bold rounded-none"
                >
                  <option value="Espèce">Espèce</option>
                  <option value="Chèque">Chèque</option>
                  <option value="Carte Bancaire">Carte Bancaire</option>
                  <option value="Virement">Virement</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-neutral-700 font-bold mb-1">Régime TVA</label>
                <select
                  value={tvaRate}
                  onChange={(e) => setTvaRate(Number(e.target.value))}
                  className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3 py-1.5 text-sm font-bold rounded-none"
                >
                  <option value={0}>0% (Franchise / Exonéré)</option>
                  <option value={20}>20% (TVA Incluse)</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-1 text-xs text-neutral-800 font-medium">
              <input
                type="checkbox"
                checked={hideEmptyRows}
                onChange={(e) => setHideEmptyRows(e.target.checked)}
                className="w-4 h-4 accent-[#4A0E17]"
              />
              <span>Masquer automatiquement les réfractions non renseignées</span>
            </label>
          </div>
        </div>

        {/* Right Column: Live Printable PDF Preview (Hidden on screen for spacious form writing, active for download and print) */}
        <div className="hidden print:block print:p-0 print:m-0 print:w-full print:overflow-visible">
          <div className="w-full bg-neutral-300 p-4 sm:p-6 border-2 border-neutral-900 flex flex-col items-center shadow-inner overflow-x-auto print:bg-white print:p-0 print:m-0 print:border-none print:shadow-none print:overflow-visible">
            <div className="flex items-center justify-between w-full max-w-[210mm] mb-3 text-xs print:hidden">
              <span className="uppercase font-bold text-neutral-800 tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#4A0E17]" />
                Aperçu Document Imprimable (Format A4 - 100% Monochrome B&W)
              </span>
              <span className="text-neutral-600 text-[11px] font-mono font-bold">210 × 297 mm</span>
            </div>
            
            <div className="max-w-full overflow-x-auto flex justify-center pb-2 print:overflow-visible print:p-0 print:m-0 print:block">
              {/* Printable Invoice Container - Exact A4 Dimensions for 1:1 match */}
              <div 
                id="printable-invoice"
                ref={invoiceRef}
                data-invoice-container="true"
                style={{
                  width: '210mm',
                  minWidth: '210mm',
                  maxWidth: '210mm',
                  height: '296.5mm',
                  minHeight: '296.5mm',
                  maxHeight: '296.5mm',
                  boxSizing: 'border-box',
                  fontFamily: 'Arial, "Helvetica Neue", Helvetica, sans-serif'
                }}
                className="bg-white p-5 text-black shadow-2xl relative flex flex-col justify-between print:shadow-none print:p-0 print:m-0"
              >
                {/* Continuous Strong Black Bold Outer Frame with Strict 90° Angles */}
                <div 
                  data-invoice-frame="true"
                  className="w-full h-full border-2 border-black p-5 flex flex-col justify-between bg-white text-black relative box-border"
                  style={{ borderWidth: '2px', borderColor: '#000000' }}
                >
                  {/* TOP & MIDDLE CONTENT WRAPPER */}
                  <div>
                    {/* 1. Header Section: Heavy Bold ROYA NOVA Branding + Official Header */}
                    <div className="border-b-2 border-black pb-3 mb-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-baseline gap-2">
                            <h1 
                              className="text-3xl sm:text-4xl tracking-widest text-black uppercase"
                              style={{ fontWeight: 900, fontFamily: '"Cinzel", "Playfair Display", Georgia, serif' }}
                            >
                              ROYA NOVA
                            </h1>
                            <span className="text-xs font-black border-2 border-black px-1.5 py-0.5 tracking-wider uppercase">
                              SARL
                            </span>
                          </div>
                          <div className="text-xs font-black text-black mt-1">
                            Chafika El Makhlouf
                          </div>
                          <div className="text-[11px] font-bold text-black mt-0.5">
                            Opticienne · Optométriste · Contactologue
                          </div>
                          <div className="text-xs font-bold text-black mt-0.5">
                            16, Rue Khalid Ibn Al Walid — Larache
                          </div>
                          <div className="text-xs font-bold text-black">
                            Tél : 06 62 51 35 23
                          </div>
                        </div>

                        {/* Top Right: Organisme Badge & Date */}
                        <div className="text-right flex flex-col items-end">
                          <div className="border-2 border-black bg-black text-white px-3 py-1 font-black text-xs tracking-wider uppercase mb-1.5 inline-block">
                            {getTemplateBadge()}
                          </div>
                          <div className="text-xs font-black text-black">
                            Larache, le {formatDateStr(date)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Official Document Title Bar with Bold 90° Border */}
                    <div className="border-2 border-black py-2 px-4 mb-3 text-center bg-[#f2f2f2]">
                      <h2 className="text-base sm:text-lg font-black tracking-widest uppercase text-black">
                        {docType} N° : {factureNo || '……/……'}
                      </h2>
                    </div>

                    {/* 3. Structured Client & Prescription Card (2 Columns with 90° Angles) */}
                    <div className="grid grid-cols-2 border-2 border-black mb-3 text-xs divide-x-2 divide-black bg-white">
                      {/* Left: Client Details */}
                      <div>
                        <div className="bg-[#e8e8e8] px-2.5 py-1 border-b-2 border-black font-black uppercase text-[10px] tracking-wider text-black flex items-center justify-between">
                          <span>Informations Bénéficiaire</span>
                          <span className="text-[9px] font-bold">{templateModel === 'E' ? 'SOCIÉTÉ / CLIENT' : 'CLIENT'}</span>
                        </div>
                        <div className="p-2.5 space-y-1.5">
                          {templateModel === 'E' && societe.trim() && (
                            <div className="flex items-center">
                              <span className="font-bold whitespace-nowrap mr-2 text-black">SOCIÉTÉ :</span>
                              <span className="font-black uppercase text-black">
                                {societe.trim()}
                              </span>
                            </div>
                          )}
                          {templateModel === 'E' && ice.trim() && (
                            <div className="flex items-center">
                              <span className="font-bold whitespace-nowrap mr-2 text-black">ICE :</span>
                              <span className="font-mono font-bold text-black">
                                {ice.trim()}
                              </span>
                            </div>
                          )}
                          {(nom.trim() || prenom.trim()) && (
                            <div className="flex items-center">
                              <span className="font-bold whitespace-nowrap mr-2 text-black">NOM :</span>
                              <span className="font-black uppercase text-black">
                                {`${nom} ${prenom}`.trim()}
                              </span>
                            </div>
                          )}
                          {tel.trim() && (
                            <div className="flex items-center">
                              <span className="font-bold whitespace-nowrap mr-2 text-black">TÉLÉPHONE :</span>
                              <span className="font-mono font-bold text-black">
                                {tel.trim()}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center">
                            <span className="font-bold whitespace-nowrap mr-2 text-black">VILLE :</span>
                            <span className="font-bold uppercase text-black">Larache</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Medical Prescription & Conditions */}
                      <div>
                        <div className="bg-[#e8e8e8] px-2.5 py-1 border-b-2 border-black font-black uppercase text-[10px] tracking-wider text-black flex items-center justify-between">
                          <span>Prescription & Référence</span>
                          <span className="text-[9px] font-bold">MUTUELLE</span>
                        </div>
                        <div className="p-2.5 space-y-1.5">
                          {medecin.trim() && (
                            <div className="flex items-center">
                              <span className="font-bold whitespace-nowrap mr-2 text-black">MÉDECIN :</span>
                              <span className="font-black uppercase text-black">
                                {medecin.trim()}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center">
                            <span className="font-bold whitespace-nowrap mr-2 text-black">ORGANISME :</span>
                            <span className="font-black uppercase text-black">{getTemplateBadge()}</span>
                          </div>
                          <div className="flex items-center">
                            <span className="font-bold whitespace-nowrap mr-2 text-black">PAIEMENT :</span>
                            <span className="font-bold uppercase text-black">{modePaiement}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 4. Optical / Prescription Items Table */}
                    {!isDirectSale ? (
                      /* Table for Modèles A, B, C */
                      <table className="w-full border-collapse border-2 border-black text-xs mb-3">
                        <thead>
                          <tr className="bg-[#e8e8e8] border-b-2 border-black font-black text-black">
                            <th className="border border-black py-1.5 px-2.5 text-left align-middle leading-normal">
                              DÉSIGNATION / RÉFRACTION
                            </th>
                            <th className="border border-black py-1.5 px-2 text-center align-middle leading-normal w-16">SPH</th>
                            <th className="border border-black py-1.5 px-2 text-center align-middle leading-normal w-16">CYL</th>
                            <th className="border border-black py-1.5 px-2 text-center align-middle leading-normal w-16">AXE</th>
                            <th className="border border-black py-1.5 px-2.5 text-right align-middle leading-normal w-44">MONTANT EN DIRHAMS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {/* Vision de Loin rows (Modèle A & B) */}
                          {showLoinInTable && (
                            <>
                              <tr className="bg-[#f2f2f2] border-y-2 border-black font-black">
                                <td className="border border-black py-1.5 px-2.5 uppercase tracking-wider text-xs font-black" colSpan={5}>
                                  VISION DE LOIN
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-black py-1.5 px-2.5 font-black text-left align-middle leading-normal">OD (Œil Droit)</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{odSph || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{odCyl || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{odAxe || '-'}</td>
                                <td className="border border-black py-1.5 px-2.5 text-center font-mono text-neutral-400 align-middle leading-normal relative">
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-black py-1.5 px-2.5 font-black text-left align-middle leading-normal">OG (Œil Gauche)</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{ogSph || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{ogCyl || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{ogAxe || '-'}</td>
                                <td className="border border-black py-1.5 px-2.5 text-center font-mono text-neutral-400 align-middle leading-normal relative">
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                </td>
                              </tr>
                            </>
                          )}

                          {/* Vision de Près rows (Modèle A & C) */}
                          {showPresInTable && (
                            <>
                              <tr className="bg-[#f2f2f2] border-y-2 border-black font-black">
                                <td className="border border-black py-1.5 px-2.5 uppercase tracking-wider text-xs font-black" colSpan={5}>
                                  VISION DE PRÈS
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-black py-1.5 px-2.5 font-black text-left align-middle leading-normal">OD (Œil Droit)</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{presOdSph || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{presOdCyl || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{presOdAxe || '-'}</td>
                                <td className="border border-black py-1.5 px-2.5 text-center font-mono text-neutral-400 align-middle leading-normal relative">
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-black py-1.5 px-2.5 font-black text-left align-middle leading-normal">OG (Œil Gauche)</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{presOgSph || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{presOgCyl || '-'}</td>
                                <td className="border border-black py-1.5 px-2 text-center font-mono font-bold align-middle leading-normal">{presOgAxe || '-'}</td>
                                <td className="border border-black py-1.5 px-2.5 text-center font-mono text-neutral-400 align-middle leading-normal relative">
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                </td>
                              </tr>
                            </>
                          )}

                          {/* Verres & Monture Rows */}
                          {showVerresInTable && (
                            <tr>
                              <td className="border border-black py-1.5 px-2.5 font-bold align-middle leading-normal" colSpan={4}>
                                <span className="font-black">TYPE DE VERRE :</span> {verreType}
                              </td>
                              <td className="border border-black py-1.5 px-2.5 text-right font-mono font-bold align-middle leading-normal relative">
                                {verrePrix ? `${parseFloat(verrePrix).toFixed(2)} DH` : (
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                          {showMontureInTable && (
                            <tr>
                              <td className="border border-black py-1.5 px-2.5 font-bold align-middle leading-normal" colSpan={4}>
                                <span className="font-black">MONTURE :</span> {montureType}
                              </td>
                              <td className="border border-black py-1.5 px-2.5 text-right font-mono font-bold align-middle leading-normal relative">
                                {monturePrix ? `${parseFloat(monturePrix).toFixed(2)} DH` : (
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    ) : (
                      /* Modèle D & E: Table for Direct Sale & Solar Glasses */
                      <table className="w-full border-collapse border-2 border-black text-xs mb-3">
                        <thead>
                          <tr className="bg-[#e8e8e8] border-b-2 border-black font-black text-black">
                            <th className="border border-black py-1.5 px-3 text-left align-middle leading-normal">
                              DÉSIGNATION DES ARTICLES
                            </th>
                            <th className="border border-black py-1.5 px-3 text-right align-middle leading-normal w-48">
                              MONTANT EN DIRHAMS
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {showMontureInTable && (
                            <tr>
                              <td className="border border-black py-2 px-3 font-bold align-middle leading-normal">
                                <span className="font-black">MONTURE :</span> {montureType}
                              </td>
                              <td className="border border-black py-2 px-3 text-right font-mono font-bold align-middle leading-normal relative">
                                {monturePrix ? `${parseFloat(monturePrix).toFixed(2)} DH` : (
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                          {showVerresInTable && (
                            <tr>
                              <td className="border border-black py-2 px-3 font-bold align-middle leading-normal">
                                <span className="font-black">VERRES :</span> {verreType}
                              </td>
                              <td className="border border-black py-2 px-3 text-right font-mono font-bold align-middle leading-normal relative">
                                {verrePrix ? `${parseFloat(verrePrix).toFixed(2)} DH` : (
                                  <div className="absolute inset-0 w-full h-full pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line x1="0" y1="0" x2="100" y2="100" stroke="black" strokeWidth="1" />
                                      <line x1="0" y1="100" x2="100" y2="0" stroke="black" strokeWidth="1" />
                                    </svg>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* 5. USER-FRIENDLY BALANCED FINANCIAL & LEGAL SECTION (2 COLUMNS) */}
                    {/* Fixes previous awkward misplaced duplicate "TOTAL TTC = " */}
                    <div className="grid grid-cols-12 gap-3 mb-3">
                      {/* Left: Amount in Words + Stamp & Signature Frame */}
                      <div className="col-span-7 flex flex-col justify-between">
                        {/* Spelled-out sum */}
                        <div className="border-2 border-black p-2.5 bg-[#f8f8f8]">
                          <div className="text-[9.5px] font-black uppercase tracking-wider text-black mb-1">
                            Arrêtée la présente {docType.toLowerCase()} à la somme de :
                          </div>
                          <div className="text-xs font-black uppercase tracking-wide text-black bg-white border border-black p-1.5 leading-snug">
                            « {amountInWords} »
                          </div>
                        </div>

                        {/* Stamp & Signature Box with Crisp 90° Border */}
                        <div className="border-2 border-black border-dashed p-3 h-44 flex flex-col justify-start mt-2.5 bg-white">
                          <div className="flex items-center justify-between text-[9px] font-black tracking-wider uppercase text-black border-b border-neutral-300 pb-1">
                            <span>CADRE DU CACHET & SIGNATURE</span>
                            <span>ROYA NOVA SARL</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Structured Accounting Totals Card with Hero TOTAL TTC */}
                      <div className="col-span-5 flex flex-col justify-between">
                        <div className="border-2 border-black bg-white divide-y-2 divide-black text-xs">
                          {/* Total HT */}
                          <div className="p-2 flex items-center justify-between font-bold">
                            <span className="text-[11px] uppercase tracking-wider text-black">Montant Total H.T.</span>
                            <span className="font-mono text-xs font-bold text-black">{totalHt.toFixed(2)} DH</span>
                          </div>

                          {/* TVA */}
                          <div className="p-2 flex items-center justify-between font-bold">
                            <span className="text-[11px] uppercase tracking-wider text-black">T.V.A. ({tvaRate}%)</span>
                            <span className="font-mono text-xs font-bold text-black">{totalTva.toFixed(2)} DH</span>
                          </div>

                          {/* HERO TOTAL TTC: Prominent, high-contrast, crystal clear placement */}
                          <div className="bg-black text-white p-2.5 flex items-center justify-between">
                            <div>
                              <div className="text-xs font-black uppercase tracking-widest text-white">
                                TOTAL T.T.C.
                              </div>
                              <div className="text-[9px] text-neutral-300 uppercase tracking-wider font-bold">
                                Net à Payer
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-black font-mono tracking-tight text-white">
                                {totalTtc.toFixed(2)} <span className="text-xs font-sans font-bold">DH</span>
                              </div>
                            </div>
                          </div>

                          {/* Payment Mode Note */}
                          <div className="p-2 flex items-center justify-between font-bold text-[10px] bg-[#f8f8f8]">
                            <span className="uppercase tracking-wider text-black">Règlement</span>
                            <span className="font-black uppercase text-black">{modePaiement}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 6. Legal Footer - Anchored to the bottom of the A4 frame */}
                  <div className="border-t-2 border-black pt-2 text-[9.5px] leading-tight text-black text-center font-bold space-y-0.5">
                    <div>
                      ROYA NOVA SARL — N°16, RUE KHALID IBN AL WALID, LARACHE • TÉL : 06 62 51 35 23
                    </div>
                    <div className="text-[9px] tracking-wide">
                      R.C N° : 3067191 • I.F N° : 66270979 • PATENTE N° : 53301444 • ICE : 003785155000015 • CAPITAL SOCIAL : 100 000 DH
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
