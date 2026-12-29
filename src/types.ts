export interface CoordinatePoint {
  id: string;
  x: string;
  y: string;
}

export interface HeaderField {
  id: string;
  label: string;
  value: string;
}

export type ScaleMode = 'auto' | 'scale';

export type LegendSymbolType =
  | 'forest'
  | 'reforestation'
  | 'agriculture'
  | 'pasture'
  | 'clearing'
  | 'firebreak'
  | 'building'
  | 'ruin'
  | 'road'
  | 'track'
  | 'river'
  | 'well'
  | 'boundary'
  | 'beacon'
  | 'post'
  | 'swatch';

export interface LegendItem {
  id: string;
  symbol: LegendSymbolType;
  color: string;
  label: string;
}

export interface LegendSymbolDef {
  type: LegendSymbolType;
  defaultLabel: string;
  defaultColor: string;
}

export const LEGEND_SYMBOLS: LegendSymbolDef[] = [
  { type: 'forest', defaultLabel: 'Forêt', defaultColor: '#2d6a4f' },
  { type: 'reforestation', defaultLabel: 'Reboisement', defaultColor: '#52b788' },
  { type: 'agriculture', defaultLabel: 'Terrain de culture', defaultColor: '#d4a373' },
  { type: 'pasture', defaultLabel: 'Parcours', defaultColor: '#a3b18a' },
  { type: 'clearing', defaultLabel: 'Clairière', defaultColor: '#525252' },
  { type: 'firebreak', defaultLabel: 'Pare-feu', defaultColor: '#b91c1c' },
  { type: 'building', defaultLabel: 'Bâtiment', defaultColor: '#111111' },
  { type: 'ruin', defaultLabel: 'Ruine', defaultColor: '#404040' },
  { type: 'road', defaultLabel: 'Route', defaultColor: '#111111' },
  { type: 'track', defaultLabel: 'Piste forestière', defaultColor: '#7c2d12' },
  { type: 'river', defaultLabel: 'Oued', defaultColor: '#1d4ed8' },
  { type: 'well', defaultLabel: 'Point d’eau / Puits', defaultColor: '#1d4ed8' },
  { type: 'boundary', defaultLabel: 'Limite / Périmètre', defaultColor: '#111111' },
  { type: 'beacon', defaultLabel: 'Borne forestière', defaultColor: '#111111' },
  { type: 'post', defaultLabel: 'Poste forestier', defaultColor: '#b91c1c' },
  { type: 'swatch', defaultLabel: 'Zone', defaultColor: '#84cc16' },
];

export const LEGEND_SYMBOL_MAP: Record<LegendSymbolType, LegendSymbolDef> = LEGEND_SYMBOLS.reduce(
  (acc, item) => {
    acc[item.type] = item;
    return acc;
  },
  {} as Record<LegendSymbolType, LegendSymbolDef>,
);

export type SheetLanguage = 'fr' | 'ar';

export interface SheetLabels {
  coordTitle: string;
  scale: string;
  area: string;
  legend: string;
}

export const SHEET_LABELS: Record<SheetLanguage, SheetLabels> = {
  fr: {
    coordTitle: 'Liste des Coordonnées',
    scale: 'Échelle',
    area: 'Superficie',
    legend: 'Légende',
  },
  ar: {
    coordTitle: 'لائحة الإحداثيات',
    scale: 'السلم',
    area: 'المساحة',
    legend: 'المفتاح',
  },
};

export const CONSTANT_SCALE_LABEL = SHEET_LABELS.fr.scale;
export const DEFAULT_COORD_TITLE = SHEET_LABELS.fr.coordTitle;

export interface A4FontSizes {
  headerLeft: number;
  headerRight: number;
  mapTitle: number;
  legendTitle: number;
  legendItem: number;
  areaLabel: number;
  areaValue: number;
  compass: number;
  scaleLabel: number;
  scaleBar: number;
  coordTitle: number;
  coordSubtitle: number;
  coordTableHeader: number;
  coordTableBody: number;
}

export const DEFAULT_A4_FONT_SIZES: A4FontSizes = {
  headerLeft: 9.8,
  headerRight: 9.8,
  mapTitle: 11.5,
  legendTitle: 7.4,
  legendItem: 5.8,
  areaLabel: 6.8,
  areaValue: 7.5,
  compass: 8.6,
  scaleLabel: 8.6,
  scaleBar: 6.0,
  coordTitle: 10.5,
  coordSubtitle: 8.5,
  coordTableHeader: 8.0,
  coordTableBody: 8.4,
};

export interface A4SheetSettings {
  language: SheetLanguage;
  fontSizes: A4FontSizes;
}

export const DEFAULT_SHEET_SETTINGS: A4SheetSettings = {
  language: 'fr',
  fontSizes: { ...DEFAULT_A4_FONT_SIZES },
};

export interface PlanData {
  topLeft: HeaderField[];
  topRight: HeaderField[];
  mapTitle: string;
  scaleLabel: string;
  scaleMode: ScaleMode;
  coordTitleLine1: string;
  coordTitleLine2: string;
  coordinates: CoordinatePoint[];
  fillEnabled: boolean;
  fillColor: string;
  fillOpacity: number;
  legendEnabled: boolean;
  legendItems: LegendItem[];
}

export interface HistoryEntry {
  id: string;
  title: string;
  savedAt: string;
  data: PlanData;
}

export function createEmptyHeaderFields(prefix: string, count: number): HeaderField[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i + 1}`,
    label: '',
    value: '',
  }));
}

export const DEFAULT_PLAN_DATA: PlanData = {
  topLeft: createEmptyHeaderFields('tl', 4),
  topRight: createEmptyHeaderFields('tr', 4),
  mapTitle: '',
  scaleLabel: CONSTANT_SCALE_LABEL,
  scaleMode: 'scale',
  coordTitleLine1: DEFAULT_COORD_TITLE,
  coordTitleLine2: '',
  coordinates: [],
  fillEnabled: false,
  fillColor: '#4ade80',
  fillOpacity: 0.35,
  legendEnabled: false,
  legendItems: [],
};

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
