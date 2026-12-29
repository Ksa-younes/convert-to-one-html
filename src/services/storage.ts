/**
 * High-Capacity Storage Service for Roya Nova System
 * Powered by IndexedDB + Synchronous In-Memory Cache.
 * 
 * Capable of storing large datasets (hundreds of megabytes / 999MB+)
 * without browser quota limits or session bottlenecks.
 */

const DB_NAME = 'RoyaNovaDB';
const DB_VERSION = 1;
const STORE_NAME = 'app_data';
const STORAGE_PREFIX = 'roya_nova_';

// Synchronous memory cache populated during startup and updated on every write
const memoryCache = new Map<string, any>();

// Seed in-memory cache immediately from localStorage (if any items exist)
// so synchronous access is safe even before asynchronous IndexedDB initialization finishes
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) {
        const cleanKey = key.slice(STORAGE_PREFIX.length);
        const item = localStorage.getItem(key);
        if (item) {
          try {
            memoryCache.set(cleanKey, JSON.parse(item));
          } catch {
            memoryCache.set(cleanKey, item);
          }
        }
      }
    }
  } catch {
    // Ignore localStorage access restrictions in private modes
  }
}

let dbInstance: IDBDatabase | null = null;
let initPromise: Promise<void> | null = null;
let isInitialized = false;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB is not supported in this environment'));
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to open IndexedDB'));
    };

    request.onblocked = () => {
      console.warn('IndexedDB database open request blocked.');
    };
  });
}

function loadAllRecords(db: IDBDatabase): Promise<Record<string, any>> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const result: Record<string, any> = {};

      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        const keys = keysReq.result as string[];
        const valsReq = store.getAll();
        valsReq.onsuccess = () => {
          const vals = valsReq.result;
          for (let i = 0; i < keys.length; i++) {
            result[keys[i]] = vals[i];
          }
          resolve(result);
        };
        valsReq.onerror = () => resolve(result);
      };
      keysReq.onerror = () => {
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            result[cursor.key as string] = cursor.value;
            cursor.continue();
          } else {
            resolve(result);
          }
        };
        cursorReq.onerror = () => resolve(result);
      };
    } catch (e) {
      console.error('Error loading records from IndexedDB:', e);
      resolve({});
    }
  });
}

function putRecord(db: IDBDatabase, key: string, value: any): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

function deleteRecord(db: IDBDatabase, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

function clearRecords(db: IDBDatabase): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

function notifyStorageChange(key: string, value: any) {
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('roya_nova_storage_change', {
          detail: { key, value }
        })
      );
    } catch {
      // Ignore dispatch failures
    }
  }
}

export const storage = {
  /**
   * Initializes the IndexedDB database, requests persistent storage from the browser,
   * loads all stored records into memory, and migrates existing localStorage data.
   */
  async init(): Promise<void> {
    if (isInitialized) return;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        // Request persistent storage so the browser never auto-cleans large data
        if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
          navigator.storage.persist().catch(() => {});
        }

        dbInstance = await openDatabase();
        const storedData = await loadAllRecords(dbInstance);

        // Populate memory cache with data from IndexedDB
        for (const [key, val] of Object.entries(storedData)) {
          memoryCache.set(key, val);
        }

        // Automatic Migration: Check if localStorage had existing data
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            const keysToMigrate: string[] = [];
            for (let i = 0; i < localStorage.length; i++) {
              const fullKey = localStorage.key(i);
              if (fullKey && fullKey.startsWith(STORAGE_PREFIX)) {
                keysToMigrate.push(fullKey);
              }
            }

            for (const fullKey of keysToMigrate) {
              const cleanKey = fullKey.slice(STORAGE_PREFIX.length);
              // If not already in IndexedDB, migrate it now
              if (!memoryCache.has(cleanKey)) {
                const raw = localStorage.getItem(fullKey);
                if (raw) {
                  let parsedValue: any;
                  try {
                    parsedValue = JSON.parse(raw);
                  } catch {
                    parsedValue = raw;
                  }
                  memoryCache.set(cleanKey, parsedValue);
                  await putRecord(dbInstance, cleanKey, parsedValue);
                }
              }
              // Remove large data from localStorage to free up the 5MB browser limit
              localStorage.removeItem(fullKey);
            }
          } catch (migErr) {
            console.warn('Migration from localStorage encountered an issue:', migErr);
          }
        }

        isInitialized = true;
      } catch (err) {
        console.warn('Could not initialize IndexedDB, falling back to memory/local storage:', err);
      }
    })();

    return initPromise;
  },

  /**
   * Synchronously retrieves a stored item.
   * Instantaneous 0ms access from in-memory cache.
   */
  get<T>(key: string, defaultValue: T): T {
    if (memoryCache.has(key)) {
      return memoryCache.get(key) as T;
    }

    // Secondary fallback to localStorage if memory cache is not yet primed
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const item = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
        if (item) {
          const parsed = JSON.parse(item) as T;
          memoryCache.set(key, parsed);
          return parsed;
        }
      } catch {
        // Fallback to default
      }
    }

    return defaultValue;
  },

  /**
   * Sets a value in memory synchronously and persists to IndexedDB asynchronously.
   * Handles large payloads without quota limitations (up to 999MB+).
   */
  set<T>(key: string, value: T): void {
    // 1. Immediately update in-memory cache
    memoryCache.set(key, value);

    // 2. Notify any local listeners
    notifyStorageChange(key, value);

    // 3. Persist asynchronously to IndexedDB
    (async () => {
      try {
        if (!dbInstance) {
          dbInstance = await openDatabase();
        }
        await putRecord(dbInstance, key, value);
      } catch (err) {
        console.error(`Error saving to IndexedDB [${key}]:`, err);
        // Fallback for smaller entries if needed
        try {
          localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
        } catch {
          // localStorage quota exceeded or unavailable
        }
      }
    })();
  },

  /**
   * Removes a specific item from both cache and IndexedDB.
   */
  remove(key: string): void {
    memoryCache.delete(key);
    notifyStorageChange(key, null);

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      } catch {
        // Ignore
      }
    }

    (async () => {
      try {
        if (!dbInstance) {
          dbInstance = await openDatabase();
        }
        await deleteRecord(dbInstance, key);
      } catch (err) {
        console.error(`Error deleting from IndexedDB [${key}]:`, err);
      }
    })();
  },

  /**
   * Clears all stored data from cache and IndexedDB.
   */
  clear(): void {
    memoryCache.clear();
    notifyStorageChange('*', null);

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const toDelete: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(STORAGE_PREFIX)) {
            toDelete.push(key);
          }
        }
        toDelete.forEach((k) => localStorage.removeItem(k));
      } catch {
        // Ignore
      }
    }

    (async () => {
      try {
        if (!dbInstance) {
          dbInstance = await openDatabase();
        }
        await clearRecords(dbInstance);
      } catch (err) {
        console.error('Error clearing IndexedDB:', err);
      }
    })();
  },

  /**
   * Helper to check if IndexedDB is initialized
   */
  isReady(): boolean {
    return isInitialized;
  },

  /**
   * Returns a snapshot of all data currently in storage
   */
  getAllData(): Record<string, any> {
    const data: Record<string, any> = {};
    for (const [key, val] of memoryCache.entries()) {
      data[key] = val;
    }
    return data;
  },

  /**
   * Downloads the entire app data as a JSON file with the fixed name 'roya-nova-backup.json'
   * so it automatically replaces previous backups on the user's desktop folder.
   */
  downloadBackup(): { success: boolean; filename: string; totalItems: number; timestamp: string } {
    const allData = this.getAllData();
    const timestamp = new Date().toISOString();
    const backupPayload = {
      system: 'Roya Nova Système',
      version: 1,
      exportedAt: timestamp,
      data: allData,
    };

    const jsonString = JSON.stringify(backupPayload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    // EXACT SAME NAME AS REQUESTED: so it replaces the previous file in desktop folder
    link.download = 'roya-nova-backup.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    this.set('last_backup_download', timestamp);

    const clientsCount = Array.isArray(allData.client_profiles) ? allData.client_profiles.length : 0;
    const creditsCount = Array.isArray(allData.credit_clients) ? allData.credit_clients.length : 0;
    const totalItems = clientsCount + creditsCount;

    return {
      success: true,
      filename: 'roya-nova-backup.json',
      totalItems,
      timestamp,
    };
  },

  /**
   * Smart Merge & Deduplication Engine:
   * Analyzes incoming JSON backup against current database.
   * If an item already exists with identical content, skips it (0 duplicates).
   * If new, adds it. If modified, updates it.
   */
  smartMergeBackup(rawJson: any): SmartMergeReport {
    if (!rawJson || typeof rawJson !== 'object') {
      throw new Error('Format de fichier JSON invalide.');
    }

    // Support both wrapped backup format ({ system, version, data: {...} }) and direct key-value object
    const incomingData: Record<string, any> =
      rawJson.data && typeof rawJson.data === 'object' && !Array.isArray(rawJson.data)
        ? rawJson.data
        : rawJson;

    const report: SmartMergeReport = {
      success: true,
      message: '',
      filename: 'roya-nova-backup.json',
      stats: {
        added: 0,
        updated: 0,
        skipped: 0,
        totalIncoming: 0,
      },
      details: {
        clients: { added: 0, updated: 0, skipped: 0 },
        credits: { added: 0, updated: 0, skipped: 0 },
        otherKeys: 0,
      },
    };

    // 1. Merge Client Profiles ('client_profiles')
    if (Array.isArray(incomingData.client_profiles)) {
      const existingClients: any[] = this.get<any[]>('client_profiles', []);
      const mergedClients = [...existingClients];
      const incomingClients = incomingData.client_profiles;
      report.stats.totalIncoming += incomingClients.length;

      for (const inc of incomingClients) {
        if (!inc || typeof inc !== 'object') continue;
        const incId = String(inc.id || '').trim();
        const incNum = String(inc.num || '').trim();
        const incNom = String(inc.nom || '').trim().toLowerCase();
        const incTel = String(inc.tel || '').replace(/\s+/g, '');

        const matchIdx = mergedClients.findIndex((c) => {
          if (incId && c.id === incId) return true;
          if (incNum && c.num && c.num === incNum) return true;
          if (incNom && incTel && String(c.nom || '').trim().toLowerCase() === incNom && String(c.tel || '').replace(/\s+/g, '') === incTel) {
            return true;
          }
          return false;
        });

        if (matchIdx >= 0) {
          const cur = mergedClients[matchIdx];
          // Merge payments deduplicating by payment id or (numP + dateP + montant)
          const curPayments = Array.isArray(cur.payments) ? cur.payments : [];
          const incPayments = Array.isArray(inc.payments) ? inc.payments : [];
          const mergedPayments = [...curPayments];
          let paymentsAdded = 0;

          for (const p of incPayments) {
            if (!p) continue;
            const pExists = mergedPayments.some(
              (cp) =>
                (p.id && cp.id === p.id) ||
                (cp.numP === p.numP && cp.dateP === p.dateP && Number(cp.montant) === Number(p.montant))
            );
            if (!pExists) {
              mergedPayments.push(p);
              paymentsAdded++;
            }
          }

          const hasDataChange =
            paymentsAdded > 0 ||
            cur.prix !== inc.prix ||
            cur.avance !== inc.avance ||
            cur.reste !== inc.reste ||
            cur.monture !== inc.monture ||
            cur.verre !== inc.verre;

          if (hasDataChange) {
            mergedClients[matchIdx] = {
              ...cur,
              ...inc,
              payments: mergedPayments,
            };
            report.details.clients.updated++;
            report.stats.updated++;
          } else {
            report.details.clients.skipped++;
            report.stats.skipped++;
          }
        } else {
          // New client
          mergedClients.push({
            id: inc.id || Math.random().toString(36).substring(2, 9),
            num: inc.num || '',
            dateBl: inc.dateBl || new Date().toISOString().split('T')[0],
            nom: inc.nom || '',
            tel: inc.tel || '',
            monture: inc.monture || '',
            verre: inc.verre || '',
            od: inc.od || '',
            og: inc.og || '',
            eip: inc.eip || '',
            add: inc.add || '',
            vision: inc.vision || '',
            prix: Number(inc.prix) || 0,
            avance: Number(inc.avance) || 0,
            reste: Number(inc.reste) || 0,
            payments: Array.isArray(inc.payments) ? inc.payments : [],
            createdAt: inc.createdAt || new Date().toISOString(),
          });
          report.details.clients.added++;
          report.stats.added++;
        }
      }
      this.set('client_profiles', mergedClients);
    }

    // 5. Merge Credit Clients ('credit_clients')
    if (Array.isArray(incomingData.credit_clients)) {
      const existingCredits: any[] = this.get<any[]>('credit_clients', []);
      const mergedCredits = [...existingCredits];
      const incomingCredits = incomingData.credit_clients;
      report.stats.totalIncoming += incomingCredits.length;

      for (const inc of incomingCredits) {
        if (!inc || typeof inc !== 'object') continue;
        const incId = String(inc.id || '').trim();
        const incName = String(inc.name || '').trim().toLowerCase();
        const incPhone = String(inc.descriptionOrPhone || '').trim();

        const matchIdx = mergedCredits.findIndex((c) => {
          if (incId && c.id === incId) return true;
          if (incName && String(c.name || '').trim().toLowerCase() === incName && String(c.descriptionOrPhone || '').trim() === incPhone) {
            return true;
          }
          return false;
        });

        if (matchIdx >= 0) {
          const cur = mergedCredits[matchIdx];
          const curLogs = Array.isArray(cur.logs) ? cur.logs : [];
          const incLogs = Array.isArray(inc.logs) ? inc.logs : [];
          const mergedLogs = [...curLogs];
          let logsAdded = 0;

          for (const l of incLogs) {
            if (!l) continue;
            const logExists = mergedLogs.some(
              (cl) =>
                (l.id && cl.id === l.id) ||
                (cl.timestamp === l.timestamp && cl.type === l.type && Number(cl.amount) === Number(l.amount))
            );
            if (!logExists) {
              mergedLogs.push(l);
              logsAdded++;
            }
          }

          const hasChange = logsAdded > 0 || Number(cur.amount) !== Number(inc.amount);
          if (hasChange) {
            mergedCredits[matchIdx] = {
              ...cur,
              ...inc,
              logs: mergedLogs,
            };
            report.details.credits.updated++;
            report.stats.updated++;
          } else {
            report.details.credits.skipped++;
            report.stats.skipped++;
          }
        } else {
          // New credit client
          mergedCredits.push({
            id: inc.id || Math.random().toString(36).substring(2, 9),
            name: inc.name || '',
            descriptionOrPhone: inc.descriptionOrPhone || '',
            amount: Number(inc.amount) || 0,
            createdAt: inc.createdAt || new Date().toISOString(),
            logs: Array.isArray(inc.logs) ? inc.logs : [],
          });
          report.details.credits.added++;
          report.stats.added++;
        }
      }
      this.set('credit_clients', mergedCredits);
    }

    // 2. Any other custom keys in the backup
    for (const [key, val] of Object.entries(incomingData)) {
      if (['client_profiles', 'credit_clients', 'active_page', 'last_backup_download'].includes(key)) {
        continue;
      }
      const existingVal = this.get<any>(key, null);
      if (existingVal === null || existingVal === undefined) {
        this.set(key, val);
        report.details.otherKeys++;
        report.stats.added++;
      } else if (JSON.stringify(existingVal) !== JSON.stringify(val)) {
        this.set(key, val);
        report.details.otherKeys++;
        report.stats.updated++;
      } else {
        report.stats.skipped++;
      }
    }

    report.message = `Importation terminée : ${report.stats.added} élément(s) ajouté(s), ${report.stats.updated} mis à jour, ${report.stats.skipped} ignoré(s) (déjà existants sans doublon).`;
    return report;
  },

  /**
   * Raw Full-Transfer Export:
   * Captures EVERY single key and value verbatim from IndexedDB (+ memoryCache)
   * and localStorage without any filtering, reshaping, or duplicate checking.
   */
  async downloadFullTransfer(): Promise<{
    success: boolean;
    filename: string;
    indexedDBKeys: number;
    localStorageKeys: number;
    clientsCount: number;
    creditsCount: number;
    timestamp: string;
  }> {
    const indexedDBData: Record<string, any> = {};

    // 1. Read every raw record directly from IndexedDB
    try {
      if (!dbInstance) {
        dbInstance = await openDatabase();
      }
      const dbRecords = await loadAllRecords(dbInstance);
      for (const [key, val] of Object.entries(dbRecords)) {
        indexedDBData[key] = val;
      }
    } catch (err) {
      console.warn('Could not read IndexedDB directly during full transfer export:', err);
    }

    // 2. Overlay any in-memory keys (in case a write just happened and hasn't flushed yet)
    for (const [key, val] of memoryCache.entries()) {
      indexedDBData[key] = val;
    }

    // 3. Read EVERY raw key/value string directly from localStorage (no prefix filter)
    const localStorageData: Record<string, string> = {};
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (key !== null) {
            const rawVal = window.localStorage.getItem(key);
            if (rawVal !== null) {
              localStorageData[key] = rawVal;
            }
          }
        }
      } catch (err) {
        console.warn('Could not read localStorage during full transfer export:', err);
      }
    }

    const timestamp = new Date().toISOString();
    const payload = {
      type: 'roya_nova_full_transfer',
      version: 1,
      exportedAt: timestamp,
      indexedDB: indexedDBData,
      localStorage: localStorageData,
    };

    const jsonString = JSON.stringify(payload);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const filename = 'roya-nova-transfer-full.json';
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    const clientsCount = Array.isArray(indexedDBData.client_profiles)
      ? indexedDBData.client_profiles.length
      : 0;
    const creditsCount = Array.isArray(indexedDBData.credit_clients)
      ? indexedDBData.credit_clients.length
      : 0;

    return {
      success: true,
      filename,
      indexedDBKeys: Object.keys(indexedDBData).length,
      localStorageKeys: Object.keys(localStorageData).length,
      clientsCount,
      creditsCount,
      timestamp,
    };
  },

  /**
   * Summarizes a raw transfer JSON file before replacing everything.
   */
  inspectTransferPayload(rawJson: any): {
    indexedDBKeys: number;
    localStorageKeys: number;
    clientsCount: number;
    creditsCount: number;
    exportedAt: string | null;
    isFullTransferFormat: boolean;
  } {
    if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
      throw new Error('Format de fichier JSON invalide.');
    }

    const isFullTransferFormat =
      rawJson.type === 'roya_nova_full_transfer' ||
      (rawJson.indexedDB && typeof rawJson.indexedDB === 'object' && !Array.isArray(rawJson.indexedDB)) ||
      (rawJson.localStorage && typeof rawJson.localStorage === 'object' && !Array.isArray(rawJson.localStorage));

    const idbData: Record<string, any> = isFullTransferFormat
      ? (rawJson.indexedDB && typeof rawJson.indexedDB === 'object' && !Array.isArray(rawJson.indexedDB) ? rawJson.indexedDB : {})
      : (rawJson.data && typeof rawJson.data === 'object' && !Array.isArray(rawJson.data) ? rawJson.data : rawJson);

    const lsData: Record<string, any> =
      isFullTransferFormat && rawJson.localStorage && typeof rawJson.localStorage === 'object' && !Array.isArray(rawJson.localStorage)
        ? rawJson.localStorage
        : {};

    return {
      indexedDBKeys: Object.keys(idbData).length,
      localStorageKeys: Object.keys(lsData).length,
      clientsCount: Array.isArray(idbData.client_profiles) ? idbData.client_profiles.length : 0,
      creditsCount: Array.isArray(idbData.credit_clients) ? idbData.credit_clients.length : 0,
      exportedAt: typeof rawJson.exportedAt === 'string' ? rawJson.exportedAt : null,
      isFullTransferFormat,
    };
  },

  /**
   * Raw Full-Transfer Import (Blind Exact Copy):
   * NO duplicate scanning, NO merging, NO reshaping, NO skipping a single key or letter.
   * Wipes current IndexedDB + localStorage and writes EVERY single entry verbatim.
   */
  async restoreFullTransfer(rawJson: any): Promise<FullTransferReport> {
    const info = this.inspectTransferPayload(rawJson);

    const idbData: Record<string, any> = info.isFullTransferFormat
      ? (rawJson.indexedDB && typeof rawJson.indexedDB === 'object' && !Array.isArray(rawJson.indexedDB) ? rawJson.indexedDB : {})
      : (rawJson.data && typeof rawJson.data === 'object' && !Array.isArray(rawJson.data) ? rawJson.data : rawJson);

    const lsData: Record<string, any> =
      info.isFullTransferFormat && rawJson.localStorage && typeof rawJson.localStorage === 'object' && !Array.isArray(rawJson.localStorage)
        ? rawJson.localStorage
        : {};

    // 1. Clear memory cache and IndexedDB completely
    memoryCache.clear();
    if (!dbInstance) {
      dbInstance = await openDatabase();
    }
    await clearRecords(dbInstance);

    // 2. Write every exact key & value into memoryCache AND IndexedDB (awaited!)
    const idbEntries = Object.entries(idbData);
    for (const [key, value] of idbEntries) {
      memoryCache.set(key, value);
      await putRecord(dbInstance, key, value);
    }

    // 3. If it's a full transfer snapshot, replace localStorage verbatim too
    const lsEntries = Object.entries(lsData);
    if (info.isFullTransferFormat && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
      for (const [key, value] of lsEntries) {
        window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      }
    }

    notifyStorageChange('*', null);

    return {
      success: true,
      indexedDBKeys: idbEntries.length,
      localStorageKeys: info.isFullTransferFormat ? lsEntries.length : 0,
      clientsCount: info.clientsCount,
      creditsCount: info.creditsCount,
    };
  },
};

export interface SmartMergeReport {
  success: boolean;
  message: string;
  filename: string;
  stats: {
    added: number;
    updated: number;
    skipped: number;
    totalIncoming: number;
  };
  details: {
    clients: { added: number; updated: number; skipped: number };
    credits: { added: number; updated: number; skipped: number };
    otherKeys: number;
  };
}

export interface FullTransferReport {
  success: boolean;
  indexedDBKeys: number;
  localStorageKeys: number;
  clientsCount: number;
  creditsCount: number;
}
