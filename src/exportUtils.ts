import { jsPDF, GState } from 'jspdf';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  COMPASS,
  COORD_BLOCK,
  DIVIDERS,
  FRAME,
  HEADER_LEFT,
  HEADER_RIGHT,
  INNER,
  MAP_ZONE,
  cleanLabel,
  computePolygonAreaM2,
  computeScaleBar,
  getCompassFacets,
  getCoordHeadingMetrics,
  getDisplayScaleText,
  getHeaderBottomY,
  getHeaderLineHeight,
  getLeftGutterLayout,
  getMapTitleLayout,
  hasArabicText,
  hexToRgb,
  layoutCoordinateTables,
  projectPolygonToA4,
  ptToMm,
  resolveSheetSettings,
  splitLines,
} from './layout';
import { A4SheetSettings, LegendSymbolType, PlanData, SHEET_LABELS } from './types';

const PDF_TEXT_PX_PER_MM = 24; // ~610 DPI for razor-sharp Arabic text inside vector PDFs
const PDF_ARABIC_FONT = "'Noto Sans Arabic', Arial, Helvetica, sans-serif";

interface PdfTextOptions {
  align?: 'left' | 'center' | 'right';
  baseline?: 'alphabetic' | 'middle';
  weight?: 'normal' | 'bold';
  fontSizePt: number;
}

/** Checks if any text rendered onto the A4 PDF contains Arabic script. */
function sheetHasArabic(data: PlanData, settings: A4SheetSettings): boolean {
  if (settings.language === 'ar') return true;
  if (hasArabicText(data.mapTitle)) return true;
  if (hasArabicText(data.coordTitleLine2)) return true;
  if (data.topLeft.some((f) => hasArabicText(f.label) || hasArabicText(f.value))) return true;
  if (data.topRight.some((f) => hasArabicText(f.label) || hasArabicText(f.value))) return true;
  if (data.legendEnabled && data.legendItems.some((item) => hasArabicText(item.label))) return true;
  return false;
}

/**
 * Draws text into jsPDF using native vector Helvetica for Latin-only text,
 * or a high-DPI shaped Canvas image using Noto Sans Arabic + RTL/BiDi for Arabic text.
 */
function drawPdfText(
  doc: jsPDF,
  text: string,
  xMm: number,
  yMm: number,
  opts: PdfTextOptions,
): void {
  const clean = text;
  if (!clean) return;
  const align = opts.align ?? 'left';
  const baseline = opts.baseline ?? 'alphabetic';
  const weight = opts.weight ?? 'normal';

  if (!hasArabicText(clean)) {
    doc.setFont('helvetica', weight);
    doc.setFontSize(opts.fontSizePt);
    doc.setTextColor(0, 0, 0);
    doc.text(clean, xMm, yMm, {
      align,
      baseline: baseline === 'middle' ? 'middle' : 'alphabetic',
    });
    return;
  }

  const fontSizePx = Math.max(8, ptToMm(opts.fontSizePt) * PDF_TEXT_PX_PER_MM);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    doc.setFont('helvetica', weight);
    doc.setFontSize(opts.fontSizePt);
    doc.text(clean, xMm, yMm, { align });
    return;
  }

  const fontSpec = `${weight} ${fontSizePx}px ${PDF_ARABIC_FONT}`;
  ctx.font = fontSpec;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = baseline === 'middle' ? 'middle' : 'alphabetic';

  const metrics = ctx.measureText(clean);
  const inkW = Math.max(
    metrics.width,
    (metrics.actualBoundingBoxLeft ?? 0) + (metrics.actualBoundingBoxRight ?? 0),
    1,
  );
  const padX = Math.ceil(fontSizePx * 0.25);
  const padY = Math.ceil(fontSizePx * 0.3);
  const ascent = Math.max(fontSizePx * 0.92, metrics.actualBoundingBoxAscent ?? fontSizePx * 0.85);
  const descent = Math.max(fontSizePx * 0.45, metrics.actualBoundingBoxDescent ?? fontSizePx * 0.35);

  const canvasW = Math.ceil(inkW + padX * 2);
  const canvasH = Math.ceil(ascent + descent + padY * 2);
  canvas.width = canvasW;
  canvas.height = canvasH;

  ctx.font = fontSpec;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';

  let drawYMm: number;
  if (baseline === 'middle') {
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, canvasW / 2, canvasH / 2);
    drawYMm = yMm - canvasH / 2 / PDF_TEXT_PX_PER_MM;
  } else {
    const baselineY = padY + ascent;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(clean, canvasW / 2, baselineY);
    drawYMm = yMm - baselineY / PDF_TEXT_PX_PER_MM;
  }

  let drawXMm: number;
  if (align === 'center') {
    drawXMm = xMm - canvasW / 2 / PDF_TEXT_PX_PER_MM;
  } else if (align === 'right') {
    drawXMm = xMm - (canvasW / 2 + inkW / 2) / PDF_TEXT_PX_PER_MM;
  } else {
    drawXMm = xMm - (canvasW / 2 - inkW / 2) / PDF_TEXT_PX_PER_MM;
  }

  const wMm = canvasW / PDF_TEXT_PX_PER_MM;
  const hMm = canvasH / PDF_TEXT_PX_PER_MM;
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', drawXMm, drawYMm, wMm, hMm, undefined, 'FAST');
}

function makeSafeFilename(data: PlanData, ext: string): string {
  const cleanedTitle = (data.mapTitle || '')
    .trim()
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\.+$/, '')
    .trim();
  const base = cleanedTitle || 'YounesCAD';
  return `${base}.${ext}`;
}

/** Mixes a hex color with white to mimic translucent fill cleanly when GState is not used. */
function tintWithWhite(hex: string, alpha: number): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [
    Math.round(255 * (1 - alpha) + r * alpha),
    Math.round(255 * (1 - alpha) + g * alpha),
    Math.round(255 * (1 - alpha) + b * alpha),
  ];
}

function drawLegendSymbolPdf(
  doc: jsPDF,
  symbol: LegendSymbolType,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  sw = 0.2,
): void {
  const [r, g, b] = hexToRgb(color);
  const cx = x + w / 2;
  const cy = y + h / 2;

  doc.setLineDashPattern([], 0);
  doc.setLineJoin('miter');

  switch (symbol) {
    case 'forest': {
      const [tr, tg, tb] = tintWithWhite(color, 0.22);
      doc.setFillColor(tr, tg, tb);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(sw * 0.9);
      doc.rect(x, y, w, h, 'FD');

      const base = y + h * 0.72;
      const top = y + h * 0.17;
      const half = w * 0.13;
      doc.setFillColor(r, g, b);
      doc.setDrawColor(r, g, b);
      for (const fx of [0.31, 0.69]) {
        const tx = x + w * fx;
        doc.setLineWidth(sw * 0.4);
        doc.triangle(tx, top, tx - half, base, tx + half, base, 'FD');
        doc.setLineWidth(sw * 1.1);
        doc.line(tx, base, tx, y + h * 0.87);
      }
      break;
    }

    case 'reforestation': {
      const [tr, tg, tb] = tintWithWhite(color, 0.18);
      doc.setFillColor(tr, tg, tb);
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 0.9);
      doc.rect(x, y, w, h, 'FD');
      for (const fx of [0.22, 0.5, 0.78]) {
        const tx = x + w * fx;
        doc.line(tx, y + h * 0.3, tx, y + h * 0.78);
        doc.line(tx - w * 0.08, y + h * 0.52, tx, y + h * 0.28);
        doc.line(tx, y + h * 0.28, tx + w * 0.08, y + h * 0.52);
      }
      break;
    }

    case 'agriculture': {
      const [tr, tg, tb] = tintWithWhite(color, 0.22);
      doc.setFillColor(tr, tg, tb);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(sw * 0.9);
      doc.rect(x, y, w, h, 'FD');
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 0.85);
      const inset = sw * 0.5;
      doc.line(x + w * 0.14, y + h - inset, x + w * 0.42, y + inset);
      doc.line(x + w * 0.36, y + h - inset, x + w * 0.64, y + inset);
      doc.line(x + w * 0.58, y + h - inset, x + w * 0.86, y + inset);
      break;
    }

    case 'pasture': {
      const [tr, tg, tb] = tintWithWhite(color, 0.2);
      doc.setFillColor(tr, tg, tb);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(sw * 0.9);
      doc.rect(x, y, w, h, 'FD');
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 0.85);
      for (const [fx, fy] of [
        [0.24, 0.45],
        [0.52, 0.68],
        [0.78, 0.4],
      ]) {
        const tx = x + w * fx;
        const ty = y + h * fy;
        doc.line(tx, ty + h * 0.14, tx - w * 0.06, ty - h * 0.12);
        doc.line(tx, ty + h * 0.14, tx, ty - h * 0.15);
        doc.line(tx, ty + h * 0.14, tx + w * 0.06, ty - h * 0.12);
      }
      break;
    }

    case 'clearing': {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 0.95);
      doc.setLineDashPattern([sw * 4, sw * 2.5], 0);
      doc.rect(x, y, w, h, 'FD');
      doc.setLineDashPattern([], 0);
      break;
    }

    case 'firebreak': {
      const top = y + h * 0.25;
      const bot = y + h * 0.75;
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 0.95);
      doc.line(x, top, x + w, top);
      doc.line(x, bot, x + w, bot);
      doc.setLineWidth(sw * 0.75);
      doc.line(x + w * 0.12, bot, x + w * 0.3, top);
      doc.line(x + w * 0.38, bot, x + w * 0.56, top);
      doc.line(x + w * 0.64, bot, x + w * 0.82, top);
      break;
    }

    case 'building': {
      const bw = w * 0.7;
      const bh = h * 0.72;
      doc.setFillColor(r, g, b);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(sw * 0.9);
      doc.rect(cx - bw / 2, cy - bh / 2, bw, bh, 'FD');
      break;
    }

    case 'ruin': {
      const bw = w * 0.7;
      const bh = h * 0.72;
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 1.05);
      doc.setLineDashPattern([sw * 3.8, sw * 2.2], 0);
      doc.rect(cx - bw / 2, cy - bh / 2, bw, bh, 'S');
      doc.setLineDashPattern([], 0);
      break;
    }

    case 'road': {
      const top = y + h * 0.32;
      const bot = y + h * 0.68;
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 1.1);
      doc.line(x, top, x + w, top);
      doc.line(x, bot, x + w, bot);
      break;
    }

    case 'track': {
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 1.35);
      doc.setLineDashPattern([sw * 5.2, sw * 3.2], 0);
      doc.line(x, cy, x + w, cy);
      doc.setLineDashPattern([], 0);
      break;
    }

    case 'river': {
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 1.45);
      const amp = h * 0.25;
      const segs = 12;
      let px = x;
      let py = cy;
      for (let i = 1; i <= segs; i++) {
        const nx = x + (w * i) / segs;
        const ny = cy - Math.sin((i / segs) * Math.PI * 2) * amp;
        doc.line(px, py, nx, ny);
        px = nx;
        py = ny;
      }
      break;
    }

    case 'well': {
      const rad = h * 0.34;
      const [tr, tg, tb] = tintWithWhite(color, 0.2);
      doc.setFillColor(tr, tg, tb);
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 1.15);
      doc.circle(cx, cy, rad, 'FD');
      doc.setFillColor(r, g, b);
      doc.circle(cx, cy, rad * 0.3, 'F');
      break;
    }

    case 'boundary': {
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 1.3);
      doc.setLineDashPattern([sw * 6, sw * 2.5, sw * 1.4, sw * 2.5], 0);
      doc.line(x, cy, x + w, cy);
      doc.setLineDashPattern([], 0);
      break;
    }

    case 'beacon': {
      const s = h * 0.68;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(sw * 1.15);
      doc.rect(cx - s / 2, cy - s / 2, s, s, 'FD');
      doc.setFillColor(r, g, b);
      doc.circle(cx, cy, s * 0.2, 'F');
      break;
    }

    case 'post': {
      const top = y + h * 0.32;
      const bot = y + h * 0.86;
      const half = h * 0.32;
      doc.setDrawColor(r, g, b);
      doc.setFillColor(r, g, b);
      doc.setLineWidth(sw * 1.0);
      doc.line(cx, top, cx, y + h * 0.08);
      doc.triangle(cx, y + h * 0.08, cx + h * 0.28, y + h * 0.2, cx, y + h * 0.3, 'F');
      doc.setFillColor(255, 255, 255);
      doc.setLineWidth(sw * 1.05);
      doc.triangle(cx, top, cx - half, bot, cx + half, bot, 'FD');
      doc.setFillColor(r, g, b);
      doc.circle(cx, (top + bot * 2) / 3, sw * 0.85, 'F');
      break;
    }

    case 'swatch':
    default: {
      doc.setFillColor(r, g, b);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(sw * 0.9);
      doc.rect(x, y, w, h, 'FD');
      break;
    }
  }
}

/**
 * Export the current A4 SVG sheet as a crisp 300 DPI PNG (2480 x 3508 px).
 */
export async function exportSheetPng(svgEl: SVGSVGElement, data: PlanData): Promise<void> {
  const widthPx = 2480;
  const heightPx = 3508;

  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(widthPx));
  clone.setAttribute('height', String(heightPx));
  clone.setAttribute('viewBox', `0 0 ${A4_WIDTH_MM} ${A4_HEIGHT_MM}`);

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to render PNG'));
      img.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png'),
    );
    if (!pngBlob) throw new Error('PNG encoding failed');

    const dlUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    link.href = dlUrl;
    link.download = makeSafeFilename(data, 'png');
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Export the current plan as a true-scale symmetrical vector A4 PDF (210 x 297 mm).
 * Automatically shapes Arabic text at ~610 DPI using the loaded Noto Sans Arabic font
 * while keeping lines, borders, symbols, polygon, and Latin text as crisp vectors.
 */
export async function exportSheetPdf(
  data: PlanData,
  settings?: A4SheetSettings,
): Promise<void> {
  const resolved = resolveSheetSettings(settings);
  const { fontSizes, language } = resolved;
  const labels = SHEET_LABELS[language];

  if (sheetHasArabic(data, resolved) && typeof document !== 'undefined' && document.fonts) {
    try {
      await Promise.all([
        document.fonts.load('400 16px "Noto Sans Arabic"'),
        document.fonts.load('700 16px "Noto Sans Arabic"'),
        document.fonts.ready,
      ]);
    } catch {
      // Proceed with fallback system Arabic font if loading fails offline
    }
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // White background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, A4_WIDTH_MM, A4_HEIGHT_MM, 'F');

  // Outer bold frame + inner hairline frame
  doc.setDrawColor(0, 0, 0);
  doc.setLineJoin('miter');
  doc.setLineWidth(FRAME.strokeWidth);
  doc.rect(FRAME.x, FRAME.y, FRAME.width, FRAME.height, 'S');
  doc.setLineWidth(FRAME.innerStrokeWidth);
  doc.rect(INNER.left, INNER.top, INNER.width, INNER.bottom - INNER.top, 'S');

  // Header divider line
  const headerDividerY = getHeaderBottomY(data, fontSizes);
  doc.setLineWidth(DIVIDERS.strokeWidth);
  doc.line(INNER.left, headerDividerY, INNER.right, headerDividerY);

  // Top-left aligned metadata block
  const leftLineHeight = getHeaderLineHeight(fontSizes.headerLeft);
  doc.setTextColor(0, 0, 0);
  data.topLeft.forEach((field, idx) => {
    const label = cleanLabel(field.label);
    const value = field.value.trim();
    if (!label && !value) return;
    const y = HEADER_LEFT.startY + idx * leftLineHeight;
    if (label) {
      drawPdfText(doc, label, HEADER_LEFT.labelX, y, {
        weight: 'bold',
        fontSizePt: fontSizes.headerLeft,
      });
    }
    drawPdfText(doc, ':', HEADER_LEFT.colonX, y, {
      align: 'center',
      weight: 'bold',
      fontSizePt: fontSizes.headerLeft,
    });
    if (value) {
      drawPdfText(doc, value, HEADER_LEFT.valueX, y, {
        weight: 'normal',
        fontSizePt: fontSizes.headerLeft,
      });
    }
  });

  // Top-right aligned metadata block
  const rightLineHeight = getHeaderLineHeight(fontSizes.headerRight);
  let cursorY = HEADER_RIGHT.startY;
  for (const field of data.topRight) {
    const lines = splitLines(field.value);
    const label = cleanLabel(field.label);
    const hasValue = lines.some((l) => l.trim() !== '');
    if (label || hasValue) {
      if (label) {
        drawPdfText(doc, label, HEADER_RIGHT.labelX, cursorY, {
          weight: 'bold',
          fontSizePt: fontSizes.headerRight,
        });
      }
      drawPdfText(doc, ':', HEADER_RIGHT.colonX, cursorY, {
        align: 'center',
        weight: 'bold',
        fontSizePt: fontSizes.headerRight,
      });
      lines.forEach((line, lineIdx) => {
        const text = line.trim();
        if (text) {
          drawPdfText(doc, text, HEADER_RIGHT.valueX, cursorY + lineIdx * rightLineHeight, {
            weight: 'normal',
            fontSizePt: fontSizes.headerRight,
          });
        }
      });
    }
    cursorY += Math.max(1, lines.length) * rightLineHeight;
  }

  // Optional top-left Légende table and middle-left Superficie readout
  const areaM2 = computePolygonAreaM2(data.coordinates);
  const leftGutter = getLeftGutterLayout(data, areaM2, fontSizes);

  if (leftGutter.legend) {
    const l = leftGutter.legend;
    doc.setFillColor(245, 245, 245);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.22);
    doc.rect(l.x, l.y, l.width, l.headerHeight, 'FD');

    doc.setLineWidth(0.26);
    doc.rect(l.x, l.y, l.width, l.height, 'S');

    drawPdfText(doc, labels.legend, l.x + l.width / 2, l.y + l.headerHeight / 2, {
      align: 'center',
      baseline: 'middle',
      weight: 'bold',
      fontSizePt: l.titleFontSizePt,
    });

    l.items.forEach((item, idx) => {
      const rowY = l.y + l.headerHeight + idx * l.rowHeight;
      const rowMidY = rowY + l.rowHeight / 2;
      if (idx > 0) {
        doc.setDrawColor(229, 229, 229);
        doc.setLineWidth(0.14);
        doc.line(l.x, rowY, l.x + l.width, rowY);
      }
      drawLegendSymbolPdf(
        doc,
        item.symbol,
        item.color,
        l.iconX,
        rowMidY - l.iconH / 2,
        l.iconW,
        l.iconH,
        0.2,
      );
      if (item.label.trim()) {
        drawPdfText(doc, item.label.trim(), l.textX, rowMidY, {
          baseline: 'middle',
          weight: 'normal',
          fontSizePt: l.itemFontSizePt,
        });
      }
    });
  }

  if (leftGutter.area) {
    const a = leftGutter.area;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.24);
    doc.rect(a.x, a.y, a.width, a.height, 'FD');

    drawPdfText(doc, labels.area, a.cx, a.labelY, {
      align: 'center',
      weight: 'bold',
      fontSizePt: a.labelFontSizePt,
    });

    doc.setDrawColor(163, 163, 163);
    doc.setLineWidth(0.16);
    doc.line(a.x + 5, a.dividerY, a.x + a.width - 5, a.dividerY);

    drawPdfText(doc, a.areaText, a.cx, a.valueY, {
      align: 'center',
      weight: 'normal',
      fontSizePt: a.valueFontSizePt,
    });
  }

  // Central parcel polygon
  const projected = projectPolygonToA4(data, fontSizes);
  const mapTitleLayout = getMapTitleLayout(data, projected, fontSizes);

  if (mapTitleLayout) {
    mapTitleLayout.lines.forEach((line, idx) => {
      drawPdfText(
        doc,
        line,
        mapTitleLayout.cx,
        mapTitleLayout.firstLineY + idx * mapTitleLayout.lineHeightMm,
        {
          align: 'center',
          weight: 'bold',
          fontSizePt: mapTitleLayout.fontSizePt,
        },
      );
    });
  }

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(MAP_ZONE.strokeWidth);
  doc.setLineJoin('miter');

  if (projected.points.length >= 2) {
    const relSegments: number[][] = [];
    for (let i = 1; i < projected.points.length; i++) {
      relSegments.push([
        projected.points[i].x - projected.points[i - 1].x,
        projected.points[i].y - projected.points[i - 1].y,
      ]);
    }

    if (projected.points.length >= 3 && data.fillEnabled) {
      const [fr, fg, fb] = hexToRgb(data.fillColor);
      if (data.fillOpacity < 0.99) {
        doc.saveGraphicsState();
        doc.setGState(new GState({ opacity: data.fillOpacity }));
        doc.setFillColor(fr, fg, fb);
        doc.lines(relSegments, projected.points[0].x, projected.points[0].y, [1, 1], 'F', true);
        doc.restoreGraphicsState();
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(MAP_ZONE.strokeWidth);
        doc.lines(relSegments, projected.points[0].x, projected.points[0].y, [1, 1], 'S', true);
      } else {
        doc.setFillColor(fr, fg, fb);
        doc.lines(relSegments, projected.points[0].x, projected.points[0].y, [1, 1], 'FD', true);
      }
    } else {
      doc.lines(
        relSegments,
        projected.points[0].x,
        projected.points[0].y,
        [1, 1],
        'S',
        projected.points.length >= 3,
      );
    }
  } else if (projected.points.length === 1) {
    doc.setFillColor(0, 0, 0);
    doc.circle(projected.points[0].x, projected.points[0].y, 0.8, 'F');
  }

  // Compass rose in right gutter
  drawPdfText(doc, 'N', COMPASS.nLabel.x, COMPASS.nLabel.y, {
    align: 'center',
    weight: 'bold',
    fontSizePt: fontSizes.compass,
  });
  drawPdfText(doc, 'M', COMPASS.mLabel.x, COMPASS.mLabel.y, {
    align: 'center',
    weight: 'bold',
    fontSizePt: fontSizes.compass,
  });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(COMPASS.strokeWidth);
  doc.setLineJoin('miter');
  for (const facet of getCompassFacets()) {
    const [p1, p2, p3] = facet.points;
    if (facet.fill === COMPASS.redColor) {
      doc.setFillColor(220, 38, 38);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.triangle(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, 'FD');
  }

  // Scale text and metric graphic scale bar below compass rose
  const scaleText = getDisplayScaleText(data, projected, language);
  drawPdfText(doc, scaleText, COMPASS.cx, COMPASS.scaleY, {
    align: 'center',
    weight: 'bold',
    fontSizePt: fontSizes.scaleLabel,
  });

  const scaleBar = computeScaleBar(projected.effectiveScaleDenom);
  if (scaleBar) {
    const leftX = COMPASS.cx - scaleBar.totalWidthMm / 2;
    const halfW = scaleBar.totalWidthMm / 2;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.18);
    doc.setFillColor(0, 0, 0);
    doc.rect(leftX, scaleBar.y, halfW, scaleBar.heightMm, 'FD');
    doc.setFillColor(255, 255, 255);
    doc.rect(COMPASS.cx, scaleBar.y, halfW, scaleBar.heightMm, 'FD');

    const labelY = scaleBar.y + scaleBar.heightMm + 2.6;
    drawPdfText(doc, '0', leftX, labelY, {
      align: 'center',
      weight: 'normal',
      fontSizePt: fontSizes.scaleBar,
    });
    drawPdfText(doc, String(scaleBar.halfMeters), COMPASS.cx, labelY, {
      align: 'center',
      weight: 'normal',
      fontSizePt: fontSizes.scaleBar,
    });
    drawPdfText(doc, `${scaleBar.totalMeters} m`, COMPASS.cx + halfW, labelY, {
      align: 'center',
      weight: 'normal',
      fontSizePt: fontSizes.scaleBar,
    });
  }

  // Bottom coordinate section divider
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(DIVIDERS.strokeWidth);
  doc.line(INNER.left, DIVIDERS.footerY, INNER.right, DIVIDERS.footerY);

  // Centered heading (line 1 is always locked to the active FR/AR default title)
  const hasSubtitle = Boolean(data.coordTitleLine2.trim());
  const coordHeading = getCoordHeadingMetrics(hasSubtitle, fontSizes);
  drawPdfText(doc, labels.coordTitle, COORD_BLOCK.centerX, coordHeading.titleY, {
    align: 'center',
    weight: 'bold',
    fontSizePt: coordHeading.titleFontSizePt,
  });
  if (hasSubtitle) {
    drawPdfText(doc, data.coordTitleLine2, COORD_BLOCK.centerX, coordHeading.subtitleY, {
      align: 'center',
      weight: 'normal',
      fontSizePt: coordHeading.subtitleFontSizePt,
    });
  }
  doc.setLineWidth(0.25);
  doc.line(
    COORD_BLOCK.centerX - COORD_BLOCK.ruleHalfW,
    coordHeading.ruleY,
    COORD_BLOCK.centerX + COORD_BLOCK.ruleHalfW,
    coordHeading.ruleY,
  );

  // Symmetrical centered coordinate tables
  const tableLayout = layoutCoordinateTables(
    data.coordinates,
    fontSizes,
    coordHeading.tableTopY,
  );
  for (const col of tableLayout.tables) {
    const bodyTop = tableLayout.topY + tableLayout.headerHeight;
    const totalH = tableLayout.headerHeight + col.rows.length * tableLayout.rowHeight;
    const numEdge = col.x + col.width * 0.16;
    const midEdge = numEdge + (col.width * 0.84) / 2;

    doc.setFillColor(245, 245, 245);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.22);
    doc.rect(col.x, tableLayout.topY, col.width, tableLayout.headerHeight, 'FD');

    doc.setLineWidth(0.26);
    doc.rect(col.x, tableLayout.topY, col.width, totalH, 'S');

    doc.setLineWidth(0.18);
    doc.line(numEdge, tableLayout.topY, numEdge, tableLayout.topY + totalH);
    doc.line(midEdge, tableLayout.topY, midEdge, tableLayout.topY + totalH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(tableLayout.headerFontSizePt);
    doc.setTextColor(0, 0, 0);
    const headerMidY = tableLayout.topY + tableLayout.headerHeight / 2;
    doc.text('N°', col.colNumCenterX, headerMidY, { align: 'center', baseline: 'middle' });
    doc.text('X (m)', col.colXCenterX, headerMidY, { align: 'center', baseline: 'middle' });
    doc.text('Y (m)', col.colYCenterX, headerMidY, { align: 'center', baseline: 'middle' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(tableLayout.fontSizePt);
    col.rows.forEach((row, rowIdx) => {
      const rowY = bodyTop + rowIdx * tableLayout.rowHeight;
      const rowMidY = rowY + tableLayout.rowHeight / 2;
      if (rowIdx > 0) {
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.14);
        doc.line(col.x, rowY, col.x + col.width, rowY);
      }
      doc.setTextColor(0, 0, 0);
      doc.text(String(row.index), col.colNumCenterX, rowMidY, {
        align: 'center',
        baseline: 'middle',
      });
      doc.text(row.x, col.colXCenterX, rowMidY, { align: 'center', baseline: 'middle' });
      doc.text(row.y, col.colYCenterX, rowMidY, { align: 'center', baseline: 'middle' });
    });
  }

  doc.save(makeSafeFilename(data, 'pdf'));
}
