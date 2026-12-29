import {
  A4FontSizes,
  A4SheetSettings,
  CoordinatePoint,
  DEFAULT_A4_FONT_SIZES,
  DEFAULT_SHEET_SETTINGS,
  LegendItem,
  PlanData,
  SHEET_LABELS,
  SheetLanguage,
} from './types';

// A4 portrait dimensions in millimeters
export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const PAGE_CX = A4_WIDTH_MM / 2; // 105 mm exact center

// Symmetric outer double border (10 mm equal margin on all 4 sides)
export const FRAME = {
  x: 10,
  y: 10,
  width: 190,
  height: 277,
  strokeWidth: 0.9,
  innerInset: 1.5,
  innerStrokeWidth: 0.22,
};

export const INNER = {
  left: FRAME.x + FRAME.innerInset, // 11.5
  right: FRAME.x + FRAME.width - FRAME.innerInset, // 198.5
  top: FRAME.y + FRAME.innerInset, // 11.5
  bottom: FRAME.y + FRAME.height - FRAME.innerInset, // 285.5
  width: FRAME.width - FRAME.innerInset * 2, // 187
};

// Horizontal structural dividers separating Header | Map | Coordinates
export const DIVIDERS = {
  headerY: 50,
  footerY: 201,
  strokeWidth: 0.28,
};

// Header metadata blocks — exact same baseline, aligned colons, symmetric margins
export const HEADER_LEFT = {
  labelX: 19,
  colonX: 46.5,
  valueX: 49,
  startY: 21.5,
  lineHeight: 5.4,
  fontSizePt: 9.8,
};

export const HEADER_RIGHT = {
  labelX: 121,
  colonX: 139.5,
  valueX: 142,
  startY: 21.5,
  lineHeight: 5.4,
  fontSizePt: 9.8,
};

// Standard cartographic denominators used in "1:N" mode (no manual typing required)
export const STANDARD_SCALE_DENOMS = [
  100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 200000, 250000,
  500000, 1000000, 2000000,
];

// Central map drawing zone — polygon centered at PAGE_CX (105 mm), clear of left gutter (<=55 mm) & right compass (>=161 mm)
export const MAP_ZONE = {
  minY: DIVIDERS.headerY, // 50
  maxY: DIVIDERS.footerY, // 201
  cx: PAGE_CX, // 105 mm exact horizontal center of A4 page
  cy: (DIVIDERS.headerY + DIVIDERS.footerY) / 2, // 125.5 mm
  halfMaxW: 47, // x: 58 .. 152 mm (94 mm wide, centered at 105)
  halfMaxH: 60, // default y half-height when header is standard height
  strokeWidth: 0.34,
};

// Left gutter geometry — symmetric counterpart to the right compass rose (centered at 34.5 mm)
export const LEFT_GUTTER = {
  x: 14.5,
  width: 41, // x: 14.5 .. 55.5 mm (clean gap before polygon zone at 58 mm)
  cx: 35,
  topPad: 5,
  bottomPad: 5,
};

// Compass rose — symmetrically positioned in the right margin gutter of the map zone
export const COMPASS = {
  cx: 175.5,
  cy: 129.5,
  northTip: { x: 175.5, y: 98.5 },
  eastTip: { x: 189.5, y: 129.5 },
  southTip: { x: 175.5, y: 144.5 },
  westTip: { x: 161.5, y: 129.5 },
  innerNW: { x: 171.7, y: 125.7 },
  innerNE: { x: 179.3, y: 125.7 },
  innerSE: { x: 179.3, y: 133.3 },
  innerSW: { x: 171.7, y: 133.3 },
  nLabel: { x: 171.5, y: 97.2 },
  mLabel: { x: 179.5, y: 97.2 },
  nmFontSizePt: 8.6,
  scaleY: 151.5,
  scaleFontSizePt: 8.6,
  redColor: '#dc2626',
  strokeWidth: 0.28,
};

export interface CompassFacet {
  points: { x: number; y: number }[];
  fill: string;
}

export function getCompassFacets(): CompassFacet[] {
  const c = { x: COMPASS.cx, y: COMPASS.cy };
  return [
    // North spike: left white, right red
    { points: [COMPASS.northTip, c, COMPASS.innerNW], fill: '#ffffff' },
    { points: [COMPASS.northTip, COMPASS.innerNE, c], fill: COMPASS.redColor },
    // East spike: top white, bottom red
    { points: [COMPASS.eastTip, c, COMPASS.innerNE], fill: '#ffffff' },
    { points: [COMPASS.eastTip, COMPASS.innerSE, c], fill: COMPASS.redColor },
    // South spike: left red, right white
    { points: [COMPASS.southTip, c, COMPASS.innerSW], fill: COMPASS.redColor },
    { points: [COMPASS.southTip, COMPASS.innerSE, c], fill: '#ffffff' },
    // West spike: top red, bottom white
    { points: [COMPASS.westTip, c, COMPASS.innerNW], fill: COMPASS.redColor },
    { points: [COMPASS.westTip, COMPASS.innerSW, c], fill: '#ffffff' },
  ];
}

export interface Point2D {
  x: number;
  y: number;
}

export function parseNumericCoord(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function getValidPoints(coordinates: CoordinatePoint[]): Point2D[] {
  const pts: Point2D[] = [];
  for (const row of coordinates) {
    const x = parseNumericCoord(row.x);
    const y = parseNumericCoord(row.y);
    if (x !== null && y !== null) {
      pts.push({ x, y });
    }
  }
  return pts;
}

/**
 * Computes exact polygon planar area in square meters (m²) using the Shoelace formula
 * on Lambert coordinates (which are natively in meters).
 */
export function computePolygonAreaM2(coordinates: CoordinatePoint[]): number | null {
  const pts = getValidPoints(coordinates);
  if (pts.length < 3) return null;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  const area = Math.abs(sum) / 2;
  return Number.isFinite(area) && area > 0 ? area : null;
}

/**
 * Formats an area in m² with clean French thin-space thousand separators (e.g. "184 520 m²").
 */
export function formatAreaM2(area: number): string {
  const formatted =
    area >= 100
      ? Math.round(area)
          .toString()
          .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
      : area.toFixed(2).replace('.', ',');
  return `${formatted} m²`;
}

/** Compute line height matching default 5.4 mm at 9.8 pt while preventing overlap at larger sizes. */
export function getHeaderLineHeight(fontSizePt: number): number {
  if (Math.abs(fontSizePt - HEADER_LEFT.fontSizePt) < 0.01) {
    return HEADER_LEFT.lineHeight;
  }
  return Math.max(3.8, ptToMm(fontSizePt) * 1.56);
}

/** Compute dynamic header divider Y so extra rows/wrapped lines never collide with the rule. */
export function getHeaderBottomY(plan: PlanData, fontSizes: A4FontSizes = DEFAULT_A4_FONT_SIZES): number {
  const leftLH = getHeaderLineHeight(fontSizes.headerLeft);
  const rightLH = getHeaderLineHeight(fontSizes.headerRight);
  const leftLines = plan.topLeft.length;
  const rightLines = plan.topRight.reduce(
    (sum, field) => sum + Math.max(1, splitLines(field.value).length),
    0,
  );
  const leftNeeded =
    HEADER_LEFT.startY + (Math.max(leftLines, 4) - 1) * leftLH + Math.max(5.5, ptToMm(fontSizes.headerLeft) * 1.4);
  const rightNeeded =
    HEADER_RIGHT.startY + (Math.max(rightLines, 4) - 1) * rightLH + Math.max(5.5, ptToMm(fontSizes.headerRight) * 1.4);
  return Math.max(DIVIDERS.headerY, leftNeeded, rightNeeded);
}

export interface MapBandMetrics {
  headerDividerY: number;
  mapMinY: number;
  mapMaxY: number;
  mapCy: number;
  halfMaxW: number;
  halfMaxH: number;
}

export function getMapBandMetrics(
  plan: PlanData,
  fontSizes: A4FontSizes = DEFAULT_A4_FONT_SIZES,
): MapBandMetrics {
  const headerDividerY = getHeaderBottomY(plan, fontSizes);
  const mapMinY = headerDividerY;
  const mapMaxY = DIVIDERS.footerY;
  const hasTitle = Boolean(plan.mapTitle && plan.mapTitle.trim() !== '');
  const titleLinesEstimate = hasTitle ? estimateTitleLineCount(plan.mapTitle.trim()) : 0;
  const titleReserve = hasTitle
    ? Math.max(
        titleLinesEstimate >= 2 ? 15 : 10,
        ptToMm(fontSizes.mapTitle) * (titleLinesEstimate >= 2 ? 2.6 : 1.7) + 3,
      )
    : 0;
  const drawableMinY = mapMinY + titleReserve;
  const drawableH = Math.max(40, mapMaxY - drawableMinY);
  const mapCy = (drawableMinY + mapMaxY) / 2;
  const halfMaxH = Math.max(22, Math.min(MAP_ZONE.halfMaxH, drawableH / 2 - 8));
  return {
    headerDividerY,
    mapMinY,
    mapMaxY,
    mapCy,
    halfMaxW: MAP_ZONE.halfMaxW,
    halfMaxH,
  };
}

const TITLE_MAX_WIDTH_MM = 96; // strictly centered within x: 57 .. 153 mm (clear of legend & compass)

function wrapTitleIntoLines(text: string, maxCharsPerLine: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxCharsPerLine) return [clean];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  // If wrapping created 2 unbalanced lines, rebalance cleanly by midpoint
  if (lines.length === 2 && words.length >= 2) {
    const target = clean.length / 2;
    let bestIdx = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const len = words.slice(0, i).join(' ').length;
      const diff = Math.abs(len - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return [words.slice(0, bestIdx).join(' '), words.slice(bestIdx).join(' ')];
  }

  return lines.slice(0, 3);
}

function estimateTitleLineCount(cleanTitle: string): number {
  const charsAtMinSingleLine = Math.floor(TITLE_MAX_WIDTH_MM / (ptToMm(8.8) * 0.56));
  return cleanTitle.length > charsAtMinSingleLine ? 2 : 1;
}

export interface MapTitleLayout {
  lines: string[];
  cx: number;
  firstLineY: number;
  lineHeightMm: number;
  fontSizePt: number;
}

/**
 * Computes optimal bold title placement directly above the drawing, automatically
 * adapting font size, wrapping, and vertical gap to the drawing size and remaining space.
 */
export function getMapTitleLayout(
  plan: PlanData,
  projected: ProjectedPolygon,
  fontSizes: A4FontSizes = DEFAULT_A4_FONT_SIZES,
): MapTitleLayout | null {
  const raw = (plan.mapTitle || '').trim();
  if (!raw) return null;

  const metrics = getMapBandMetrics(plan, fontSizes);
  const clean = raw.replace(/\s+/g, ' ');
  const basePt = fontSizes.mapTitle;

  // Start with the configured heading size and scale down only if wider than safe map zone
  let fontSizePt = basePt;
  const widthFactor = 0.56; // approx bold Helvetica average character width / em
  const maxCharsAt = (pt: number) => Math.max(8, Math.floor(TITLE_MAX_WIDTH_MM / (ptToMm(pt) * widthFactor)));

  let lines: string[];
  if (clean.length <= maxCharsAt(fontSizePt)) {
    lines = [clean];
  } else if (clean.length <= maxCharsAt(Math.min(basePt, 9.2))) {
    const fitted = TITLE_MAX_WIDTH_MM / (clean.length * widthFactor * 0.352778);
    fontSizePt = Math.max(Math.min(basePt, 9.2), Math.min(basePt, fitted));
    lines = [clean];
  } else {
    fontSizePt = Math.min(basePt, 9.4);
    lines = wrapTitleIntoLines(clean, maxCharsAt(fontSizePt));
    const longest = Math.max(...lines.map((l) => l.length));
    if (longest > maxCharsAt(fontSizePt)) {
      fontSizePt = Math.max(
        6.8,
        TITLE_MAX_WIDTH_MM / (longest * widthFactor * 0.352778),
      );
    }
  }

  let lineHeightMm = ptToMm(fontSizePt) * 1.28;
  const textHeightMm = ptToMm(fontSizePt) * 0.72 + (lines.length - 1) * lineHeightMm;

  let firstLineY: number;
  if (projected.points.length > 0) {
    const polyTopY = Math.min(...projected.points.map((p) => p.y));
    const spaceAbove = polyTopY - metrics.headerDividerY;

    // Shrink gently if the available gap above a very tall drawing is tight
    const minPaddingTotal = 4.2;
    if (spaceAbove > 0 && textHeightMm + minPaddingTotal > spaceAbove) {
      const ratio = Math.max(0.62, (spaceAbove - minPaddingTotal) / Math.max(1, textHeightMm));
      fontSizePt = Math.max(6.8, fontSizePt * ratio);
      lineHeightMm = ptToMm(fontSizePt) * 1.24;
    }

    const finalTextH = ptToMm(fontSizePt) * 0.72 + (lines.length - 1) * lineHeightMm;
    const capH = ptToMm(fontSizePt) * 0.72;

    // Place the title directly above the polygon with a balanced breathing gap
    const topSafeY = metrics.headerDividerY + 3.2 + capH;
    let preferredGapAbovePoly = Math.min(9.5, Math.max(4.5, spaceAbove * 0.25));
    // Clamp so it stays neatly between the header rule and the drawing top edge
    if (spaceAbove < finalTextH + preferredGapAbovePoly + 3.2) {
      // Center vertically inside the available gap when space is tight
      const centeredTop = metrics.headerDividerY + Math.max(1.5, (spaceAbove - finalTextH) / 2);
      firstLineY = centeredTop + capH;
    } else {
      const baselineLast = polyTopY - preferredGapAbovePoly;
      firstLineY = Math.max(topSafeY, baselineLast - (lines.length - 1) * lineHeightMm);
    }
  } else {
    // When no coordinates are entered yet, place gracefully near top-center of map band
    const capH = ptToMm(fontSizePt) * 0.72;
    firstLineY = metrics.headerDividerY + 9 + capH;
  }

  return {
    lines,
    cx: MAP_ZONE.cx,
    firstLineY,
    lineHeightMm,
    fontSizePt,
  };
}

export interface LegendBoxLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  headerHeight: number;
  rowHeight: number;
  iconW: number;
  iconH: number;
  iconX: number;
  textX: number;
  titleFontSizePt: number;
  itemFontSizePt: number;
  items: LegendItem[];
}

export interface AreaBoxLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  labelY: number;
  dividerY: number;
  valueY: number;
  labelFontSizePt: number;
  valueFontSizePt: number;
  areaText: string;
}

export interface LeftGutterLayout {
  legend: LegendBoxLayout | null;
  area: AreaBoxLayout | null;
}

/**
 * Computes non-overlapping layout for the optional top-left Legend table
 * and the auto-computed middle-left Superficie (m²) readout.
 */
export function getLeftGutterLayout(
  plan: PlanData,
  areaM2: number | null,
  fontSizes: A4FontSizes = DEFAULT_A4_FONT_SIZES,
): LeftGutterLayout {
  const metrics = getMapBandMetrics(plan, fontSizes);
  const activeLegendItems = plan.legendEnabled ? plan.legendItems : [];

  const labelFontSizePt = fontSizes.areaLabel;
  const valueFontSizePt = fontSizes.areaValue;
  const isDefaultAreaSize =
    Math.abs(labelFontSizePt - DEFAULT_A4_FONT_SIZES.areaLabel) < 0.01 &&
    Math.abs(valueFontSizePt - DEFAULT_A4_FONT_SIZES.areaValue) < 0.01;

  const areaBoxW = 36;
  const areaLabelBlockH = isDefaultAreaSize ? 5.7 : Math.max(4.8, ptToMm(labelFontSizePt) * 1.55 + 1.8);
  const areaValueBlockH = isDefaultAreaSize ? 6.8 : Math.max(5.2, ptToMm(valueFontSizePt) * 1.65 + 2.0);
  const areaBoxH = isDefaultAreaSize ? 12.5 : areaLabelBlockH + areaValueBlockH;
  const areaBoxX = LEFT_GUTTER.cx - areaBoxW / 2;
  const areaText = areaM2 !== null ? formatAreaM2(areaM2) : null;

  let legend: LegendBoxLayout | null = null;
  let legendBottom = metrics.mapMinY;

  if (activeLegendItems.length > 0) {
    const isDefaultLegendTitle =
      Math.abs(fontSizes.legendTitle - DEFAULT_A4_FONT_SIZES.legendTitle) < 0.01;
    const headerH = isDefaultLegendTitle ? 5.4 : Math.max(4.6, ptToMm(fontSizes.legendTitle) * 1.7 + 1.0);
    const itemRatio = fontSizes.legendItem / DEFAULT_A4_FONT_SIZES.legendItem;
    const desiredRowH = Math.max(4.4, 6.2 * Math.max(0.85, Math.min(1.6, itemRatio)));
    const reservedForArea = areaText ? areaBoxH + 8 : 0;
    const maxLegendH = Math.max(
      headerH + 4,
      metrics.mapMaxY - LEFT_GUTTER.bottomPad - (metrics.mapMinY + LEFT_GUTTER.topPad) - reservedForArea,
    );
    const maxBodyH = Math.max(4, maxLegendH - headerH);
    const rowH = Math.min(desiredRowH, Math.max(3.8, maxBodyH / activeLegendItems.length));
    const totalH = headerH + activeLegendItems.length * rowH;
    const iconH = Math.min(3.9, rowH * 0.68);
    const iconW = iconH * 1.62;
    const iconX = LEFT_GUTTER.x + 2.0;
    const textX = iconX + iconW + 2.0;
    const baseItemPt = rowH < 4.8 ? 5.2 : DEFAULT_A4_FONT_SIZES.legendItem;
    const itemFontSizePt = Math.max(3.6, baseItemPt * itemRatio);

    legend = {
      x: LEFT_GUTTER.x,
      y: metrics.mapMinY + LEFT_GUTTER.topPad,
      width: LEFT_GUTTER.width,
      height: totalH,
      headerHeight: headerH,
      rowHeight: rowH,
      iconW,
      iconH,
      iconX,
      textX,
      titleFontSizePt: fontSizes.legendTitle,
      itemFontSizePt,
      items: activeLegendItems,
    };
    legendBottom = legend.y + legend.height;
  }

  let area: AreaBoxLayout | null = null;
  if (areaText) {
    // Center vertically in the middle-left when clear of the legend; otherwise tuck neatly below it
    let areaY = metrics.mapCy - areaBoxH / 2;
    if (legend && areaY < legendBottom + 6) {
      const remainingSpace = metrics.mapMaxY - LEFT_GUTTER.bottomPad - legendBottom;
      areaY = legendBottom + Math.max(3, (remainingSpace - areaBoxH) / 2);
    }
    const dividerY = areaY + areaLabelBlockH;
    const labelY = isDefaultAreaSize
      ? areaY + 4.4
      : areaY + areaLabelBlockH / 2 + ptToMm(labelFontSizePt) * 0.34;
    const valueY = isDefaultAreaSize
      ? areaY + 9.2
      : dividerY + areaValueBlockH / 2 + ptToMm(valueFontSizePt) * 0.34;
    area = {
      x: areaBoxX,
      y: areaY,
      width: areaBoxW,
      height: areaBoxH,
      cx: LEFT_GUTTER.cx,
      labelY,
      dividerY,
      valueY,
      labelFontSizePt,
      valueFontSizePt,
      areaText,
    };
  }

  return { legend, area };
}

export interface ProjectedPolygon {
  points: Point2D[];
  usedTrueScale: boolean;
  effectiveScaleDenom: number | null;
}

/**
 * Picks the largest/best standard cartographic scale (1:N) where the polygon fits
 * cleanly inside the safe centered map box.
 */
function pickStandardScaleDenom(
  worldW: number,
  worldH: number,
  maxDrawW: number,
  maxDrawH: number,
): number {
  for (const denom of STANDARD_SCALE_DENOMS) {
    const mmPerMeter = 1000 / denom;
    if (worldW * mmPerMeter <= maxDrawW && worldH * mmPerMeter <= maxDrawH) {
      return denom;
    }
  }
  return STANDARD_SCALE_DENOMS[STANDARD_SCALE_DENOMS.length - 1];
}

/**
 * Projects Lambert (X East, Y North) points dead-center onto the A4 map zone.
 * Preserves exact 1:1 aspect ratio.
 * - `scale` mode ("1:N"): automatically chooses the cleanest standard cartographic 1:N ratio that fits.
 * - `auto` mode ("Ajuster"): tightly fits 90% of the safe centered zone.
 */
export function projectPolygonToA4(
  plan: PlanData,
  fontSizes: A4FontSizes = DEFAULT_A4_FONT_SIZES,
): ProjectedPolygon {
  const rawPts = getValidPoints(plan.coordinates);
  if (rawPts.length === 0) {
    return { points: [], usedTrueScale: false, effectiveScaleDenom: null };
  }

  const metrics = getMapBandMetrics(plan, fontSizes);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of rawPts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const worldW = maxX - minX;
  const worldH = maxY - minY;
  const maxDrawW = metrics.halfMaxW * 2;
  const maxDrawH = metrics.halfMaxH * 2;

  const worldCx = (minX + maxX) / 2;
  const worldCy = (minY + maxY) / 2;

  if (worldW === 0 && worldH === 0) {
    return {
      points: rawPts.map(() => ({ x: MAP_ZONE.cx, y: metrics.mapCy })),
      usedTrueScale: false,
      effectiveScaleDenom: null,
    };
  }

  let mmPerMeter: number;
  let usedTrueScale = false;
  let effectiveScaleDenom: number | null = null;

  if (plan.scaleMode === 'scale') {
    const stdDenom = pickStandardScaleDenom(worldW, worldH, maxDrawW, maxDrawH);
    mmPerMeter = 1000 / stdDenom;
    effectiveScaleDenom = stdDenom;
    usedTrueScale = true;
  } else {
    mmPerMeter = Math.min(
      worldW > 0 ? (maxDrawW * 0.9) / worldW : Infinity,
      worldH > 0 ? (maxDrawH * 0.9) / worldH : Infinity,
    );
    effectiveScaleDenom =
      mmPerMeter > 0 && Number.isFinite(mmPerMeter) ? Math.round(1000 / mmPerMeter) : null;
  }

  const projected = rawPts.map((p) => ({
    x: MAP_ZONE.cx + (p.x - worldCx) * mmPerMeter,
    // Flip Y axis: Lambert Y increases North (up), SVG/PDF Y increases down
    y: metrics.mapCy - (p.y - worldCy) * mmPerMeter,
  }));

  return {
    points: projected,
    usedTrueScale,
    effectiveScaleDenom,
  };
}

export interface ScaleBarSpec {
  totalWidthMm: number;
  totalMeters: number;
  halfMeters: number;
  y: number;
  heightMm: number;
}

/**
 * Computes a clean round metric scale bar (e.g. 0 — 200 — 400 m) sized between 11 and 28 mm
 * strictly matching the real effective scale in meters.
 */
export function computeScaleBar(effectiveScaleDenom: number | null): ScaleBarSpec | null {
  if (!effectiveScaleDenom || effectiveScaleDenom <= 0) return null;
  const targetMm = 20;
  const targetMeters = (targetMm * effectiveScaleDenom) / 1000;
  if (!Number.isFinite(targetMeters) || targetMeters <= 0) return null;

  const candidates = [
    10, 20, 40, 50, 100, 200, 400, 500, 1000, 2000, 4000, 5000, 10000, 20000, 50000,
  ];
  let best = candidates[candidates.length - 1];
  let bestDiff = Infinity;
  for (const c of candidates) {
    const mm = (c * 1000) / effectiveScaleDenom;
    if (mm >= 11 && mm <= 28) {
      const diff = Math.abs(mm - targetMm);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
  }

  const totalWidthMm = (best * 1000) / effectiveScaleDenom;
  if (totalWidthMm < 8 || totalWidthMm > 32) return null;

  return {
    totalWidthMm,
    totalMeters: best,
    halfMeters: best / 2,
    y: COMPASS.scaleY + 2.8,
    heightMm: 1.5,
  };
}

/**
 * Formats the scale line printed on the A4 sheet using the active sheet language (FR or AR).
 * Wraps the numeric ratio in Unicode LTR isolate when Arabic so "1/25000" never flips.
 */
export function getDisplayScaleText(
  _plan: PlanData,
  projected: ProjectedPolygon,
  language: SheetLanguage = DEFAULT_SHEET_SETTINGS.language,
): string {
  const label = SHEET_LABELS[language].scale;
  if (projected.effectiveScaleDenom !== null) {
    if (language === 'ar') {
      return `${label} : \u20661/${projected.effectiveScaleDenom}\u2069`;
    }
    return `${label} : 1/${projected.effectiveScaleDenom}`;
  }
  return label;
}

// Bottom coordinate table block — dead-center on PAGE_CX (105 mm)
export const COORD_BLOCK = {
  centerX: PAGE_CX,
  titleY: 211,
  subtitleY: 216,
  titleFontSizePt: 10.5,
  subtitleFontSizePt: 8.5,
  ruleY: 219,
  ruleHalfW: 22,
  tableTopY: 223,
  maxBottomY: 279,
  headerHeight: 5.5,
};

export interface CoordRowEntry {
  index: number;
  x: string;
  y: string;
}

export interface CoordTableColumn {
  x: number; // left edge of this sub-table
  width: number;
  colNumCenterX: number;
  colXCenterX: number;
  colYCenterX: number;
  rows: CoordRowEntry[];
}

export interface CoordTableLayout {
  tables: CoordTableColumn[];
  fontSizePt: number;
  headerFontSizePt: number;
  rowHeight: number;
  topY: number;
  headerHeight: number;
}

export interface CoordHeadingMetrics {
  titleY: number;
  subtitleY: number;
  ruleY: number;
  tableTopY: number;
  titleFontSizePt: number;
  subtitleFontSizePt: number;
}

export function getCoordHeadingMetrics(
  hasSubtitle: boolean,
  fontSizes: A4FontSizes = DEFAULT_A4_FONT_SIZES,
): CoordHeadingMetrics {
  const titlePt = fontSizes.coordTitle;
  const subPt = fontSizes.coordSubtitle;
  const isDefaultTitle = Math.abs(titlePt - COORD_BLOCK.titleFontSizePt) < 0.01;
  const isDefaultSub = Math.abs(subPt - COORD_BLOCK.subtitleFontSizePt) < 0.01;

  if (isDefaultTitle && isDefaultSub) {
    return {
      titleY: COORD_BLOCK.titleY,
      subtitleY: COORD_BLOCK.subtitleY,
      ruleY: COORD_BLOCK.ruleY,
      tableTopY: COORD_BLOCK.tableTopY,
      titleFontSizePt: titlePt,
      subtitleFontSizePt: subPt,
    };
  }

  const extraTitleMm = Math.max(0, ptToMm(titlePt - COORD_BLOCK.titleFontSizePt));
  const extraSubMm = hasSubtitle ? Math.max(0, ptToMm(subPt - COORD_BLOCK.subtitleFontSizePt)) : 0;
  const titleY = COORD_BLOCK.titleY + extraTitleMm * 0.75;
  const subtitleY = hasSubtitle
    ? titleY + Math.max(4.6, ptToMm(subPt) * 1.15 + 1.4)
    : titleY + 5;
  const ruleY = hasSubtitle
    ? subtitleY + Math.max(3.0, ptToMm(subPt) * 0.45 + 1.6)
    : titleY + Math.max(3.6, ptToMm(titlePt) * 0.45 + 1.8);
  const tableTopY = Math.max(COORD_BLOCK.tableTopY, ruleY + 3.4 + extraSubMm * 0.25);

  return {
    titleY,
    subtitleY,
    ruleY,
    tableTopY,
    titleFontSizePt: titlePt,
    subtitleFontSizePt: subPt,
  };
}

/**
 * Splits coordinates into 1, 2, or 3 symmetrical sub-tables centered around PAGE_CX (105 mm).
 */
export function layoutCoordinateTables(
  coordinates: CoordinatePoint[],
  fontSizes: A4FontSizes = DEFAULT_A4_FONT_SIZES,
  tableTopY: number = COORD_BLOCK.tableTopY,
): CoordTableLayout {
  const entries: CoordRowEntry[] = [];
  coordinates.forEach((pt, i) => {
    const x = pt.x.trim();
    const y = pt.y.trim();
    if (x !== '' || y !== '') {
      entries.push({ index: i + 1, x, y });
    }
  });

  const bodyRatio = fontSizes.coordTableBody / DEFAULT_A4_FONT_SIZES.coordTableBody;
  const headerRatio = fontSizes.coordTableHeader / DEFAULT_A4_FONT_SIZES.coordTableHeader;
  const headerHeight =
    Math.abs(headerRatio - 1) < 0.01
      ? COORD_BLOCK.headerHeight
      : Math.max(4.4, COORD_BLOCK.headerHeight * Math.max(0.82, Math.min(1.5, headerRatio)));

  const count = entries.length;
  if (count === 0) {
    return {
      tables: [],
      fontSizePt: fontSizes.coordTableBody,
      headerFontSizePt: fontSizes.coordTableHeader,
      rowHeight: Math.max(3.8, 4.9 * Math.max(0.85, Math.min(1.45, bodyRatio))),
      topY: tableTopY,
      headerHeight,
    };
  }
  const maxBodyH = Math.max(20, COORD_BLOCK.maxBottomY - (tableTopY + headerHeight));

  let numCols = 1;
  let tableW = 92;
  let gap = 0;
  let fontSizePt = 8.4;
  let headerFontSizePt = 8.0;
  let rowHeight = 4.9;

  if (count > 10 && count <= 22) {
    numCols = 2;
    tableW = 78;
    gap = 10;
    fontSizePt = 8.0;
    headerFontSizePt = 7.6;
    rowHeight = 4.6;
  } else if (count > 22) {
    numCols = 3;
    tableW = 54;
    gap = 5.5;
    fontSizePt = 7.0;
    headerFontSizePt = 6.8;
    rowHeight = 4.0;
  }

  const scaledHeaderPt = Math.max(4.2, headerFontSizePt * headerRatio);
  const scaledBodyPt = Math.max(4.2, fontSizePt * bodyRatio);
  rowHeight = Math.max(3.4, rowHeight * Math.max(0.82, Math.min(1.5, bodyRatio)));

  const rowsPerCol = numCols === 1 ? count : Math.ceil(count / numCols);
  if (rowsPerCol > 0 && rowsPerCol * rowHeight > maxBodyH) {
    rowHeight = Math.max(2.9, maxBodyH / rowsPerCol);
    if (rowHeight < 3.6 && Math.abs(bodyRatio - 1) < 0.01) {
      fontSizePt = Math.min(fontSizePt, 6.4);
    }
  }
  const finalBodyPt =
    Math.abs(bodyRatio - 1) < 0.01 ? fontSizePt : scaledBodyPt;

  const totalW = numCols * tableW + (numCols - 1) * gap;
  const startX = PAGE_CX - totalW / 2;

  const tables: CoordTableColumn[] = [];
  for (let c = 0; c < numCols; c++) {
    const slice = numCols === 1 ? entries : entries.slice(c * rowsPerCol, (c + 1) * rowsPerCol);
    if (slice.length === 0 && c > 0) continue;
    const x = startX + c * (tableW + gap);
    const numW = tableW * 0.16;
    const valW = (tableW - numW) / 2;
    tables.push({
      x,
      width: tableW,
      colNumCenterX: x + numW / 2,
      colXCenterX: x + numW + valW / 2,
      colYCenterX: x + numW + valW + valW / 2,
      rows: slice,
    });
  }

  return {
    tables,
    fontSizePt: finalBodyPt,
    headerFontSizePt: Math.abs(headerRatio - 1) < 0.01 ? headerFontSizePt : scaledHeaderPt,
    rowHeight,
    topY: tableTopY,
    headerHeight,
  };
}

/** Check if a string contains any Arabic script characters (for RTL/BiDi shaping & PDF export). */
export function hasArabicText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

/** Helper to access default sheet settings safely when callers pass optional settings. */
export function resolveSheetSettings(settings?: A4SheetSettings): A4SheetSettings {
  return settings ?? DEFAULT_SHEET_SETTINGS;
}

/**
 * Strip trailing colon/spaces from an editable label so aligned colons stay sharp.
 */
export function cleanLabel(raw: string): string {
  return raw.replace(/\s*:\s*$/, '').trim();
}

/** Convert typographic points (pt) to A4 millimeters (mm) for SVG viewBox in mm units. */
export function ptToMm(pt: number): number {
  return pt * 0.352778;
}

/** Helper to split multi-line field value into display lines. */
export function splitLines(value: string): string[] {
  const lines = value.split(/\r?\n/);
  return lines.length > 0 ? lines : [''];
}

/** Simple hex -> RGB helper for jsPDF drawing. */
export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}
