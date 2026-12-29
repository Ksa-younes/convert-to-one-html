import React, { useState } from 'react';
import { Plus, Search, SlidersHorizontal, UserPlus, Info, Trash2, ArrowUpRight, ArrowDownRight, X, Phone, FileText, AlertTriangle, Smile, Frown, Pencil, Check } from 'lucide-react';
import { CreditClient, CreditLog } from '../../types/credits';
import { storage } from '../../services/storage';

export const CreditsPage: React.FC = () => {
  const [clients, setClients] = useState<CreditClient[]>(() => {
    return storage.get<CreditClient[]>('credit_clients', []);
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'alpha' | 'desc' | 'asc'>('date');
  const [hideZero, setHideZero] = useState(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSortModalOpen, setIsSortModalOpen] = useState(false);
  const [selectedClientForInfo, setSelectedClientForInfo] = useState<CreditClient | null>(null);

  // Delete confirmation popup state
  const [clientToDelete, setClientToDelete] = useState<CreditClient | null>(null);

  // New client form state
  const [newName, setNewName] = useState('');
  const [newDescOrPhone, setNewDescOrPhone] = useState('');
  const [newInitialAmount, setNewInitialAmount] = useState('');

  // Amount adjust modal (+ / -) state
  const [adjustClient, setAdjustClient] = useState<CreditClient | null>(null);
  const [adjustType, setAdjustType] = useState<'add' | 'subtract'>('add');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

  // Edit / delete individual log state
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editLogType, setEditLogType] = useState<'add' | 'subtract'>('add');
  const [editLogAmount, setEditLogAmount] = useState('');
  const [editLogNote, setEditLogNote] = useState('');
  const [editLogDate, setEditLogDate] = useState('');
  const [logToDelete, setLogToDelete] = useState<CreditLog | null>(null);

  // Save to storage helper
  const updateClients = (updated: CreditClient[]) => {
    setClients(updated);
    storage.set('credit_clients', updated);
  };

  const handleAddClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const initialAmt = parseFloat(newInitialAmount) || 0;
    const now = new Date().toISOString();
    
    const initialLogs: CreditLog[] = initialAmt > 0 ? [{
      id: Math.random().toString(36).substring(2, 9),
      type: 'add',
      amount: initialAmt,
      previousBalance: 0,
      newBalance: initialAmt,
      timestamp: now,
      note: ''
    }] : [];

    const newClient: CreditClient = {
      id: Math.random().toString(36).substring(2, 9),
      name: newName.trim(),
      descriptionOrPhone: newDescOrPhone.trim(),
      amount: initialAmt,
      createdAt: now,
      logs: initialLogs
    };

    updateClients([newClient, ...clients]);
    setNewName('');
    setNewDescOrPhone('');
    setNewInitialAmount('');
    setIsAddModalOpen(false);
  };

  const handleOpenAdjust = (client: CreditClient, type: 'add' | 'subtract') => {
    setAdjustClient(client);
    setAdjustType(type);
    setAdjustAmount('');
    setAdjustNote('');
  };

  const handleConfirmAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustClient) return;
    const val = parseFloat(adjustAmount);
    if (isNaN(val) || val <= 0) return;

    const prevBalance = adjustClient.amount;
    const newBalance = adjustType === 'add' ? prevBalance + val : Math.max(0, prevBalance - val);
    const now = new Date().toISOString();

    const newLog: CreditLog = {
      id: Math.random().toString(36).substring(2, 9),
      type: adjustType,
      amount: val,
      previousBalance: prevBalance,
      newBalance: newBalance,
      timestamp: now,
      note: adjustNote.trim()
    };

    const updatedClients = clients.map(c => {
      if (c.id === adjustClient.id) {
        const updated = {
          ...c,
          amount: newBalance,
          logs: [newLog, ...c.logs]
        };
        if (selectedClientForInfo?.id === c.id) {
          setSelectedClientForInfo(updated);
        }
        return updated;
      }
      return c;
    });

    updateClients(updatedClients);
    setAdjustClient(null);
  };

  const handleConfirmDelete = () => {
    if (!clientToDelete) return;
    if (selectedClientForInfo?.id === clientToDelete.id) {
      setSelectedClientForInfo(null);
      setEditingLogId(null);
      setLogToDelete(null);
    }
    updateClients(clients.filter(c => c.id !== clientToDelete.id));
    setClientToDelete(null);
  };

  const roundMoney = (n: number): number => Math.round(n * 100) / 100;

  const toDateTimeLocalValue = (isoStr: string): string => {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const recalculateClientLogs = (
    logs: CreditLog[],
    baseBalance = 0,
    sortByTimestamp = false
  ): { logs: CreditLog[]; balance: number } => {
    if (logs.length === 0) {
      return { logs: [], balance: Math.max(0, roundMoney(baseBalance)) };
    }

    const chronological = [...logs].reverse();
    if (sortByTimestamp) {
      chronological.sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
    }

    let running = Math.max(0, roundMoney(baseBalance));
    const recalculated = chronological.map((log) => {
      const prev = running;
      const amt = roundMoney(log.amount);
      const next =
        log.type === 'add'
          ? roundMoney(prev + amt)
          : Math.max(0, roundMoney(prev - amt));
      running = next;
      return {
        ...log,
        amount: amt,
        previousBalance: prev,
        newBalance: next,
      };
    });

    return {
      logs: recalculated.reverse(),
      balance: running,
    };
  };

  const handleCloseInfoModal = () => {
    setSelectedClientForInfo(null);
    setEditingLogId(null);
    setLogToDelete(null);
  };

  const handleStartEditLog = (log: CreditLog) => {
    setEditingLogId(log.id);
    setEditLogType(log.type);
    setEditLogAmount(String(log.amount));
    setEditLogNote(log.note || '');
    setEditLogDate(toDateTimeLocalValue(log.timestamp));
  };

  const handleCancelEditLog = () => {
    setEditingLogId(null);
  };

  const handleSaveEditLog = (e: React.FormEvent, targetLog: CreditLog) => {
    e.preventDefault();
    if (!selectedClientForInfo) return;
    const val = parseFloat(editLogAmount);
    if (isNaN(val) || val <= 0) return;

    let nextTimestamp = targetLog.timestamp;
    let timestampChanged = false;
    if (editLogDate) {
      const originalLocal = toDateTimeLocalValue(targetLog.timestamp);
      if (editLogDate !== originalLocal) {
        const parsed = new Date(editLogDate);
        if (!isNaN(parsed.getTime())) {
          nextTimestamp = parsed.toISOString();
          timestampChanged = true;
        }
      }
    }

    const updatedClients = clients.map((c) => {
      if (c.id !== selectedClientForInfo.id) return c;
      const baseBalance = c.logs.length > 0 ? c.logs[c.logs.length - 1].previousBalance || 0 : 0;
      const modifiedLogs = c.logs.map((l) =>
        l.id === targetLog.id
          ? {
              ...l,
              type: editLogType,
              amount: roundMoney(val),
              note: editLogNote.trim(),
              timestamp: nextTimestamp,
            }
          : l
      );
      const { logs: recalculatedLogs, balance } = recalculateClientLogs(
        modifiedLogs,
        baseBalance,
        timestampChanged
      );
      const updated = {
        ...c,
        amount: balance,
        logs: recalculatedLogs,
      };
      setSelectedClientForInfo(updated);
      return updated;
    });

    updateClients(updatedClients);
    setEditingLogId(null);
  };

  const handleConfirmDeleteLog = () => {
    if (!selectedClientForInfo || !logToDelete) return;

    const updatedClients = clients.map((c) => {
      if (c.id !== selectedClientForInfo.id) return c;
      const baseBalance = c.logs.length > 0 ? c.logs[c.logs.length - 1].previousBalance || 0 : 0;
      const remainingLogs = c.logs.filter((l) => l.id !== logToDelete.id);
      const { logs: recalculatedLogs, balance } = recalculateClientLogs(
        remainingLogs,
        baseBalance,
        false
      );
      const updated = {
        ...c,
        amount: balance,
        logs: recalculatedLogs,
      };
      setSelectedClientForInfo(updated);
      return updated;
    });

    updateClients(updatedClients);
    if (editingLogId === logToDelete.id) {
      setEditingLogId(null);
    }
    setLogToDelete(null);
  };

  // Filter and sort clients
  const filteredClients = clients.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          c.descriptionOrPhone.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesZero = hideZero ? c.amount > 0 : true;
    return matchesSearch && matchesZero;
  }).sort((a, b) => {
    if (sortBy === 'date') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    } else if (sortBy === 'alpha') {
      return a.name.localeCompare(b.name);
    } else if (sortBy === 'desc') {
      return b.amount - a.amount;
    } else if (sortBy === 'asc') {
      return a.amount - b.amount;
    }
    return 0;
  });

  const totalCredit = clients.reduce((sum, c) => sum + c.amount, 0);

  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="w-full flex-1 flex flex-col bg-[#FDFBF7] rounded-none">
      {/* Top Banner / Header section */}
      <div className="w-full px-8 py-6 border-b border-[#e5e0d8] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#4A0E17]/10 flex items-center justify-center rounded-none text-[#4A0E17]">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-medium text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Crédit
            </h1>
            <p className="text-xs text-neutral-500 font-noto">
              Gestion des crédits clients
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsSortModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 border border-[#4A0E17]/30 text-[#4A0E17] bg-white hover:bg-[#4A0E17]/5 transition-colors rounded-none text-sm font-medium cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Trier
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2 bg-[#4A0E17] text-white hover:bg-[#380910] transition-colors rounded-none text-sm font-medium cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Nouveau Client
          </button>
        </div>
      </div>

      {/* Search & Total Bar */}
      <div className="w-full px-8 py-5 flex items-center gap-4">
        <div className="bg-white border-2 border-neutral-900 px-4 py-2.5 flex items-center gap-3 rounded-none min-w-[200px]">
          <span className="text-xs uppercase tracking-wider text-neutral-500 font-medium">Total:</span>
          <span className="text-base font-semibold text-[#4A0E17]">{totalCredit.toFixed(2)} DH</span>
        </div>

        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            placeholder="..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border-2 border-neutral-900 pl-10 pr-4 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="w-full px-8 pb-12 flex-1">
        {filteredClients.length === 0 ? (
          <div className="w-full bg-white border-2 border-neutral-900 rounded-none p-16 flex flex-col items-center justify-center text-center mt-2">
            <div className="w-16 h-16 bg-[#4A0E17]/5 rounded-none flex items-center justify-center text-[#4A0E17] mb-4 border-2 border-[#4A0E17]">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-medium text-[#4A0E17] mb-1" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Aucun crédit en cours
            </h3>
            <p className="text-sm text-neutral-500 max-w-sm mb-6 font-noto">
              {clients.length === 0 
                ? "Commencez par ajouter un client pour suivre ses crédits et ses paiements."
                : "Aucun client ne correspond à votre recherche."}
            </p>
            {clients.length === 0 && (
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#4A0E17] text-white hover:bg-[#380910] transition-colors rounded-none text-sm font-medium cursor-pointer border-2 border-neutral-900"
              >
                <Plus className="w-4 h-4" />
                Ajouter un client
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredClients.map((client) => (
              <div
                key={client.id}
                className="bg-white border-2 border-neutral-900 p-5 flex flex-col justify-between rounded-none hover:border-[#4A0E17] transition-all"
              >
                {/* Card Top */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-semibold text-base text-[#4A0E17] truncate" title={client.name}>
                      {client.name}
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedClientForInfo(client)}
                        title="Détails & Logs"
                        className="p-1.5 text-neutral-400 hover:text-[#4A0E17] hover:bg-[#4A0E17]/5 transition-colors rounded-none cursor-pointer"
                      >
                        <Info className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setClientToDelete(client)}
                        title="Supprimer"
                        className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors rounded-none cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {client.descriptionOrPhone && (
                    <p className="text-xs text-neutral-500 mb-4 line-clamp-2 flex items-center gap-1.5 font-noto">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      {client.descriptionOrPhone}
                    </p>
                  )}
                </div>

                {/* Card Balance & Actions */}
                <div className="pt-4 border-t border-[#f0ece1]">
                  <div className="flex items-baseline justify-between mb-4">
                    <span className="text-xs uppercase tracking-wider text-neutral-400 font-noto">Solde</span>
                    <span className="text-lg font-bold text-[#4A0E17]">{client.amount.toFixed(2)} DH</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenAdjust(client, 'subtract')}
                      className="flex items-center justify-center gap-1.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-none text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Smile className="w-3.5 h-3.5 text-emerald-600" />
                      Paiement (-)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAdjust(client, 'add')}
                      className="flex items-center justify-center gap-1.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-none text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Frown className="w-3.5 h-3.5 text-red-600" />
                      Crédit (+)
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: Delete Confirmation */}
      {clientToDelete && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm border border-[#e5e0d8] rounded-none shadow-xl overflow-hidden p-6 text-center font-noto">
            <div className="w-12 h-12 bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4 rounded-none">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-lg text-neutral-900 mb-2" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Confirmer la suppression
            </h3>
            <p className="text-sm text-neutral-500 mb-6">
              Voulez-vous vraiment supprimer le client <span className="font-semibold text-neutral-800">{clientToDelete.name}</span> ? Cette action est irréversible.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setClientToDelete(null)}
                className="flex-1 px-4 py-2.5 border border-[#e5e0d8] text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 px-4 py-2.5 bg-red-600 text-white hover:bg-red-700 text-sm rounded-none font-medium cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Nouveau Client */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-[#e5e0d8] rounded-none shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e5e0d8] flex items-center justify-between bg-[#FDFBF7]">
              <h3 className="font-semibold text-base text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                Nouveau Client Crédit
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddClient} className="p-6 space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1.5 font-noto">
                  Nom du client *
                </label>
                <input
                  type="text"
                  required
                  placeholder="..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-[#FDFBF7] border border-[#e5e0d8] px-3.5 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1.5 font-noto">
                  Description / Téléphone (Optionnel)
                </label>
                <input
                  type="text"
                  placeholder="..."
                  value={newDescOrPhone}
                  onChange={(e) => setNewDescOrPhone(e.target.value)}
                  className="w-full bg-[#FDFBF7] border border-[#e5e0d8] px-3.5 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1.5 font-noto">
                  Crédit initial (Optionnel)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="..."
                    value={newInitialAmount}
                    onChange={(e) => setNewInitialAmount(e.target.value)}
                    className="w-full bg-[#FDFBF7] border border-[#e5e0d8] px-3.5 py-2.5 pr-12 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-neutral-500 font-medium">
                    DH
                  </span>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#e5e0d8]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-[#e5e0d8] text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#4A0E17] text-white hover:bg-[#380910] text-sm rounded-none font-medium cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Options de tri */}
      {isSortModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-[#e5e0d8] rounded-none shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e5e0d8] flex items-center justify-between bg-[#FDFBF7]">
              <h3 className="font-semibold text-base text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                Options de tri
              </h3>
              <button
                type="button"
                onClick={() => setIsSortModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 font-noto">
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="sort"
                    checked={sortBy === 'date'}
                    onChange={() => setSortBy('date')}
                    className="text-[#4A0E17] focus:ring-[#4A0E17]"
                  />
                  <span className="text-sm text-neutral-800">Par date de création</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="sort"
                    checked={sortBy === 'alpha'}
                    onChange={() => setSortBy('alpha')}
                    className="text-[#4A0E17] focus:ring-[#4A0E17]"
                  />
                  <span className="text-sm text-neutral-800">Ordre alphabétique (A-Z)</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="sort"
                    checked={sortBy === 'desc'}
                    onChange={() => setSortBy('desc')}
                    className="text-[#4A0E17] focus:ring-[#4A0E17]"
                  />
                  <span className="text-sm text-neutral-800">Du plus grand au plus petit solde</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="sort"
                    checked={sortBy === 'asc'}
                    onChange={() => setSortBy('asc')}
                    className="text-[#4A0E17] focus:ring-[#4A0E17]"
                  />
                  <span className="text-sm text-neutral-800">Du plus petit au plus grand solde</span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#e5e0d8] flex items-center justify-between">
                <span className="text-sm text-neutral-800">Masquer les comptes à 0 DH</span>
                <input
                  type="checkbox"
                  checked={hideZero}
                  onChange={(e) => setHideZero(e.target.checked)}
                  className="w-4 h-4 accent-[#4A0E17] cursor-pointer"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#e5e0d8]">
                <button
                  type="button"
                  onClick={() => setIsSortModalOpen(false)}
                  className="px-4 py-2 border border-[#e5e0d8] text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => setIsSortModalOpen(false)}
                  className="px-5 py-2 bg-[#4A0E17] text-white hover:bg-[#380910] text-sm rounded-none font-medium cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Adjust Credit (+ or -) */}
      {adjustClient && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-[#e5e0d8] rounded-none shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e5e0d8] flex items-center justify-between bg-[#FDFBF7]">
              <h3 className="font-semibold text-base text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                {adjustType === 'add' ? 'Ajouter Crédit (+)' : 'Effectuer un Paiement (-)'} - {adjustClient.name}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustClient(null)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmAdjust} className="p-6 space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1.5 font-noto">
                  Montant ({adjustType === 'add' ? 'à ajouter' : 'payé / déduit'}) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    placeholder="..."
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(e.target.value)}
                    className="w-full bg-[#FDFBF7] border border-[#e5e0d8] px-3.5 py-2.5 pr-12 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-neutral-500 font-medium">
                    DH
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1.5 font-noto">
                  Note / Motif (Optionnel)
                </label>
                <input
                  type="text"
                  placeholder="..."
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  className="w-full bg-[#FDFBF7] border border-[#e5e0d8] px-3.5 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#e5e0d8]">
                <button
                  type="button"
                  onClick={() => setAdjustClient(null)}
                  className="px-4 py-2 border border-[#e5e0d8] text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 text-white text-sm rounded-none font-medium cursor-pointer ${
                    adjustType === 'add' ? 'bg-red-700 hover:bg-red-800' : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  Confirmer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Client Details & Logs */}
      {selectedClientForInfo && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl border border-[#e5e0d8] rounded-none shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#e5e0d8] flex items-center justify-between bg-[#FDFBF7]">
              <div>
                <h3 className="font-semibold text-lg text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                  {selectedClientForInfo.name}
                </h3>
                {selectedClientForInfo.descriptionOrPhone && (
                  <p className="text-xs text-neutral-500 font-noto mt-0.5">
                    {selectedClientForInfo.descriptionOrPhone}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleCloseInfoModal}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6 font-noto">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#FDFBF7] border border-[#e5e0d8] p-4 rounded-none">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1">Solde Actuel</span>
                  <span className="text-xl font-bold text-[#4A0E17]">{selectedClientForInfo.amount.toFixed(2)} DH</span>
                </div>
                <div className="bg-[#FDFBF7] border border-[#e5e0d8] p-4 rounded-none">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 block mb-1">Créé le</span>
                  <span className="text-sm font-medium text-neutral-800">{formatDate(selectedClientForInfo.createdAt)}</span>
                </div>
              </div>

              {/* Logs History */}
              <div>
                <h4 className="text-sm font-semibold text-[#4A0E17] uppercase tracking-wider mb-3">
                  Historique des transactions ({selectedClientForInfo.logs.length})
                </h4>

                {selectedClientForInfo.logs.length === 0 ? (
                  <p className="text-sm text-neutral-500 italic py-4 text-center border border-dashed border-[#e5e0d8]">
                    Aucune transaction enregistrée.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedClientForInfo.logs.map((log) => (
                      <div
                        key={log.id}
                        className={`p-3.5 bg-[#FDFBF7] border rounded-none transition-colors ${
                          editingLogId === log.id ? 'border-[#4A0E17]' : 'border-[#e5e0d8]'
                        }`}
                      >
                        {editingLogId === log.id ? (
                          <form onSubmit={(e) => handleSaveEditLog(e, log)} className="space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setEditLogType('subtract')}
                                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border rounded-none cursor-pointer transition-colors ${
                                  editLogType === 'subtract'
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-white text-emerald-700 border-[#e5e0d8] hover:bg-emerald-50'
                                }`}
                              >
                                <Smile className="w-3.5 h-3.5" />
                                Paiement (-)
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditLogType('add')}
                                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border rounded-none cursor-pointer transition-colors ${
                                  editLogType === 'add'
                                    ? 'bg-red-700 text-white border-red-800'
                                    : 'bg-white text-red-700 border-[#e5e0d8] hover:bg-red-50'
                                }`}
                              >
                                <Frown className="w-3.5 h-3.5" />
                                Crédit (+)
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] uppercase tracking-wider text-neutral-500 font-medium mb-1">
                                  Montant (DH) *
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  required
                                  autoFocus
                                  value={editLogAmount}
                                  onChange={(e) => setEditLogAmount(e.target.value)}
                                  className="w-full bg-white border border-[#e5e0d8] px-3 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] uppercase tracking-wider text-neutral-500 font-medium mb-1">
                                  Date & heure
                                </label>
                                <input
                                  type="datetime-local"
                                  value={editLogDate}
                                  onChange={(e) => setEditLogDate(e.target.value)}
                                  className="w-full bg-white border border-[#e5e0d8] px-3 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] uppercase tracking-wider text-neutral-500 font-medium mb-1">
                                Note / Motif (Optionnel)
                              </label>
                              <input
                                type="text"
                                placeholder="..."
                                value={editLogNote}
                                onChange={(e) => setEditLogNote(e.target.value)}
                                className="w-full bg-white border border-[#e5e0d8] px-3 py-2 text-sm rounded-none focus:outline-none focus:border-[#4A0E17]"
                              />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e5e0d8]">
                              <button
                                type="button"
                                onClick={handleCancelEditLog}
                                className="px-3 py-1.5 border border-[#e5e0d8] bg-white text-neutral-700 hover:bg-neutral-50 text-xs rounded-none font-medium cursor-pointer"
                              >
                                Annuler
                              </button>
                              <button
                                type="submit"
                                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#4A0E17] text-white hover:bg-[#380910] text-xs rounded-none font-medium cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Enregistrer
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-8 h-8 shrink-0 flex items-center justify-center rounded-none font-bold text-xs ${
                                log.type === 'add' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                              }`} title={log.type === 'add' ? 'Crédit' : 'Paiement'}>
                                {log.type === 'add' ? <Frown className="w-4 h-4" /> : <Smile className="w-4 h-4" />}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`text-sm font-semibold ${log.type === 'add' ? 'text-red-700' : 'text-emerald-700'}`}>
                                    {log.type === 'add' ? '+' : '-'}{log.amount.toFixed(2)} DH
                                  </span>
                                  {log.note && log.note.trim() !== '' && (
                                    <span className="text-xs text-neutral-500 bg-white px-2 py-0.5 border border-[#e5e0d8] break-words">
                                      {log.note}
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs text-neutral-400 mt-0.5 block">
                                  {formatDate(log.timestamp)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEditLog(log)}
                                title="Modifier cette transaction"
                                className="p-1.5 text-neutral-400 hover:text-[#4A0E17] hover:bg-[#4A0E17]/5 transition-colors rounded-none cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setLogToDelete(log)}
                                title="Supprimer cette transaction"
                                className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors rounded-none cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#e5e0d8] bg-[#FDFBF7] flex justify-end">
              <button
                type="button"
                onClick={handleCloseInfoModal}
                className="px-5 py-2 bg-[#4A0E17] text-white hover:bg-[#380910] text-sm rounded-none font-medium cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Delete Single Log Confirmation */}
      {selectedClientForInfo && logToDelete && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm border border-[#e5e0d8] rounded-none shadow-xl overflow-hidden p-6 text-center font-noto">
            <div className="w-12 h-12 bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4 rounded-none">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-lg text-neutral-900 mb-2" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
              Supprimer la transaction
            </h3>
            <p className="text-sm text-neutral-500 mb-2">
              Voulez-vous supprimer cette transaction de{' '}
              <span className={`font-semibold ${logToDelete.type === 'add' ? 'text-red-700' : 'text-emerald-700'}`}>
                {logToDelete.type === 'add' ? '+' : '-'}{logToDelete.amount.toFixed(2)} DH
              </span>{' '}
              du {formatDate(logToDelete.timestamp)} ?
            </p>
            {logToDelete.note && logToDelete.note.trim() !== '' && (
              <p className="text-xs text-neutral-600 bg-[#FDFBF7] border border-[#e5e0d8] px-2.5 py-1.5 mb-3 inline-block">
                {logToDelete.note}
              </p>
            )}
            <p className="text-xs text-neutral-400 mb-6">
              Le solde de {selectedClientForInfo.name} sera recalculé automatiquement.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setLogToDelete(null)}
                className="flex-1 px-4 py-2.5 border border-[#e5e0d8] text-neutral-700 hover:bg-neutral-50 text-sm rounded-none font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteLog}
                className="flex-1 px-4 py-2.5 bg-red-600 text-white hover:bg-red-700 text-sm rounded-none font-medium cursor-pointer"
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
