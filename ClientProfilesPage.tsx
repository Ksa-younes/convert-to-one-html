import React, { useState, useEffect } from 'react';
import { Plus, Search, Trash2, Edit2, X, Check, User, Phone, FileText, Calendar, AlertTriangle, Info } from 'lucide-react';
import { ClientProfile } from '../../types/clientProfile';
import { storage } from '../../services/storage';

export const ClientProfilesPage: React.FC = () => {
  const [clients, setClients] = useState<ClientProfile[]>(() => {
    return storage.get<ClientProfile[]>('client_profiles', []);
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'num' | 'date' | 'nom'>('num');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [clientToDelete, setClientToDelete] = useState<ClientProfile | null>(null);
  const [selectedClientForView, setSelectedClientForView] = useState<ClientProfile | null>(null);

  // Form state
  const [num, setNum] = useState<string>(() => {
    const nextNum = clients.length + 1;
    return nextNum.toString();
  });
  const [dateBl, setDateBl] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [nom, setNom] = useState('');
  const [tel, setTel] = useState('');
  const [monture, setMonture] = useState('');
  const [verre, setVerre] = useState('');
  const [odLoinSph, setOdLoinSph] = useState('');
  const [odLoinCyl, setOdLoinCyl] = useState('');
  const [odLoinAxe, setOdLoinAxe] = useState('');

  const [ogLoinSph, setOgLoinSph] = useState('');
  const [ogLoinCyl, setOgLoinCyl] = useState('');
  const [ogLoinAxe, setOgLoinAxe] = useState('');

  const [odPresSph, setOdPresSph] = useState('');
  const [odPresCyl, setOdPresCyl] = useState('');
  const [odPresAxe, setOdPresAxe] = useState('');

  const [ogPresSph, setOgPresSph] = useState('');
  const [ogPresCyl, setOgPresCyl] = useState('');
  const [ogPresAxe, setOgPresAxe] = useState('');

  const [eip, setEip] = useState('');
  const [add, setAdd] = useState('');
  const [vision, setVision] = useState('');
  const [prix, setPrix] = useState('');
  const [avance, setAvance] = useState('');
  const [calcErrorModalMsg, setCalcErrorModalMsg] = useState<string | null>(null);

  useEffect(() => {
    storage.set('client_profiles', clients);
  }, [clients]);

  const calculatedPrix = parseFloat(prix) || 0;
  const calculatedAvance = parseFloat(avance) || 0;
  const calculatedReste = Math.max(0, calculatedPrix - calculatedAvance);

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

  const formatPrescription = (sphere: string, cylindre: string, axe: string) => {
    let res = sphere.trim();
    if (cylindre.trim()) {
      res += ' ' + cylindre.trim();
    }
    if (axe.trim()) {
      res += ' x ' + axe.trim();
    }
    return res.trim();
  };

  const renderMoroccanPrescription = (str: string) => {
    if (!str) return '-';
    const p = parsePrescription(str);
    if (!p.sphere) return str;

    return (
      <span className="font-mono font-semibold text-neutral-800">
        {p.sphere}
        {p.cylindre && (
          <>
            {' ('} {p.cylindre} {' )'}
          </>
        )}
        {!p.cylindre && p.axe && (
          <>
            {' ( )'}
          </>
        )}
        {p.axe && (
          <sup className="text-[10px] ml-0.5 font-normal">{p.axe}</sup>
        )}
      </span>
    );
  };

  const handleOpenAddModal = () => {
    setEditingId(null);
    setNum((clients.length + 1).toString());
    setDateBl(new Date().toISOString().split('T')[0]);
    setNom('');
    setTel('');
    setMonture('');
    setVerre('');
    setOdLoinSph('');
    setOdLoinCyl('');
    setOdLoinAxe('');
    setOgLoinSph('');
    setOgLoinCyl('');
    setOgLoinAxe('');
    setOdPresSph('');
    setOdPresCyl('');
    setOdPresAxe('');
    setOgPresSph('');
    setOgPresCyl('');
    setOgPresAxe('');
    setEip('');
    setAdd('');
    setVision('');
    setPrix('');
    setAvance('');
    setIsModalOpen(true);
  };

  const handleEdit = (c: ClientProfile) => {
    setEditingId(c.id);
    setNum(c.num);
    setDateBl(c.dateBl);
    setNom(c.nom);
    setTel(c.tel);
    setMonture(c.monture);
    setVerre(c.verre);

    const pOdL = parsePrescription(c.odLoin || c.od || '');
    setOdLoinSph(pOdL.sphere);
    setOdLoinCyl(pOdL.cylindre);
    setOdLoinAxe(pOdL.axe);

    const pOgL = parsePrescription(c.ogLoin || c.og || '');
    setOgLoinSph(pOgL.sphere);
    setOgLoinCyl(pOgL.cylindre);
    setOgLoinAxe(pOgL.axe);

    const pOdP = parsePrescription(c.odPres || '');
    setOdPresSph(pOdP.sphere);
    setOdPresCyl(pOdP.cylindre);
    setOdPresAxe(pOdP.axe);

    const pOgP = parsePrescription(c.ogPres || '');
    setOgPresSph(pOgP.sphere);
    setOgPresCyl(pOgP.cylindre);
    setOgPresAxe(pOgP.axe);

    setEip(c.eip);
    setAdd(c.add);
    setVision(c.vision);
    setPrix(c.prix.toString());
    setAvance(c.avance.toString());
    setIsModalOpen(true);
  };

  const handleSaveClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim()) return;

    const odLoin = formatPrescription(odLoinSph, odLoinCyl, odLoinAxe);
    const ogLoin = formatPrescription(ogLoinSph, ogLoinCyl, ogLoinAxe);
    const odPres = formatPrescription(odPresSph, odPresCyl, odPresAxe);
    const ogPres = formatPrescription(ogPresSph, ogPresCyl, ogPresAxe);

    const now = new Date().toISOString();
    const existingClient = editingId ? clients.find(c => c.id === editingId) : null;
    const clientData: Omit<ClientProfile, 'id' | 'createdAt'> = {
      num: num.trim() || '1',
      dateBl: dateBl || now.split('T')[0],
      nom: nom.trim(),
      tel: tel.trim(),
      monture: monture.trim(),
      verre: verre.trim(),
      odLoin,
      ogLoin,
      odPres,
      ogPres,
      eip: eip.trim(),
      add: add.trim(),
      vision: vision.trim(),
      prix: calculatedPrix,
      avance: calculatedAvance,
      reste: calculatedReste,
      payments: existingClient?.payments || []
    };

    if (editingId) {
      setClients(prev => prev.map(c => c.id === editingId ? { ...c, ...clientData } : c));
    } else {
      const newClient: ClientProfile = {
        id: Math.random().toString(36).substring(2, 9),
        ...clientData,
        createdAt: now
      };
      setClients(prev => [newClient, ...prev]);
    }

    setIsModalOpen(false);
  };

  const handleSmartCalculate = () => {
    const addClean = add.trim().replace(',', '.');
    const addVal = parseFloat(addClean) || 0;

    let calculatedSomething = false;
    let missingInfoMessage = '';

    const lSph = parseFloat(odLoinSph.trim());
    const pSph = parseFloat(odPresSph.trim());
    const lSphOg = parseFloat(ogLoinSph.trim());
    const pSphOg = parseFloat(ogPresSph.trim());

    // 1. VL Sph + ADD -> VP
    if (!isNaN(lSph) && addVal !== 0 && isNaN(pSph)) {
      const newPSph = lSph + addVal;
      setOdPresSph((newPSph > 0 ? '+' : '') + newPSph.toFixed(2));
      if (!odPresCyl && odLoinCyl) setOdPresCyl(odLoinCyl);
      if (!odPresAxe && odLoinAxe) setOdPresAxe(odLoinAxe);
      calculatedSomething = true;
    }
    if (!isNaN(lSphOg) && addVal !== 0 && isNaN(pSphOg)) {
      const newPSphOg = lSphOg + addVal;
      setOgPresSph((newPSphOg > 0 ? '+' : '') + newPSphOg.toFixed(2));
      if (!ogPresCyl && ogLoinCyl) setOgPresCyl(ogLoinCyl);
      if (!ogPresAxe && ogLoinAxe) setOgPresAxe(ogLoinAxe);
      calculatedSomething = true;
    }

    // 2. VP Sph + ADD -> VL
    if (!isNaN(pSph) && addVal !== 0 && isNaN(lSph)) {
      const newLSph = pSph - addVal;
      setOdLoinSph((newLSph > 0 ? '+' : '') + newLSph.toFixed(2));
      if (!odLoinCyl && odPresCyl) setOdLoinCyl(odPresCyl);
      if (!odLoinAxe && odPresAxe) setOdLoinAxe(odPresAxe);
      calculatedSomething = true;
    }
    if (!isNaN(pSphOg) && addVal !== 0 && isNaN(lSphOg)) {
      const newLSphOg = pSphOg - addVal;
      setOgLoinSph((newLSphOg > 0 ? '+' : '') + newLSphOg.toFixed(2));
      if (!ogLoinCyl && ogPresCyl) setOgLoinCyl(ogPresCyl);
      if (!ogLoinAxe && ogPresAxe) setOgLoinAxe(ogPresAxe);
      calculatedSomething = true;
    }

    // 3. VL Sph + VP Sph -> ADD (if add empty)
    if (addVal === 0) {
      if (!isNaN(lSph) && !isNaN(pSph)) {
        const computedAdd = pSph - lSph;
        if (computedAdd > 0) {
          setAdd('+' + computedAdd.toFixed(2));
          calculatedSomething = true;
        }
      } else if (!isNaN(lSphOg) && !isNaN(pSphOg)) {
        const computedAdd = pSphOg - lSphOg;
        if (computedAdd > 0) {
          setAdd('+' + computedAdd.toFixed(2));
          calculatedSomething = true;
        }
      }
    }

    if (!calculatedSomething) {
      if (addVal === 0 && isNaN(lSph) && isNaN(lSphOg) && isNaN(pSph) && isNaN(pSphOg)) {
        missingInfoMessage = "Aucune prescription optique n'est renseignée. Veuillez remplir au moins la Vision de Loin ou la Vision de Près, ainsi que l'Addition (ADD).";
      } else if (addVal === 0 && ((!isNaN(lSph) && isNaN(pSph)) || (!isNaN(lSphOg) && isNaN(pSphOg)))) {
        missingInfoMessage = "L'Addition (ADD) est manquante ou vide. Impossible de calculer la Vision de Près sans une valeur d'Addition (ex: +2.00).";
      } else {
        missingInfoMessage = "Informations insuffisantes ou déjà complètes. Vérifiez que les champs sphériques et l'Addition (ADD) sont saisis pour permettre le calcul automatique.";
      }
      setCalcErrorModalMsg(missingInfoMessage);
    }
  };

  const handleConfirmDelete = () => {
    if (!clientToDelete) return;
    setClients(prev => prev.filter(c => c.id !== clientToDelete.id));
    setClientToDelete(null);
  };

  const filteredClients = clients.filter(c => 
    c.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.tel.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.num.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.monture.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.verre.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedClients = [...filteredClients].sort((a, b) => {
    if (sortBy === 'num') {
      const numA = parseInt(a.num, 10) || 0;
      const numB = parseInt(b.num, 10) || 0;
      if (numA !== numB) return numA - numB;
      return a.num.localeCompare(b.num);
    }
    if (sortBy === 'date') {
      return new Date(b.dateBl).getTime() - new Date(a.dateBl).getTime();
    }
    if (sortBy === 'nom') {
      return a.nom.localeCompare(b.nom);
    }
    return 0;
  });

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

  return (
    <div className="w-full flex-1 flex flex-col bg-[#FDFBF7] text-[#1a1a1a] font-noto">
      {/* Top Banner */}
      <div className="w-full px-8 py-6 border-b-2 border-neutral-900 flex items-center justify-between bg-white/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#4A0E17]/10 flex items-center justify-center border-2 border-[#4A0E17] text-[#4A0E17]">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-medium text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Liste des Clients (Fiches Optique)
            </h1>
            <p className="text-xs text-neutral-500 font-noto">
              Gestion des fiches clients et prescriptions optiques
            </p>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#4A0E17] text-white hover:bg-[#380910] transition-colors rounded-none text-sm font-medium cursor-pointer border-2 border-neutral-900"
          >
            <Plus className="w-4 h-4" />
            Nouveau Client
          </button>
        </div>
      </div>

      {/* Search Bar & Trier */}
      <div className="w-full px-8 py-5 flex items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Rechercher par nom, téléphone, numéro..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border-2 border-neutral-900 pl-10 pr-4 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
          />
        </div>
        <div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'num' | 'date' | 'nom')}
            className="bg-white border-2 border-neutral-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-neutral-800 rounded-none focus:outline-none cursor-pointer"
          >
            <option value="num">Trier par : N°</option>
            <option value="date">Trier par : Date</option>
            <option value="nom">Trier par : Nom</option>
          </select>
        </div>
      </div>

      {/* Clients Table */}
      <div className="w-full px-8 pb-12 flex-1">
        {sortedClients.length === 0 ? (
          <div className="w-full bg-white border-2 border-neutral-900 rounded-none p-16 flex flex-col items-center justify-center text-center mt-2">
            <div className="w-16 h-16 bg-[#4A0E17]/5 rounded-none flex items-center justify-center text-[#4A0E17] mb-4 border-2 border-[#4A0E17]">
              <User className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-medium text-[#4A0E17] mb-1" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Aucune fiche client
            </h3>
            <p className="text-sm text-neutral-500 max-w-sm mb-6">
              {clients.length === 0 
                ? "Créez votre première fiche client pour enregistrer les prescriptions et les montures."
                : "Aucun client ne correspond à votre recherche."}
            </p>
            {clients.length === 0 && (
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#4A0E17] text-white hover:bg-[#380910] transition-colors rounded-none text-sm font-medium cursor-pointer border-2 border-neutral-900"
              >
                <Plus className="w-4 h-4" />
                Ajouter un client
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white border-2 border-neutral-900 rounded-none overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FDFBF7] border-b-2 border-neutral-900 text-xs uppercase tracking-wider text-neutral-700 font-semibold">
                    <th className="py-3.5 px-4">Num</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Nom du Client</th>
                    <th className="py-3.5 px-4">Monture</th>
                    <th className="py-3.5 px-4">Verre</th>
                    <th className="py-3.5 px-4 text-right">Prix</th>
                    <th className="py-3.5 px-4 text-right">Avance</th>
                    <th className="py-3.5 px-4 text-right">Reste</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-neutral-200 text-sm text-neutral-800">
                  {sortedClients.map((c) => (
                    <tr 
                      key={c.id} 
                      onClick={() => setSelectedClientForView(c)}
                      className="hover:bg-[#FDFBF7]/60 transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-4 font-mono font-bold text-[#4A0E17] whitespace-nowrap">
                        {c.num}
                      </td>
                      <td className="py-4 px-4 text-neutral-600 whitespace-nowrap">
                        {formatDateStr(c.dateBl)}
                      </td>
                      <td className="py-4 px-4 font-medium text-neutral-900">
                        <div>{c.nom}</div>
                        {c.tel && <div className="text-xs text-neutral-400 font-mono">{c.tel}</div>}
                      </td>
                      <td className="py-4 px-4 text-neutral-700">
                        {c.monture || <span className="text-neutral-400 italic">-</span>}
                      </td>
                      <td className="py-4 px-4 text-neutral-700">
                        {c.verre || <span className="text-neutral-400 italic">-</span>}
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-semibold text-neutral-900 whitespace-nowrap">
                        {c.prix.toFixed(2)} DH
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                        {c.avance.toFixed(2)} DH
                      </td>
                      <td className={`py-4 px-4 text-right font-mono font-bold whitespace-nowrap ${
                        c.reste > 0 ? 'text-red-600' : 'text-neutral-800'
                      }`}>
                        {c.reste.toFixed(2)} DH
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedClientForView(c)}
                            title="Voir les détails"
                            className="p-1.5 text-neutral-600 hover:text-[#4A0E17] hover:bg-neutral-100 transition-colors rounded-none cursor-pointer border border-neutral-300"
                          >
                            <Info className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEdit(c)}
                            title="Modifier"
                            className="p-1.5 text-neutral-600 hover:text-[#4A0E17] hover:bg-neutral-100 transition-colors rounded-none cursor-pointer border border-neutral-300"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setClientToDelete(c)}
                            title="Supprimer"
                            className="p-1.5 text-neutral-600 hover:text-red-600 hover:bg-red-50 transition-colors rounded-none cursor-pointer border border-neutral-300"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Read-Only Info View */}
      {selectedClientForView && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl border-2 border-neutral-900 rounded-none shadow-xl overflow-hidden max-h-[90vh] flex flex-col my-auto">
            <div className="px-6 py-4 border-b-2 border-neutral-900 flex items-center justify-between bg-[#FDFBF7]">
              <div>
                <h3 className="font-semibold text-lg text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                  Fiche Client : {selectedClientForView.nom}
                </h3>
                <p className="text-xs text-neutral-500 font-mono">
                  N° {selectedClientForView.num} — Date: {formatDateStr(selectedClientForView.dateBl)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClientForView(null)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6 font-noto">
              {/* Client Info Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#FDFBF7] border-2 border-neutral-900 p-3">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1">Téléphone</span>
                  <span className="text-sm font-semibold text-neutral-800">{selectedClientForView.tel || 'Non renseigné'}</span>
                </div>
                <div className="bg-[#FDFBF7] border-2 border-neutral-900 p-3">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1">Monture & Verre</span>
                  <span className="text-sm font-semibold text-neutral-800">
                    {selectedClientForView.monture || '-'} / {selectedClientForView.verre || '-'}
                  </span>
                </div>
              </div>

              {/* Prescriptions Loin & Près */}
              <div className="space-y-4">
                <div className="bg-[#FDFBF7] border-2 border-neutral-900 p-4 space-y-3">
                  <h4 className="font-semibold text-xs text-[#4A0E17] uppercase tracking-wider" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                    Vision de Loin (VL)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div className="bg-white border border-neutral-300 p-2.5">
                      <span className="text-xs text-neutral-500 block font-medium">OD Loin (Œil Droit)</span>
                      {renderMoroccanPrescription(selectedClientForView.odLoin || selectedClientForView.od || '')}
                    </div>
                    <div className="bg-white border border-neutral-300 p-2.5">
                      <span className="text-xs text-neutral-500 block font-medium">OG Loin (Œil Gauche)</span>
                      {renderMoroccanPrescription(selectedClientForView.ogLoin || selectedClientForView.og || '')}
                    </div>
                  </div>
                </div>

                <div className="bg-[#FDFBF7] border-2 border-neutral-900 p-4 space-y-3">
                  <h4 className="font-semibold text-xs text-[#4A0E17] uppercase tracking-wider" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                    Vision de Près (VP)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div className="bg-white border border-neutral-300 p-2.5">
                      <span className="text-xs text-neutral-500 block font-medium">OD Près (Œil Droit)</span>
                      {renderMoroccanPrescription(selectedClientForView.odPres || '')}
                    </div>
                    <div className="bg-white border border-neutral-300 p-2.5">
                      <span className="text-xs text-neutral-500 block font-medium">OG Près (Œil Gauche)</span>
                      {renderMoroccanPrescription(selectedClientForView.ogPres || '')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-sm pt-1">
                  <div className="bg-white border border-neutral-900 p-2.5">
                    <span className="text-xs text-neutral-500 block font-medium">EIP</span>
                    <span className="font-mono font-semibold text-neutral-800">{selectedClientForView.eip || '-'}</span>
                  </div>
                  <div className="bg-white border border-neutral-900 p-2.5">
                    <span className="text-xs text-neutral-500 block font-medium">ADD</span>
                    <span className="font-mono font-semibold text-neutral-800">{selectedClientForView.add || '-'}</span>
                  </div>
                  <div className="bg-white border border-neutral-900 p-2.5">
                    <span className="text-xs text-neutral-500 block font-medium">Vision</span>
                    <span className="font-semibold text-neutral-800">{selectedClientForView.vision || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Financial Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-white border-2 border-neutral-900 p-3 text-center">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1">Prix Total</span>
                  <span className="text-base font-bold font-mono text-[#4A0E17]">{selectedClientForView.prix.toFixed(2)} DH</span>
                </div>
                <div className="bg-white border-2 border-neutral-900 p-3 text-center">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1">Avance Payée</span>
                  <span className="text-base font-bold font-mono text-emerald-700">{selectedClientForView.avance.toFixed(2)} DH</span>
                </div>
                <div className="bg-white border-2 border-neutral-900 p-3 text-center">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1">Reste à Payer</span>
                  <span className={`text-base font-bold font-mono ${selectedClientForView.reste > 0 ? 'text-red-600' : 'text-neutral-800'}`}>
                    {selectedClientForView.reste.toFixed(2)} DH
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t-2 border-neutral-900 bg-[#FDFBF7] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  const c = selectedClientForView;
                  setSelectedClientForView(null);
                  handleEdit(c);
                }}
                className="px-4 py-2 border-2 border-neutral-900 text-[#4A0E17] hover:bg-[#4A0E17]/5 text-sm rounded-none font-medium cursor-pointer flex items-center gap-1.5"
              >
                <Edit2 className="w-4 h-4" />
                Modifier cette fiche
              </button>
              <button
                type="button"
                onClick={() => setSelectedClientForView(null)}
                className="px-5 py-2 bg-[#4A0E17] text-white hover:bg-[#380910] text-sm rounded-none font-medium cursor-pointer border-2 border-neutral-900"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Client Profile Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-3xl border-2 border-neutral-900 rounded-none shadow-xl overflow-hidden max-h-[90vh] flex flex-col my-auto">
            <div className="px-6 py-4 border-b-2 border-neutral-900 flex items-center justify-between bg-[#FDFBF7]">
              <h3 className="font-semibold text-lg text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                {editingId ? "Modifier la Fiche Client" : "Nouvelle Fiche Client"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClient} className="p-6 overflow-y-auto flex-1 space-y-6">
              {/* Row 1: Num & DateBl */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Num *
                  </label>
                  <input
                    type="text"
                    required
                    value={num}
                    onChange={(e) => setNum(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    DateBl *
                  </label>
                  <input
                    type="date"
                    required
                    value={dateBl}
                    onChange={(e) => setDateBl(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
              </div>

              {/* Row 2: Nom & Tel */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Nom du Client *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nom complet..."
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Téléphone (Tel)
                  </label>
                  <input
                    type="text"
                    placeholder="06XXXXXXXX..."
                    value={tel}
                    onChange={(e) => setTel(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
              </div>

              {/* Row 3: Monture & Verre */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Monture
                  </label>
                  <input
                    type="text"
                    placeholder="Référence / Nom de la monture..."
                    value={monture}
                    onChange={(e) => setMonture(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Verre
                  </label>
                  <input
                    type="text"
                    placeholder="Type de verre (Organique, Anti-reflet...)"
                    value={verre}
                    onChange={(e) => setVerre(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
              </div>

              {/* Vision de Loin (OD & OG Loin) */}
              <div className="p-4 bg-[#FAF7F2] border-2 border-neutral-900 space-y-3">
                <h4 className="font-bold text-xs text-[#4A0E17] uppercase tracking-wider">
                  Vision de Loin (VL)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                      OD Loin (Œil Droit)
                    </label>
                     <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Sphère</span>
                        <input
                          type="text"
                          value={odLoinSph}
                          onChange={(e) => setOdLoinSph(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Cylindre</span>
                        <input
                          type="text"
                          value={odLoinCyl}
                          onChange={(e) => setOdLoinCyl(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Axe (°)</span>
                        <input
                          type="text"
                          value={odLoinAxe}
                          onChange={(e) => setOdLoinAxe(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                      OG Loin (Œil Gauche)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Sphère</span>
                        <input
                          type="text"
                          value={ogLoinSph}
                          onChange={(e) => setOgLoinSph(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Cylindre</span>
                        <input
                          type="text"
                          value={ogLoinCyl}
                          onChange={(e) => setOgLoinCyl(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Axe (°)</span>
                        <input
                          type="text"
                          value={ogLoinAxe}
                          onChange={(e) => setOgLoinAxe(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Vision de Près (OD & OG Près) */}
              <div className="p-4 bg-[#FAF7F2] border-2 border-neutral-900 space-y-3">
                <h4 className="font-bold text-xs text-[#4A0E17] uppercase tracking-wider">
                  Vision de Près (VP)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                      OD Près (Œil Droit)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Sphère</span>
                        <input
                          type="text"
                          value={odPresSph}
                          onChange={(e) => setOdPresSph(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Cylindre</span>
                        <input
                          type="text"
                          value={odPresCyl}
                          onChange={(e) => setOdPresCyl(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Axe (°)</span>
                        <input
                          type="text"
                          value={odPresAxe}
                          onChange={(e) => setOdPresAxe(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                      OG Près (Œil Gauche)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Sphère</span>
                        <input
                          type="text"
                          value={ogPresSph}
                          onChange={(e) => setOgPresSph(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Cylindre</span>
                        <input
                          type="text"
                          value={ogPresCyl}
                          onChange={(e) => setOgPresCyl(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-neutral-500 block mb-0.5">Axe (°)</span>
                        <input
                          type="text"
                          value={ogPresAxe}
                          onChange={(e) => setOgPresAxe(e.target.value)}
                          className="w-full bg-white border-2 border-neutral-900 px-2 py-1.5 text-sm font-mono rounded-none focus:outline-none focus:border-[#4A0E17]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 5: EIP, ADD, Vision */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    EIP
                  </label>
                  <input
                    type="text"
                    placeholder="EIP..."
                    value={eip}
                    onChange={(e) => setEip(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    ADD
                  </label>
                  <input
                    type="text"
                    placeholder="Addition..."
                    value={add}
                    onChange={(e) => setAdd(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Vision
                  </label>
                  <input
                    type="text"
                    placeholder="Près / Loin / Progressif..."
                    value={vision}
                    onChange={(e) => setVision(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
              </div>

              {/* Row 6: Prix, Avance, Reste */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t-2 border-neutral-900">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Prix (DH) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0.00"
                    value={prix}
                    onChange={(e) => setPrix(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm font-mono font-bold text-[#4A0E17] rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Avance (DH)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={avance}
                    onChange={(e) => setAvance(e.target.value)}
                    className="w-full bg-[#FDFBF7] border-2 border-neutral-900 px-3.5 py-2 text-sm font-mono font-semibold text-emerald-700 rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Reste (DH)
                  </label>
                  <div className="w-full bg-neutral-100 border-2 border-neutral-900 px-3.5 py-2 text-sm font-mono font-bold text-red-600 rounded-none flex items-center">
                    {calculatedReste.toFixed(2)} DH
                  </div>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-4 border-t-2 border-neutral-900 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSmartCalculate}
                  className="px-4 py-2.5 bg-amber-100 border-2 border-neutral-900 text-[#4A0E17] hover:bg-amber-200 text-sm rounded-none font-medium cursor-pointer flex items-center gap-2"
                  title="Calcul automatique intelligent (VL, VP ou ADD)"
                >
                  <span>Calcul Automatique</span>
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 border-2 border-neutral-900 text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#4A0E17] text-white hover:bg-[#380910] text-sm rounded-none font-medium cursor-pointer border-2 border-neutral-900 flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    {editingId ? "Mettre à jour" : "Enregistrer la fiche"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Error Popup Modal for Calculation */}
      {calcErrorModalMsg && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border-2 border-neutral-900 rounded-none shadow-xl overflow-hidden p-6 text-center">
            <div className="w-12 h-12 bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4 border-2 border-amber-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-lg text-neutral-900 mb-2" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Calcul automatique impossible
            </h3>
            <p className="text-sm text-neutral-600 mb-6 leading-relaxed">
              {calcErrorModalMsg}
            </p>
            <button
              type="button"
              onClick={() => setCalcErrorModalMsg(null)}
              className="w-full px-4 py-2.5 bg-[#4A0E17] text-white hover:bg-[#380910] text-sm rounded-none font-medium cursor-pointer border-2 border-neutral-900"
            >
              Compris
            </button>
          </div>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {clientToDelete && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm border-2 border-neutral-900 rounded-none shadow-xl overflow-hidden p-6 text-center">
            <div className="w-12 h-12 bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4 border-2 border-red-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-lg text-neutral-900 mb-2" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Confirmer la suppression
            </h3>
            <p className="text-sm text-neutral-500 mb-6">
              Voulez-vous vraiment supprimer la fiche du client <span className="font-semibold text-neutral-800">{clientToDelete.nom}</span> ?
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setClientToDelete(null)}
                className="flex-1 px-4 py-2.5 border-2 border-neutral-900 text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 px-4 py-2.5 bg-red-600 text-white hover:bg-red-700 text-sm rounded-none font-medium cursor-pointer border-2 border-neutral-900"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
