import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FileText,
  History,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Settings,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { A4SheetSvg } from './components/A4SheetSvg';
import { HistoryModal } from './components/HistoryModal';
import { LegendSymbolPreview } from './components/LegendSymbolIcon';
import { MapPreviewModal } from './components/MapPreviewModal';
import { SettingsModal } from './components/SettingsModal';
import { exportSheetPdf, exportSheetPng } from './exportUtils';
import { computePolygonAreaM2, formatAreaM2, projectPolygonToA4 } from './layout';
import {
  A4FontSizes,
  A4SheetSettings,
  CONSTANT_SCALE_LABEL,
  CoordinatePoint,
  DEFAULT_A4_FONT_SIZES,
  DEFAULT_COORD_TITLE,
  DEFAULT_PLAN_DATA,
  DEFAULT_SHEET_SETTINGS,
  HeaderField,
  HistoryEntry,
  LEGEND_SYMBOLS,
  LEGEND_SYMBOL_MAP,
  LegendItem,
  LegendSymbolType,
  PlanData,
  SHEET_LABELS,
  ScaleMode,
  SheetLanguage,
  createId,
} from './types';

// Bumped to v2 so users start cleanly with the new empty default layout
const STORAGE_KEY = 'plan-a4-data-v2';
const HISTORY_STORAGE_KEY = 'younescad-history-v1';
const SETTINGS_STORAGE_KEY = 'younescad-settings-v1';

function loadSettings(): A4SheetSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { language: 'fr', fontSizes: { ...DEFAULT_A4_FONT_SIZES } };
    }
    const parsed = JSON.parse(raw) as Partial<A4SheetSettings>;
    const language: SheetLanguage = parsed.language === 'ar' ? 'ar' : 'fr';
    const rawSizes = parsed.fontSizes as Partial<Record<keyof A4FontSizes, unknown>> | undefined;
    const fontSizes: A4FontSizes = { ...DEFAULT_A4_FONT_SIZES };
    if (rawSizes && typeof rawSizes === 'object') {
      (Object.keys(DEFAULT_A4_FONT_SIZES) as (keyof A4FontSizes)[]).forEach((key) => {
        const v = rawSizes[key];
        if (typeof v === 'number' && Number.isFinite(v) && v >= 3 && v <= 28) {
          fontSizes[key] = Math.round(v * 10) / 10;
        }
      });
    }
    return { language, fontSizes };
  } catch {
    return { language: 'fr', fontSizes: { ...DEFAULT_A4_FONT_SIZES } };
  }
}

function clonePlanData(plan: PlanData): PlanData {
  return {
    ...plan,
    topLeft: plan.topLeft.map((f) => ({ ...f })),
    topRight: plan.topRight.map((f) => ({ ...f })),
    coordinates: plan.coordinates.map((pt) => ({ ...pt })),
    legendItems: plan.legendItems.map((item) => ({ ...item })),
  };
}

function loadHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HistoryEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.savedAt === 'string' &&
        item.data &&
        Array.isArray(item.data.topLeft) &&
        Array.isArray(item.data.topRight) &&
        Array.isArray(item.data.coordinates),
    );
  } catch {
    return [];
  }
}

const LEFT_PLACEHOLDERS = ['Province', 'Cercle', 'Arrondissement', 'C. Territoriale'];
const RIGHT_PLACEHOLDERS = ['DRANEF', 'DPANEF', 'CP', 'Forêt'];

const FILL_SWATCHES = ['#4ade80', '#86efac', '#fcd34d', '#93c5fd', '#d4d4d8', '#fca5a5'];

const A4_ASPECT = 210 / 297;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

function loadInitialData(): PlanData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PLAN_DATA;
    const parsed = JSON.parse(raw) as Partial<PlanData>;
    if (
      !Array.isArray(parsed.topLeft) ||
      !Array.isArray(parsed.topRight) ||
      !Array.isArray(parsed.coordinates)
    ) {
      return DEFAULT_PLAN_DATA;
    }
    return {
      topLeft: parsed.topLeft,
      topRight: parsed.topRight,
      mapTitle: typeof parsed.mapTitle === 'string' ? parsed.mapTitle : '',
      scaleLabel: CONSTANT_SCALE_LABEL,
      scaleMode: parsed.scaleMode === 'auto' ? 'auto' : 'scale',
      coordTitleLine1: DEFAULT_COORD_TITLE,
      coordTitleLine2: typeof parsed.coordTitleLine2 === 'string' ? parsed.coordTitleLine2 : '',
      coordinates: parsed.coordinates,
      fillEnabled: Boolean(parsed.fillEnabled),
      fillColor:
        typeof parsed.fillColor === 'string' ? parsed.fillColor : DEFAULT_PLAN_DATA.fillColor,
      fillOpacity:
        typeof parsed.fillOpacity === 'number' &&
        parsed.fillOpacity >= 0.1 &&
        parsed.fillOpacity <= 1
          ? parsed.fillOpacity
          : DEFAULT_PLAN_DATA.fillOpacity,
      legendEnabled: Boolean(parsed.legendEnabled),
      legendItems: Array.isArray(parsed.legendItems) ? parsed.legendItems : [],
    };
  } catch {
    return DEFAULT_PLAN_DATA;
  }
}

function parseBulkCoordinates(raw: string): CoordinatePoint[] {
  const lines = raw.split(/\r?\n/);
  const result: CoordinatePoint[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const xyMatch = trimmed.match(
      /X\s*[=:]\s*(-?\d+(?:[.,]\d+)?)\s*[,;\s]+Y\s*[=:]\s*(-?\d+(?:[.,]\d+)?)/i,
    );
    if (xyMatch) {
      result.push({
        id: createId('pt'),
        x: xyMatch[1].replace(',', '.'),
        y: xyMatch[2].replace(',', '.'),
      });
      continue;
    }

    const nums = trimmed.match(/-?\d+(?:[.,]\d+)?/g);
    if (nums && nums.length >= 2) {
      result.push({
        id: createId('pt'),
        x: nums[0].replace(',', '.'),
        y: nums[1].replace(',', '.'),
      });
    }
  }

  return result;
}

const inputBase =
  'w-full min-w-0 bg-white text-black border border-neutral-300 px-2.5 py-2.5 lg:py-1.5 text-base lg:text-sm outline-none focus:border-black transition-colors rounded-none placeholder:text-neutral-400 min-h-[44px] lg:min-h-[34px]';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}

function ToggleSwitch({ checked, onChange, ariaLabel }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center justify-end min-h-[44px] min-w-[48px] lg:min-h-0 lg:min-w-0 cursor-pointer shrink-0"
    >
      <span
        className={`relative inline-flex h-6 w-11 lg:h-5 lg:w-9 shrink-0 items-center border transition-colors ${
          checked ? 'bg-black border-black' : 'bg-white border-neutral-400'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 lg:h-3.5 lg:w-3.5 transform transition-transform ${
            checked
              ? 'translate-x-[22px] lg:translate-x-[18px] bg-white'
              : 'translate-x-[3px] lg:translate-x-[2px] bg-neutral-500'
          }`}
        />
      </span>
    </button>
  );
}

export default function App() {
  const [data, setData] = useState<PlanData>(() => loadInitialData());
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [exportingPng, setExportingPng] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [openSymbolPickerId, setOpenSymbolPickerId] = useState<string | null>(null);
  const [showMapPreview, setShowMapPreview] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<A4SheetSettings>(() => loadSettings());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [justSaved, setJustSaved] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [zoom, setZoom] = useState<number>(1);
  const [fitSize, setFitSize] = useState<{ w: number; h: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef<number>(1);
  const dataRef = useRef<PlanData>(data);
  const savedTimerRef = useRef<number | null>(null);
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const projected = useMemo(
    () => projectPolygonToA4(data, settings.fontSizes),
    [data, settings.fontSizes],
  );
  const areaM2 = useMemo(() => computePolygonAreaM2(data.coordinates), [data.coordinates]);
  const activeSheetLabels = SHEET_LABELS[settings.language];

  const measurePreviewFit = useCallback(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const isDesktop = window.innerWidth >= 1024;
    const padX = isDesktop ? 64 : 24;
    const padY = isDesktop ? 84 : 76;
    const availW = Math.max(120, rect.width - padX);
    const availH = Math.max(160, rect.height - padY);

    let w = availW;
    let h = w / A4_ASPECT;
    if (h > availH) {
      h = availH;
      w = h * A4_ASPECT;
    }
    setFitSize({ w: Math.floor(w), h: Math.floor(h) });
  }, []);

  useEffect(() => {
    measurePreviewFit();
    const el = previewContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measurePreviewFit());
    ro.observe(el);
    window.addEventListener('resize', measurePreviewFit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measurePreviewFit);
    };
  }, [measurePreviewFit, mobileView]);

  const handleZoomIn = () => setZoom((z) => clampZoom(z + 0.5));
  const handleZoomOut = () => setZoom((z) => clampZoom(z - 0.5));
  const handleZoomReset = () => {
    setZoom(1);
    const el = previewContainerRef.current;
    if (el) {
      el.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;

    const getTouchDistance = (t1: Touch, t2: Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchRef.current = {
          startDist: getTouchDistance(e.touches[0], e.touches[1]),
          startZoom: zoomRef.current,
        };
      } else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTapRef.current < 280) {
          setZoom((z) => (z > 1.2 ? 1 : 2));
          lastTapRef.current = 0;
        } else {
          lastTapRef.current = now;
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const dist = getTouchDistance(e.touches[0], e.touches[1]);
        if (pinchRef.current.startDist > 10) {
          setZoom(clampZoom(pinchRef.current.startZoom * (dist / pinchRef.current.startDist)));
        }
      }
    };

    const onTouchEnd = () => {
      pinchRef.current = null;
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  // Persist live working draft on every edit so closing the tab or losing power never loses progress
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignorer les erreurs de quota localStorage
    }
  }, [data]);

  // Extra flush on tab hide, navigation away, or sudden close
  useEffect(() => {
    const flushDraft = () => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dataRef.current));
      } catch {
        // Ignorer les erreurs de quota localStorage
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushDraft();
    };
    window.addEventListener('beforeunload', flushDraft);
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushDraft);
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Persist saved history list
  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignorer les erreurs de quota localStorage
    }
  }, [history]);

  // Persist A4 sheet language and font size settings
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignorer les erreurs de quota localStorage
    }
  }, [settings]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const updateHeaderField = (
    section: 'topLeft' | 'topRight',
    id: string,
    key: keyof HeaderField,
    value: string,
  ) => {
    setData((prev) => ({
      ...prev,
      [section]: prev[section].map((item) =>
        item.id === id ? { ...item, [key]: value } : item,
      ),
    }));
  };

  const addHeaderField = (section: 'topLeft' | 'topRight') => {
    const prefix = section === 'topLeft' ? 'tl' : 'tr';
    setData((prev) => ({
      ...prev,
      [section]: [...prev[section], { id: createId(prefix), label: '', value: '' }],
    }));
  };

  const removeLastHeaderField = (section: 'topLeft' | 'topRight') => {
    setData((prev) => {
      if (prev[section].length === 0) return prev;
      return {
        ...prev,
        [section]: prev[section].slice(0, -1),
      };
    });
  };

  const removeHeaderField = (section: 'topLeft' | 'topRight', id: string) => {
    setData((prev) => ({
      ...prev,
      [section]: prev[section].filter((item) => item.id !== id),
    }));
  };

  const updateCoordinate = (id: string, key: 'x' | 'y', value: string) => {
    setData((prev) => ({
      ...prev,
      coordinates: prev.coordinates.map((pt) =>
        pt.id === id ? { ...pt, [key]: value } : pt,
      ),
    }));
  };

  const addCoordinate = () => {
    setData((prev) => ({
      ...prev,
      coordinates: [...prev.coordinates, { id: createId('pt'), x: '', y: '' }],
    }));
  };

  const removeCoordinate = (id: string) => {
    setData((prev) => ({
      ...prev,
      coordinates: prev.coordinates.filter((pt) => pt.id !== id),
    }));
  };

  const applyPaste = () => {
    const parsed = parseBulkCoordinates(pasteText);
    if (parsed.length > 0) {
      setData((prev) => ({ ...prev, coordinates: parsed }));
      setPasteText('');
      setShowPaste(false);
    }
  };

  const setScaleMode = (scaleMode: ScaleMode) => {
    setData((prev) => ({ ...prev, scaleMode }));
  };

  const addLegendItem = (symbol: LegendSymbolType = 'forest') => {
    const def = LEGEND_SYMBOL_MAP[symbol];
    const nextItem: LegendItem = {
      id: createId('lg'),
      symbol,
      color: def.defaultColor,
      label: def.defaultLabel,
    };
    setData((prev) => ({
      ...prev,
      legendItems: [...prev.legendItems, nextItem],
    }));
  };

  const updateLegendItem = (id: string, patch: Partial<LegendItem>) => {
    setData((prev) => ({
      ...prev,
      legendItems: prev.legendItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const selectLegendSymbol = (id: string, nextSymbol: LegendSymbolType) => {
    const nextDef = LEGEND_SYMBOL_MAP[nextSymbol];
    setData((prev) => ({
      ...prev,
      legendItems: prev.legendItems.map((item) => {
        if (item.id !== id) return item;
        const prevDef = LEGEND_SYMBOL_MAP[item.symbol];
        const keepCustomLabel =
          item.label.trim() !== '' && item.label.trim() !== prevDef.defaultLabel;
        return {
          ...item,
          symbol: nextSymbol,
          color: nextDef.defaultColor,
          label: keepCustomLabel ? item.label : nextDef.defaultLabel,
        };
      }),
    }));
    setOpenSymbolPickerId(null);
  };

  const removeLegendItem = (id: string) => {
    setData((prev) => ({
      ...prev,
      legendItems: prev.legendItems.filter((item) => item.id !== id),
    }));
    if (openSymbolPickerId === id) {
      setOpenSymbolPickerId(null);
    }
  };

  const handleSaveToHistory = () => {
    const entry: HistoryEntry = {
      id: createId('hist'),
      title: data.mapTitle.trim() || 'Sans titre',
      savedAt: new Date().toISOString(),
      data: clonePlanData(data),
    };
    setHistory((prev) => [entry, ...prev]);
    setJustSaved(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setJustSaved(false);
    }, 1500);
  };

  const handleApplyHistoryEntry = (entry: HistoryEntry) => {
    const next = clonePlanData(entry.data);
    next.coordTitleLine1 = DEFAULT_COORD_TITLE;
    setData(next);
    setShowPaste(false);
    setPasteText('');
    setOpenSymbolPickerId(null);
    setMobileView('edit');
  };

  const handleDeleteHistoryEntry = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleResetSettingsDefaults = () => {
    setSettings({
      language: DEFAULT_SHEET_SETTINGS.language,
      fontSizes: { ...DEFAULT_A4_FONT_SIZES },
    });
  };

  const handleReset = () => {
    const fresh: PlanData = {
      ...DEFAULT_PLAN_DATA,
      topLeft: DEFAULT_PLAN_DATA.topLeft.map((f) => ({ ...f })),
      topRight: DEFAULT_PLAN_DATA.topRight.map((f) => ({ ...f })),
      coordinates: [],
      legendItems: [],
    };
    dataRef.current = fresh;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorer les erreurs localStorage
    }
    setData(fresh);
    setShowPaste(false);
    setPasteText('');
    setOpenSymbolPickerId(null);
  };

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportSheetPdf(data, settings);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!svgRef.current || exportingPng) return;
    setExportingPng(true);
    try {
      await exportSheetPng(svgRef.current, data);
    } finally {
      setExportingPng(false);
    }
  };

  const effectiveDenom = projected.effectiveScaleDenom;
  const cmInMeters = effectiveDenom ? effectiveDenom / 100 : null;

  return (
    <div className="h-dvh flex flex-col bg-white text-black overflow-hidden">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center shrink-0 z-50">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Barre supérieure */}
      <header className="shrink-0 border-b border-black bg-white pt-safe pl-safe pr-safe">
        <div className="h-12 lg:h-14 px-2 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Paramètres"
              title="Paramètres"
              className="inline-flex items-center justify-center border border-neutral-300 bg-white text-black w-8 h-8 sm:w-9 sm:h-9 lg:w-8 lg:h-8 hover:border-black hover:bg-neutral-100 active:bg-neutral-200 transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 select-none">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 64 64"
                className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 block"
                aria-hidden="true"
              >
                <rect x="0" y="0" width="64" height="64" rx="4" fill="#DC2626" />
                <polygon
                  points="13,12 25.5,12 32,27 38.5,12 51,12 37.5,36 37.5,52 26.5,52 26.5,36"
                  fill="#000000"
                />
              </svg>
              <h1 className="text-[15px] sm:text-lg leading-none font-extrabold tracking-[-0.03em] whitespace-nowrap shrink-0">
                <span className="text-black">Younes</span>{' '}
                <span className="text-[#DC2626]">Cad</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              aria-label="Historique"
              title="Historique"
              className="inline-flex items-center justify-center border border-neutral-300 bg-white text-black w-8 h-8 sm:w-9 sm:h-9 lg:w-8 lg:h-8 hover:border-black hover:bg-neutral-100 active:bg-neutral-200 transition-colors cursor-pointer shrink-0"
            >
              <History className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={handleSaveToHistory}
              aria-label="Enregistrer dans l’historique"
              title="Save"
              className={`inline-flex items-center justify-center gap-1.5 border px-2 sm:px-3 min-h-[32px] sm:min-h-[36px] lg:min-h-[32px] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                justSaved
                  ? 'border-black bg-neutral-100 text-black'
                  : 'border-neutral-300 bg-white text-black hover:border-black hover:bg-neutral-100 active:bg-neutral-200'
              }`}
            >
              {justSaved ? (
                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
              ) : (
                <Save className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              )}
              <span className="hidden min-[440px]:inline">
                {justSaved ? 'Saved' : 'Save'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={exportingPng}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 border border-black bg-white text-black px-2.5 sm:px-3.5 min-h-[36px] lg:min-h-[32px] text-xs sm:text-sm font-medium hover:bg-neutral-100 active:bg-neutral-200 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0 hidden min-[370px]:block" strokeWidth={2} />
              <span>{exportingPng ? 'PNG…' : 'PNG'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 border border-black bg-black text-white px-2.5 sm:px-3.5 min-h-[36px] lg:min-h-[32px] text-xs sm:text-sm font-medium hover:bg-neutral-800 active:bg-neutral-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0 hidden min-[370px]:block" strokeWidth={2} />
              <span>{exportingPdf ? 'PDF…' : 'PDF'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Espace principal */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Colonne gauche : Formulaire */}
        <aside
          className={`${
            mobileView === 'edit' ? 'flex' : 'hidden'
          } lg:flex flex-col w-full lg:w-[410px] xl:w-[450px] shrink-0 lg:border-r border-neutral-300 bg-white overflow-y-auto scroll-touch scroll-pb-20 pl-safe pr-safe lg:pl-0 lg:pr-0`}
        >
          <div className="p-4 sm:p-5 pb-8 space-y-6">
            {/* En-tête gauche */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-neutral-500">
                  En-tête gauche · {data.topLeft.length}
                </h2>
                <div className="inline-flex border border-neutral-300 shrink-0">
                  <button
                    type="button"
                    onClick={() => removeLastHeaderField('topLeft')}
                    disabled={data.topLeft.length === 0}
                    className="h-11 w-11 lg:h-7 lg:w-7 flex items-center justify-center bg-white text-black hover:bg-neutral-100 active:bg-neutral-200 disabled:opacity-35 transition-colors cursor-pointer"
                    aria-label="Retirer une ligne à gauche"
                  >
                    <Minus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => addHeaderField('topLeft')}
                    className="h-11 w-11 lg:h-7 lg:w-7 flex items-center justify-center bg-white text-black border-l border-neutral-300 hover:bg-neutral-100 active:bg-neutral-200 transition-colors cursor-pointer"
                    aria-label="Ajouter une ligne à gauche"
                  >
                    <Plus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {data.topLeft.map((field, index) => (
                  <div
                    key={field.id}
                    className="grid grid-cols-[minmax(96px,38%)_1fr_44px] lg:grid-cols-[120px_1fr_32px] gap-1.5 items-center"
                  >
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) =>
                        updateHeaderField('topLeft', field.id, 'label', e.target.value)
                      }
                      placeholder={LEFT_PLACEHOLDERS[index] || 'Libellé'}
                      className={`${inputBase} font-medium`}
                      aria-label={`Libellé gauche ${index + 1}`}
                    />
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) =>
                        updateHeaderField('topLeft', field.id, 'value', e.target.value)
                      }
                      placeholder="Valeur"
                      className={inputBase}
                      aria-label={`Valeur gauche ${index + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeHeaderField('topLeft', field.id)}
                      className="h-[44px] w-[44px] lg:h-[34px] lg:w-8 flex items-center justify-center border border-neutral-300 bg-white text-neutral-500 hover:border-black hover:text-black active:bg-neutral-100 transition-colors cursor-pointer shrink-0"
                      aria-label={`Supprimer ligne gauche ${index + 1}`}
                    >
                      <Trash2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}

                {data.topLeft.length === 0 && (
                  <div className="py-1 text-center text-xs text-neutral-500 border border-dashed border-neutral-300">
                    <button
                      type="button"
                      onClick={() => addHeaderField('topLeft')}
                      className="min-h-[44px] lg:min-h-[32px] px-4 underline text-black cursor-pointer"
                    >
                      Ajouter une ligne
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* En-tête droite */}
            <section className="space-y-2.5 pt-4 border-t border-neutral-200">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-neutral-500">
                  En-tête droite · {data.topRight.length}
                </h2>
                <div className="inline-flex border border-neutral-300 shrink-0">
                  <button
                    type="button"
                    onClick={() => removeLastHeaderField('topRight')}
                    disabled={data.topRight.length === 0}
                    className="h-11 w-11 lg:h-7 lg:w-7 flex items-center justify-center bg-white text-black hover:bg-neutral-100 active:bg-neutral-200 disabled:opacity-35 transition-colors cursor-pointer"
                    aria-label="Retirer une ligne à droite"
                  >
                    <Minus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => addHeaderField('topRight')}
                    className="h-11 w-11 lg:h-7 lg:w-7 flex items-center justify-center bg-white text-black border-l border-neutral-300 hover:bg-neutral-100 active:bg-neutral-200 transition-colors cursor-pointer"
                    aria-label="Ajouter une ligne à droite"
                  >
                    <Plus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {data.topRight.map((field, index) => (
                  <div
                    key={field.id}
                    className="grid grid-cols-[minmax(96px,38%)_1fr_44px] lg:grid-cols-[120px_1fr_32px] gap-1.5 items-start"
                  >
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) =>
                        updateHeaderField('topRight', field.id, 'label', e.target.value)
                      }
                      placeholder={RIGHT_PLACEHOLDERS[index] || 'Libellé'}
                      className={`${inputBase} font-medium`}
                      aria-label={`Libellé droite ${index + 1}`}
                    />
                    <textarea
                      rows={field.value.includes('\n') ? 2 : 1}
                      value={field.value}
                      onChange={(e) =>
                        updateHeaderField('topRight', field.id, 'value', e.target.value)
                      }
                      placeholder="Valeur"
                      className={`${inputBase} resize-y leading-snug`}
                      aria-label={`Valeur droite ${index + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeHeaderField('topRight', field.id)}
                      className="h-[44px] w-[44px] lg:h-[34px] lg:w-8 flex items-center justify-center border border-neutral-300 bg-white text-neutral-500 hover:border-black hover:text-black active:bg-neutral-100 transition-colors cursor-pointer shrink-0"
                      aria-label={`Supprimer ligne droite ${index + 1}`}
                    >
                      <Trash2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}

                {data.topRight.length === 0 && (
                  <div className="py-1 text-center text-xs text-neutral-500 border border-dashed border-neutral-300">
                    <button
                      type="button"
                      onClick={() => addHeaderField('topRight')}
                      className="min-h-[44px] lg:min-h-[32px] px-4 underline text-black cursor-pointer"
                    >
                      Ajouter une ligne
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Titre du plan */}
            <section className="space-y-2 pt-4 border-t border-neutral-200">
              <h2 className="text-xs font-semibold text-neutral-500">Titre du plan</h2>
              <input
                type="text"
                value={data.mapTitle}
                onChange={(e) => setData((prev) => ({ ...prev, mapTitle: e.target.value }))}
                placeholder="Ex. Plan parcellaire — Parcelle A"
                className={`${inputBase} font-medium`}
                aria-label="Titre du plan"
              />
            </section>

            {/* Échelle (libellé constant, mode automatique uniquement) */}
            <section className="space-y-2 pt-4 border-t border-neutral-200">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-black">{CONSTANT_SCALE_LABEL}</h2>
                <div className="inline-flex border border-neutral-300 shrink-0">
                  <button
                    type="button"
                    onClick={() => setScaleMode('scale')}
                    className={`min-h-[44px] lg:min-h-0 px-4 lg:px-3 py-1.5 text-sm lg:text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      data.scaleMode === 'scale'
                        ? 'bg-black text-white'
                        : 'bg-white text-black hover:bg-neutral-100'
                    }`}
                  >
                    1:N
                  </button>
                  <button
                    type="button"
                    onClick={() => setScaleMode('auto')}
                    className={`min-h-[44px] lg:min-h-0 px-4 lg:px-3 py-1.5 text-sm lg:text-xs font-medium cursor-pointer border-l border-neutral-300 transition-colors whitespace-nowrap ${
                      data.scaleMode === 'auto'
                        ? 'bg-black text-white'
                        : 'bg-white text-black hover:bg-neutral-100'
                    }`}
                  >
                    Ajuster
                  </button>
                </div>
              </div>
              {effectiveDenom !== null && cmInMeters !== null && (
                <div className="flex items-center justify-between text-xs font-mono-tabular text-neutral-500">
                  <span>
                    1 cm = {Number.isInteger(cmInMeters) ? cmInMeters : cmInMeters.toFixed(1)} m
                  </span>
                  <span>1/{effectiveDenom}</span>
                </div>
              )}
            </section>

            {/* Superficie & Couleur */}
            <section className="space-y-3 pt-4 border-t border-neutral-200">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-neutral-500">Superficie</h2>
                <span className="text-sm font-mono-tabular font-medium text-black">
                  {areaM2 !== null ? formatAreaM2(areaM2) : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-sm lg:text-xs font-medium text-black">
                  Colorer la parcelle
                </span>
                <ToggleSwitch
                  checked={data.fillEnabled}
                  onChange={(fillEnabled) => setData((prev) => ({ ...prev, fillEnabled }))}
                  ariaLabel="Colorer la parcelle"
                />
              </div>

              {data.fillEnabled && (
                <div className="space-y-3 p-3 lg:p-2.5 border border-neutral-300 bg-neutral-50">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 lg:gap-1.5 flex-wrap">
                      {FILL_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => setData((prev) => ({ ...prev, fillColor: swatch }))}
                          className={`w-9 h-9 lg:w-6 lg:h-6 border cursor-pointer transition-transform ${
                            data.fillColor.toLowerCase() === swatch.toLowerCase()
                              ? 'border-black scale-105 ring-1 ring-black'
                              : 'border-neutral-400 hover:border-black'
                          }`}
                          style={{ backgroundColor: swatch }}
                          aria-label={`Choisir la couleur ${swatch}`}
                        />
                      ))}
                    </div>
                    <input
                      type="color"
                      value={data.fillColor}
                      onChange={(e) => setData((prev) => ({ ...prev, fillColor: e.target.value }))}
                      className="w-11 h-9 lg:w-8 lg:h-6 p-0.5 lg:p-0 border border-neutral-400 bg-white cursor-pointer shrink-0"
                      aria-label="Couleur personnalisée de la parcelle"
                    />
                  </div>
                  <div className="flex items-center gap-3 lg:gap-2.5 text-sm lg:text-xs text-neutral-600">
                    <span className="shrink-0">Opacité</span>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={data.fillOpacity}
                      onChange={(e) =>
                        setData((prev) => ({ ...prev, fillOpacity: Number(e.target.value) }))
                      }
                      className="cad-range flex-1 accent-black cursor-pointer"
                      aria-label="Opacité de la couleur de la parcelle"
                    />
                    <span className="w-10 lg:w-8 text-right font-mono-tabular">
                      {Math.round(data.fillOpacity * 100)}%
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Légende (clés manuelles pour la carte) */}
            <section className="space-y-2.5 pt-4 border-t border-neutral-200">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-neutral-500">Légende</h2>
                <ToggleSwitch
                  checked={data.legendEnabled}
                  onChange={(legendEnabled) => {
                    setData((prev) => ({ ...prev, legendEnabled }));
                    if (!legendEnabled) setOpenSymbolPickerId(null);
                  }}
                  ariaLabel="Afficher la légende sur le plan"
                />
              </div>

              {data.legendEnabled && (
                <div className="space-y-2">
                  {data.legendItems.map((item) => {
                    const isPickerOpen = openSymbolPickerId === item.id;
                    return (
                      <div key={item.id} className="space-y-1.5">
                        <div className="grid grid-cols-[62px_40px_1fr_44px] lg:grid-cols-[54px_28px_1fr_32px] gap-1.5 items-center">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenSymbolPickerId((curr) => (curr === item.id ? null : item.id))
                            }
                            className={`h-[44px] lg:h-[34px] px-1.5 flex items-center justify-between border bg-white cursor-pointer transition-colors ${
                              isPickerOpen ? 'border-black' : 'border-neutral-300 hover:border-black'
                            }`}
                            aria-label="Choisir un symbole"
                          >
                            <LegendSymbolPreview symbol={item.symbol} color={item.color} />
                            <ChevronDown className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-neutral-500 shrink-0" />
                          </button>

                          <input
                            type="color"
                            value={item.color}
                            onChange={(e) => updateLegendItem(item.id, { color: e.target.value })}
                            className="w-full h-[44px] lg:w-7 lg:h-[34px] p-1 lg:p-0.5 border border-neutral-300 bg-white cursor-pointer"
                            aria-label="Couleur du symbole"
                          />

                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) => updateLegendItem(item.id, { label: e.target.value })}
                            placeholder="Titre"
                            className={inputBase}
                            aria-label="Libellé de la clé"
                          />

                          <button
                            type="button"
                            onClick={() => removeLegendItem(item.id)}
                            className="h-[44px] w-[44px] lg:h-[34px] lg:w-8 flex items-center justify-center border border-neutral-300 bg-white text-neutral-500 hover:border-black hover:text-black active:bg-neutral-100 transition-colors cursor-pointer shrink-0"
                            aria-label="Supprimer cette clé"
                          >
                            <Trash2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>

                        {isPickerOpen && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-2 border border-black bg-neutral-50 max-h-60 lg:max-h-52 overflow-y-auto scroll-touch">
                            {LEGEND_SYMBOLS.map((sym) => {
                              const active = sym.type === item.symbol;
                              return (
                                <button
                                  key={sym.type}
                                  type="button"
                                  onClick={() => selectLegendSymbol(item.id, sym.type)}
                                  className={`flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:px-2 lg:py-1.5 text-left text-sm lg:text-xs border transition-colors cursor-pointer ${
                                    active
                                      ? 'border-black bg-white font-semibold'
                                      : 'border-transparent hover:border-neutral-300 hover:bg-white'
                                  }`}
                                >
                                  <LegendSymbolPreview
                                    symbol={sym.type}
                                    color={sym.defaultColor}
                                    className="w-7 h-4 lg:w-6 lg:h-4"
                                  />
                                  <span className="truncate">{sym.defaultLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => addLegendItem('forest')}
                    className="w-full min-h-[44px] lg:min-h-0 py-2 border border-dashed border-neutral-400 text-sm lg:text-xs font-medium text-black hover:border-black hover:bg-neutral-50 active:bg-neutral-100 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
                    <span>Ajouter une clé</span>
                  </button>
                </div>
              )}
            </section>

            {/* Titre des coordonnées */}
            <section className="space-y-2.5 pt-4 border-t border-neutral-200">
              <h2 className="text-xs font-semibold text-neutral-500">Titre des coordonnées</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={activeSheetLabels.coordTitle}
                    readOnly
                    dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
                    aria-readonly="true"
                    className={`${inputBase} bg-neutral-100 text-neutral-600 cursor-not-allowed pr-8 focus:border-neutral-300`}
                    aria-label="Titre des coordonnées ligne 1 (verrouillé)"
                  />
                  <Lock
                    className="w-3.5 h-3.5 text-neutral-400 pointer-events-none absolute right-2.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </div>
                <input
                  type="text"
                  value={data.coordTitleLine2}
                  onChange={(e) =>
                    setData((prev) => ({ ...prev, coordTitleLine2: e.target.value }))
                  }
                  placeholder="LAMBERT"
                  className={inputBase}
                  aria-label="Titre des coordonnées ligne 2"
                />
              </div>
            </section>

            {/* Coordonnées (m) */}
            <section className="space-y-2.5 pt-4 border-t border-neutral-200">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-neutral-500">
                  Coordonnées (m) · {data.coordinates.length}
                </h2>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPaste((v) => !v)}
                    className="border border-neutral-300 bg-white text-black min-h-[40px] lg:min-h-0 px-3 lg:px-2.5 py-1 text-sm lg:text-xs font-medium hover:border-black active:bg-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Coller
                  </button>
                  <button
                    type="button"
                    onClick={addCoordinate}
                    className="inline-flex items-center gap-1 border border-black bg-black text-white min-h-[40px] lg:min-h-0 px-3 lg:px-2.5 py-1 text-sm lg:text-xs font-medium hover:bg-neutral-800 active:bg-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Ajouter</span>
                  </button>
                </div>
              </div>

              {showPaste && (
                <div className="space-y-2 p-3 lg:p-2.5 border border-black bg-neutral-50">
                  <textarea
                    rows={5}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={`X=434004 Y=507694\n434333 507539`}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className={`${inputBase} font-mono-tabular text-base lg:text-xs resize-y`}
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPaste(false);
                        setPasteText('');
                      }}
                      className="border border-neutral-300 bg-white text-black min-h-[44px] lg:min-h-0 px-4 lg:px-3 py-1 text-sm lg:text-xs font-medium hover:border-black cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={applyPaste}
                      className="border border-black bg-black text-white min-h-[44px] lg:min-h-0 px-4 lg:px-3 py-1 text-sm lg:text-xs font-medium hover:bg-neutral-800 cursor-pointer"
                    >
                      Appliquer
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="grid grid-cols-[24px_1fr_1fr_44px] lg:grid-cols-[26px_1fr_1fr_32px] gap-1.5 text-xs font-semibold text-neutral-500 px-0.5">
                  <span className="text-center">N°</span>
                  <span>X (m)</span>
                  <span>Y (m)</span>
                  <span />
                </div>

                {data.coordinates.map((pt, index) => (
                  <div
                    key={pt.id}
                    className="grid grid-cols-[24px_1fr_1fr_44px] lg:grid-cols-[26px_1fr_1fr_32px] gap-1.5 items-center"
                  >
                    <span className="text-xs font-mono-tabular text-neutral-400 text-center">
                      {index + 1}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      value={pt.x}
                      onChange={(e) => updateCoordinate(pt.id, 'x', e.target.value)}
                      placeholder="X"
                      className={`${inputBase} px-2 font-mono-tabular`}
                      aria-label={`Point ${index + 1} X`}
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      value={pt.y}
                      onChange={(e) => updateCoordinate(pt.id, 'y', e.target.value)}
                      placeholder="Y"
                      className={`${inputBase} px-2 font-mono-tabular`}
                      aria-label={`Point ${index + 1} Y`}
                    />
                    <button
                      type="button"
                      onClick={() => removeCoordinate(pt.id)}
                      className="h-[44px] w-[44px] lg:h-[34px] lg:w-8 flex items-center justify-center border border-neutral-300 bg-white text-neutral-500 hover:border-black hover:text-black active:bg-neutral-100 transition-colors cursor-pointer shrink-0"
                      aria-label={`Supprimer point ${index + 1}`}
                    >
                      <Trash2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}

                {data.coordinates.length === 0 && (
                  <div className="py-2 text-center text-xs text-neutral-500 border border-dashed border-neutral-300">
                    <button
                      type="button"
                      onClick={addCoordinate}
                      className="min-h-[44px] lg:min-h-[36px] px-4 underline text-black cursor-pointer"
                    >
                      Ajouter un point
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={addCoordinate}
                className="w-full min-h-[44px] lg:min-h-0 py-2 border border-dashed border-neutral-400 text-sm lg:text-xs font-medium text-black hover:border-black hover:bg-neutral-50 active:bg-neutral-100 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
                <span>Ajouter X / Y</span>
              </button>
            </section>

            {/* Preview carte réelle & Réinitialisation */}
            <div className="pt-4 border-t border-neutral-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowMapPreview(true)}
                className="inline-flex items-center gap-1.5 border border-black bg-white text-black min-h-[40px] lg:min-h-[30px] px-3 text-sm lg:text-xs font-medium hover:bg-black hover:text-white active:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 lg:w-3 lg:h-3 shrink-0" strokeWidth={2} />
                <span>Preview</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-0 px-2 text-sm lg:text-xs font-medium text-neutral-500 hover:text-black active:text-black transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 lg:w-3 lg:h-3 shrink-0" strokeWidth={2} />
                <span>Réinitialiser</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Colonne droite : Aperçu A4 avec zoom et déplacement tactile */}
        <main
          className={`${
            mobileView === 'preview' ? 'flex' : 'hidden'
          } lg:flex flex-1 min-w-0 min-h-0 bg-neutral-100 relative overflow-hidden`}
        >
          <div
            ref={previewContainerRef}
            className={`w-full h-full flex overflow-auto scroll-touch p-3 sm:p-6 pb-16 lg:pb-14 ${
              zoom > 1 ? 'touch-pan-x touch-pan-y' : 'touch-pan-y'
            }`}
          >
            <div
              className="m-auto flex-none bg-white border border-neutral-300 shadow-[0_2px_18px_rgba(0,0,0,0.08)] flex items-center justify-center"
              style={
                fitSize
                  ? {
                      width: `${Math.round(fitSize.w * zoom)}px`,
                      height: `${Math.round(fitSize.h * zoom)}px`,
                    }
                  : {
                      width: 'min(100%, 420px)',
                      aspectRatio: '210 / 297',
                    }
              }
            >
              <A4SheetSvg data={data} settings={settings} svgRef={svgRef} />
            </div>
          </div>

          {/* Barre de zoom flottante */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center border border-black bg-white/95 backdrop-blur-sm shadow-sm z-10">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Réduire le zoom"
              className="h-10 w-10 lg:h-8 lg:w-8 flex items-center justify-center text-black hover:bg-neutral-100 active:bg-neutral-200 disabled:opacity-35 transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={handleZoomReset}
              aria-label="Ajuster l’aperçu A4"
              className="h-10 lg:h-8 min-w-[64px] px-2 border-x border-neutral-300 text-xs font-mono-tabular font-medium text-black hover:bg-neutral-100 active:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              {zoom === 1 ? 'Ajuster' : `${Math.round(zoom * 100)}%`}
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Agrandir le zoom"
              className="h-10 w-10 lg:h-8 lg:w-8 flex items-center justify-center text-black hover:bg-neutral-100 active:bg-neutral-200 disabled:opacity-35 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={2} />
            </button>
          </div>
        </main>
      </div>

      {/* Navigation mobile en bas (zone pouce) */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden shrink-0 border-t border-black bg-white pb-safe pl-safe pr-safe z-20"
      >
        <div className="grid grid-cols-2 h-12">
          <button
            type="button"
            onClick={() => setMobileView('edit')}
            className={`flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mobileView === 'edit' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>Formulaire</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('preview')}
            className={`flex items-center justify-center gap-2 text-sm font-medium border-l border-black transition-colors cursor-pointer whitespace-nowrap ${
              mobileView === 'preview' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>Aperçu A4</span>
          </button>
        </div>
      </nav>

      <MapPreviewModal
        open={showMapPreview}
        onClose={() => setShowMapPreview(false)}
        data={data}
      />

      <HistoryModal
        open={showHistory}
        onClose={() => setShowHistory(false)}
        entries={history}
        onApply={handleApplyHistoryEntry}
        onDelete={handleDeleteHistoryEntry}
      />

      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onChange={setSettings}
        onResetDefaults={handleResetSettingsDefaults}
      />
    </div>
  );
}
