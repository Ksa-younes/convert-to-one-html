import React from 'react';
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
  layoutCoordinateTables,
  projectPolygonToA4,
  ptToMm,
  resolveSheetSettings,
  splitLines,
} from '../layout';
import { A4SheetSettings, PlanData, SHEET_LABELS } from '../types';
import { LegendSymbolShapes } from './LegendSymbolIcon';

interface A4SheetSvgProps {
  data: PlanData;
  settings?: A4SheetSettings;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

const FONT_FAMILY = "'Noto Sans Arabic', Arial, Helvetica, sans-serif";

export function A4SheetSvg({ data, settings, svgRef }: A4SheetSvgProps) {
  const resolved = resolveSheetSettings(settings);
  const { fontSizes, language } = resolved;
  const labels = SHEET_LABELS[language];

  const leftLineHeight = getHeaderLineHeight(fontSizes.headerLeft);
  const rightLineHeight = getHeaderLineHeight(fontSizes.headerRight);

  const facets = getCompassFacets();
  const projected = projectPolygonToA4(data, fontSizes);
  const headerDividerY = getHeaderBottomY(data, fontSizes);
  const hasSubtitle = Boolean(data.coordTitleLine2.trim());
  const coordHeading = getCoordHeadingMetrics(hasSubtitle, fontSizes);
  const tableLayout = layoutCoordinateTables(
    data.coordinates,
    fontSizes,
    coordHeading.tableTopY,
  );
  const areaM2 = computePolygonAreaM2(data.coordinates);
  const leftGutter = getLeftGutterLayout(data, areaM2, fontSizes);
  const mapTitleLayout = getMapTitleLayout(data, projected, fontSizes);

  const polygonPointsAttr = projected.points
    .map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`)
    .join(' ');

  // Build aligned top-right rows tracking multi-line values
  const topRightRows: {
    id: string;
    label: string;
    lines: string[];
    hasContent: boolean;
    y: number;
  }[] = [];
  let cursorY = HEADER_RIGHT.startY;
  for (const field of data.topRight) {
    const label = cleanLabel(field.label);
    const lines = splitLines(field.value);
    const hasValue = lines.some((l) => l.trim() !== '');
    topRightRows.push({
      id: field.id,
      label,
      lines,
      hasContent: label !== '' || hasValue,
      y: cursorY,
    });
    cursorY += Math.max(1, lines.length) * rightLineHeight;
  }

  const scaleText = getDisplayScaleText(data, projected, language);
  const scaleBar = computeScaleBar(projected.effectiveScaleDenom);

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${A4_WIDTH_MM} ${A4_HEIGHT_MM}`}
      width="100%"
      height="100%"
      className="block bg-white select-none"
      role="img"
      aria-label="Aperçu du plan parcellaire A4 en coordonnées Lambert"
    >
      {/* Pure white A4 sheet */}
      <rect x="0" y="0" width={A4_WIDTH_MM} height={A4_HEIGHT_MM} fill="#ffffff" />

      {/* Outer heavy frame (10 mm equal margin all around) */}
      <rect
        x={FRAME.x}
        y={FRAME.y}
        width={FRAME.width}
        height={FRAME.height}
        fill="none"
        stroke="#000000"
        strokeWidth={FRAME.strokeWidth}
        strokeLinejoin="miter"
      />

      {/* Inner hairline border */}
      <rect
        x={INNER.left}
        y={INNER.top}
        width={INNER.width}
        height={INNER.bottom - INNER.top}
        fill="none"
        stroke="#000000"
        strokeWidth={FRAME.innerStrokeWidth}
        strokeLinejoin="miter"
      />

      {/* Header horizontal divider */}
      <line
        x1={INNER.left}
        y1={headerDividerY}
        x2={INNER.right}
        y2={headerDividerY}
        stroke="#000000"
        strokeWidth={DIVIDERS.strokeWidth}
      />

      {/* Top-left metadata block (aligned labels, colons, and values) */}
      <g
        fontFamily={FONT_FAMILY}
        fontSize={ptToMm(fontSizes.headerLeft)}
        fill="#000000"
      >
        {data.topLeft.map((field, idx) => {
          const y = HEADER_LEFT.startY + idx * leftLineHeight;
          const label = cleanLabel(field.label);
          const value = field.value.trim();
          if (!label && !value) return null;
          return (
            <g key={field.id}>
              {label && (
                <text
                  x={HEADER_LEFT.labelX}
                  y={y}
                  fontWeight="700"
                  unicodeBidi={hasArabicText(label) ? 'plaintext' : undefined}
                >
                  {label}
                </text>
              )}
              <text x={HEADER_LEFT.colonX} y={y} fontWeight="700" textAnchor="middle">
                :
              </text>
              {value && (
                <text
                  x={HEADER_LEFT.valueX}
                  y={y}
                  fontWeight="400"
                  unicodeBidi={hasArabicText(value) ? 'plaintext' : undefined}
                >
                  {value}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* Top-right metadata block (same baseline, aligned colons, multi-line values) */}
      <g
        fontFamily={FONT_FAMILY}
        fontSize={ptToMm(fontSizes.headerRight)}
        fill="#000000"
      >
        {topRightRows.map((row) => {
          if (!row.hasContent) return null;
          return (
            <g key={row.id}>
              {row.label && (
                <text
                  x={HEADER_RIGHT.labelX}
                  y={row.y}
                  fontWeight="700"
                  unicodeBidi={hasArabicText(row.label) ? 'plaintext' : undefined}
                >
                  {row.label}
                </text>
              )}
              <text x={HEADER_RIGHT.colonX} y={row.y} fontWeight="700" textAnchor="middle">
                :
              </text>
              {row.lines.map((line, lineIdx) => {
                const text = line.trim();
                if (!text) return null;
                return (
                  <text
                    key={`${row.id}-${lineIdx}`}
                    x={HEADER_RIGHT.valueX}
                    y={row.y + lineIdx * rightLineHeight}
                    fontWeight="400"
                    unicodeBidi={hasArabicText(text) ? 'plaintext' : undefined}
                  >
                    {text}
                  </text>
                );
              })}
            </g>
          );
        })}
      </g>

      {/* Optional top-left Légende (map keys — manual pen reference, independent of polygon) */}
      {leftGutter.legend && (
        <g fontFamily={FONT_FAMILY} fill="#000000">
          <rect
            x={leftGutter.legend.x}
            y={leftGutter.legend.y}
            width={leftGutter.legend.width}
            height={leftGutter.legend.headerHeight}
            fill="#f5f5f5"
            stroke="#000000"
            strokeWidth="0.22"
          />
          <rect
            x={leftGutter.legend.x}
            y={leftGutter.legend.y}
            width={leftGutter.legend.width}
            height={leftGutter.legend.height}
            fill="none"
            stroke="#000000"
            strokeWidth="0.26"
          />
          <text
            x={leftGutter.legend.x + leftGutter.legend.width / 2}
            y={leftGutter.legend.y + leftGutter.legend.headerHeight / 2}
            fontSize={ptToMm(leftGutter.legend.titleFontSizePt)}
            fontWeight="700"
            textAnchor="middle"
            dominantBaseline="central"
            direction={hasArabicText(labels.legend) ? 'rtl' : undefined}
          >
            {labels.legend}
          </text>

          {leftGutter.legend.items.map((item, idx) => {
            const l = leftGutter.legend!;
            const rowY = l.y + l.headerHeight + idx * l.rowHeight;
            const rowMidY = rowY + l.rowHeight / 2;
            const iconY = rowMidY - l.iconH / 2;
            const itemText = item.label.trim();
            return (
              <g key={item.id}>
                {idx > 0 && (
                  <line
                    x1={l.x}
                    y1={rowY}
                    x2={l.x + l.width}
                    y2={rowY}
                    stroke="#e5e5e5"
                    strokeWidth="0.14"
                  />
                )}
                <LegendSymbolShapes
                  symbol={item.symbol}
                  color={item.color}
                  x={l.iconX}
                  y={iconY}
                  width={l.iconW}
                  height={l.iconH}
                  strokeUnit={0.2}
                />
                {itemText && (
                  <text
                    x={l.textX}
                    y={rowMidY}
                    fontSize={ptToMm(l.itemFontSizePt)}
                    fontWeight="400"
                    dominantBaseline="central"
                    unicodeBidi={hasArabicText(itemText) ? 'plaintext' : undefined}
                  >
                    {itemText}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* Middle-left auto Superficie (m²) readout */}
      {leftGutter.area && (
        <g fontFamily={FONT_FAMILY} fill="#000000">
          <rect
            x={leftGutter.area.x}
            y={leftGutter.area.y}
            width={leftGutter.area.width}
            height={leftGutter.area.height}
            fill="#ffffff"
            stroke="#000000"
            strokeWidth="0.24"
          />
          <text
            x={leftGutter.area.cx}
            y={leftGutter.area.labelY}
            fontSize={ptToMm(leftGutter.area.labelFontSizePt)}
            fontWeight="700"
            textAnchor="middle"
            direction={hasArabicText(labels.area) ? 'rtl' : undefined}
          >
            {labels.area}
          </text>
          <line
            x1={leftGutter.area.x + 5}
            y1={leftGutter.area.dividerY}
            x2={leftGutter.area.x + leftGutter.area.width - 5}
            y2={leftGutter.area.dividerY}
            stroke="#a3a3a3"
            strokeWidth="0.16"
          />
          <text
            x={leftGutter.area.cx}
            y={leftGutter.area.valueY}
            fontSize={ptToMm(leftGutter.area.valueFontSizePt)}
            fontWeight="400"
            textAnchor="middle"
          >
            {leftGutter.area.areaText}
          </text>
        </g>
      )}

      {/* Auto-positioned bold title directly above the drawing */}
      {mapTitleLayout && (
        <g
          fontFamily={FONT_FAMILY}
          fontSize={ptToMm(mapTitleLayout.fontSizePt)}
          fontWeight="700"
          fill="#000000"
          textAnchor="middle"
        >
          {mapTitleLayout.lines.map((line, idx) => (
            <text
              key={idx}
              x={mapTitleLayout.cx}
              y={mapTitleLayout.firstLineY + idx * mapTitleLayout.lineHeightMm}
              direction={hasArabicText(line) ? 'rtl' : undefined}
              unicodeBidi={hasArabicText(line) ? 'plaintext' : undefined}
            >
              {line}
            </text>
          ))}
        </g>
      )}

      {/* Central parcel polygon — mathematically centered at (105, mapCy) mm */}
      {projected.points.length >= 3 && (
        <polygon
          points={polygonPointsAttr}
          fill={data.fillEnabled ? data.fillColor : 'none'}
          fillOpacity={data.fillEnabled ? data.fillOpacity : 1}
          stroke="#000000"
          strokeWidth={MAP_ZONE.strokeWidth}
          strokeLinejoin="miter"
        />
      )}
      {projected.points.length === 2 && (
        <line
          x1={projected.points[0].x}
          y1={projected.points[0].y}
          x2={projected.points[1].x}
          y2={projected.points[1].y}
          stroke="#000000"
          strokeWidth={MAP_ZONE.strokeWidth}
        />
      )}
      {projected.points.length === 1 && (
        <circle
          cx={projected.points[0].x}
          cy={projected.points[0].y}
          r="0.8"
          fill="#000000"
        />
      )}

      {/* Right-gutter Compass Rose (symmetrically centered around x = 175.5 mm) */}
      <g>
        <text
          x={COMPASS.nLabel.x}
          y={COMPASS.nLabel.y}
          fontFamily={FONT_FAMILY}
          fontSize={ptToMm(fontSizes.compass)}
          fontWeight="700"
          fill="#000000"
          textAnchor="middle"
        >
          N
        </text>
        <text
          x={COMPASS.mLabel.x}
          y={COMPASS.mLabel.y}
          fontFamily={FONT_FAMILY}
          fontSize={ptToMm(fontSizes.compass)}
          fontWeight="700"
          fill="#000000"
          textAnchor="middle"
        >
          M
        </text>

        {facets.map((facet, i) => (
          <polygon
            key={i}
            points={facet.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}
            fill={facet.fill}
            stroke="#000000"
            strokeWidth={COMPASS.strokeWidth}
            strokeLinejoin="miter"
          />
        ))}

        <text
          x={COMPASS.cx}
          y={COMPASS.scaleY}
          fontFamily={FONT_FAMILY}
          fontSize={ptToMm(fontSizes.scaleLabel)}
          fontWeight="700"
          fill="#000000"
          textAnchor="middle"
          direction={hasArabicText(scaleText) ? 'rtl' : undefined}
        >
          {scaleText}
        </text>

        {scaleBar && (
          <g>
            <rect
              x={COMPASS.cx - scaleBar.totalWidthMm / 2}
              y={scaleBar.y}
              width={scaleBar.totalWidthMm / 2}
              height={scaleBar.heightMm}
              fill="#000000"
              stroke="#000000"
              strokeWidth="0.18"
            />
            <rect
              x={COMPASS.cx}
              y={scaleBar.y}
              width={scaleBar.totalWidthMm / 2}
              height={scaleBar.heightMm}
              fill="#ffffff"
              stroke="#000000"
              strokeWidth="0.18"
            />
            <g
              fontFamily={FONT_FAMILY}
              fontSize={ptToMm(fontSizes.scaleBar)}
              fontWeight="400"
              fill="#000000"
              textAnchor="middle"
            >
              <text x={COMPASS.cx - scaleBar.totalWidthMm / 2} y={scaleBar.y + scaleBar.heightMm + 2.6}>
                0
              </text>
              <text x={COMPASS.cx} y={scaleBar.y + scaleBar.heightMm + 2.6}>
                {scaleBar.halfMeters}
              </text>
              <text x={COMPASS.cx + scaleBar.totalWidthMm / 2} y={scaleBar.y + scaleBar.heightMm + 2.6}>
                {scaleBar.totalMeters} m
              </text>
            </g>
          </g>
        )}
      </g>

      {/* Bottom coordinate section divider */}
      <line
        x1={INNER.left}
        y1={DIVIDERS.footerY}
        x2={INNER.right}
        y2={DIVIDERS.footerY}
        stroke="#000000"
        strokeWidth={DIVIDERS.strokeWidth}
      />

      {/* Centered coordinate list heading (line 1 is always locked to the active FR/AR default) */}
      <g fontFamily={FONT_FAMILY} fill="#000000">
        <text
          x={COORD_BLOCK.centerX}
          y={coordHeading.titleY}
          fontSize={ptToMm(coordHeading.titleFontSizePt)}
          fontWeight="700"
          textAnchor="middle"
          direction={hasArabicText(labels.coordTitle) ? 'rtl' : undefined}
        >
          {labels.coordTitle}
        </text>
        {data.coordTitleLine2.trim() && (
          <text
            x={COORD_BLOCK.centerX}
            y={coordHeading.subtitleY}
            fontSize={ptToMm(coordHeading.subtitleFontSizePt)}
            fontWeight="400"
            letterSpacing={hasArabicText(data.coordTitleLine2) ? undefined : '0.35'}
            textAnchor="middle"
            direction={hasArabicText(data.coordTitleLine2) ? 'rtl' : undefined}
            unicodeBidi={hasArabicText(data.coordTitleLine2) ? 'plaintext' : undefined}
          >
            {data.coordTitleLine2}
          </text>
        )}

        <line
          x1={COORD_BLOCK.centerX - COORD_BLOCK.ruleHalfW}
          y1={coordHeading.ruleY}
          x2={COORD_BLOCK.centerX + COORD_BLOCK.ruleHalfW}
          y2={coordHeading.ruleY}
          stroke="#000000"
          strokeWidth="0.25"
        />

        {/* Symmetrical centered coordinate table(s) */}
        {tableLayout.tables.map((col, colIdx) => {
          const bodyTop = tableLayout.topY + tableLayout.headerHeight;
          const totalH =
            tableLayout.headerHeight + col.rows.length * tableLayout.rowHeight;
          const numEdge = col.x + col.width * 0.16;
          const midEdge = numEdge + (col.width * 0.84) / 2;

          return (
            <g key={colIdx}>
              <rect
                x={col.x}
                y={tableLayout.topY}
                width={col.width}
                height={tableLayout.headerHeight}
                fill="#f5f5f5"
                stroke="#000000"
                strokeWidth="0.22"
              />
              <rect
                x={col.x}
                y={tableLayout.topY}
                width={col.width}
                height={totalH}
                fill="none"
                stroke="#000000"
                strokeWidth="0.26"
              />
              <line
                x1={numEdge}
                y1={tableLayout.topY}
                x2={numEdge}
                y2={tableLayout.topY + totalH}
                stroke="#000000"
                strokeWidth="0.18"
              />
              <line
                x1={midEdge}
                y1={tableLayout.topY}
                x2={midEdge}
                y2={tableLayout.topY + totalH}
                stroke="#000000"
                strokeWidth="0.18"
              />

              <g
                fontSize={ptToMm(tableLayout.headerFontSizePt)}
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="central"
              >
                <text x={col.colNumCenterX} y={tableLayout.topY + tableLayout.headerHeight / 2}>
                  N°
                </text>
                <text x={col.colXCenterX} y={tableLayout.topY + tableLayout.headerHeight / 2}>
                  X (m)
                </text>
                <text x={col.colYCenterX} y={tableLayout.topY + tableLayout.headerHeight / 2}>
                  Y (m)
                </text>
              </g>

              <g
                fontSize={ptToMm(tableLayout.fontSizePt)}
                fontWeight="400"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {col.rows.map((row, rowIdx) => {
                  const rowY = bodyTop + rowIdx * tableLayout.rowHeight;
                  const rowMidY = rowY + tableLayout.rowHeight / 2;
                  return (
                    <g key={row.index}>
                      {rowIdx > 0 && (
                        <line
                          x1={col.x}
                          y1={rowY}
                          x2={col.x + col.width}
                          y2={rowY}
                          stroke="#c8c8c8"
                          strokeWidth="0.14"
                        />
                      )}
                      <text x={col.colNumCenterX} y={rowMidY}>
                        {row.index}
                      </text>
                      <text x={col.colXCenterX} y={rowMidY}>
                        {row.x}
                      </text>
                      <text x={col.colYCenterX} y={rowMidY}>
                        {row.y}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
