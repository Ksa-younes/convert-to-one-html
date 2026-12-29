import { LegendSymbolType } from '../types';

interface LegendSymbolSvgProps {
  symbol: LegendSymbolType;
  color: string;
  x?: number;
  y?: number;
  width: number;
  height: number;
  strokeUnit?: number;
}

/**
 * Renders a crisp, hand-drawable forestry/government cartographic legend symbol
 * inside the box [x, y, width, height]. Works in both mm-based A4 SVGs and px-based UI pickers.
 */
export function LegendSymbolShapes({
  symbol,
  color,
  x = 0,
  y = 0,
  width: w,
  height: h,
  strokeUnit = 0.2,
}: LegendSymbolSvgProps) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const sw = strokeUnit;

  switch (symbol) {
    case 'forest': {
      // Classic green patch with two simple triangular pine trees
      const t1x = x + w * 0.31;
      const t2x = x + w * 0.69;
      const base = y + h * 0.72;
      const top = y + h * 0.17;
      const half = w * 0.13;
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={color}
            fillOpacity={0.22}
            stroke="#000000"
            strokeWidth={sw * 0.9}
          />
          {[t1x, t2x].map((tx, idx) => (
            <g key={idx}>
              <polygon
                points={`${tx},${top} ${tx - half},${base} ${tx + half},${base}`}
                fill={color}
                stroke={color}
                strokeWidth={sw * 0.4}
                strokeLinejoin="miter"
              />
              <line
                x1={tx}
                y1={base}
                x2={tx}
                y2={y + h * 0.87}
                stroke={color}
                strokeWidth={sw * 1.1}
              />
            </g>
          ))}
        </g>
      );
    }

    case 'reforestation': {
      // Light green box with aligned small young tree chevrons (plantation rows)
      const pts = [0.22, 0.5, 0.78];
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={color}
            fillOpacity={0.18}
            stroke={color}
            strokeWidth={sw * 0.9}
          />
          {pts.map((fx, idx) => {
            const tx = x + w * fx;
            return (
              <g key={idx} stroke={color} strokeWidth={sw * 0.9} fill="none">
                <line x1={tx} y1={y + h * 0.3} x2={tx} y2={y + h * 0.78} />
                <polyline
                  points={`${tx - w * 0.08},${y + h * 0.52} ${tx},${y + h * 0.28} ${tx + w * 0.08},${y + h * 0.52}`}
                />
              </g>
            );
          })}
        </g>
      );
    }

    case 'agriculture': {
      // Standard ochre/yellow field patch with parallel diagonal furrow lines
      const inset = sw * 0.5;
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={color}
            fillOpacity={0.22}
            stroke="#000000"
            strokeWidth={sw * 0.9}
          />
          <g stroke={color} strokeWidth={sw * 0.85}>
            <line x1={x + w * 0.14} y1={y + h - inset} x2={x + w * 0.42} y2={y + inset} />
            <line x1={x + w * 0.36} y1={y + h - inset} x2={x + w * 0.64} y2={y + inset} />
            <line x1={x + w * 0.58} y1={y + h - inset} x2={x + w * 0.86} y2={y + inset} />
          </g>
        </g>
      );
    }

    case 'pasture': {
      // Light olive/beige rectangle with small hand-drawn grass tufts
      const tufts = [
        [0.24, 0.45],
        [0.52, 0.68],
        [0.78, 0.4],
      ];
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={color}
            fillOpacity={0.2}
            stroke="#000000"
            strokeWidth={sw * 0.9}
          />
          {tufts.map(([fx, fy], idx) => {
            const tx = x + w * fx;
            const ty = y + h * fy;
            return (
              <g key={idx} stroke={color} strokeWidth={sw * 0.85} fill="none">
                <line x1={tx} y1={ty + h * 0.14} x2={tx - w * 0.06} y2={ty - h * 0.12} />
                <line x1={tx} y1={ty + h * 0.14} x2={tx} y2={ty - h * 0.15} />
                <line x1={tx} y1={ty + h * 0.14} x2={tx + w * 0.06} y2={ty - h * 0.12} />
              </g>
            );
          })}
        </g>
      );
    }

    case 'clearing': {
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill="#ffffff"
          stroke={color}
          strokeWidth={sw * 0.95}
          strokeDasharray={`${sw * 4} ${sw * 2.5}`}
        />
      );
    }

    case 'firebreak': {
      // Tranchée pare-feu: double parallel lines with diagonal cross ticks
      const top = y + h * 0.25;
      const bot = y + h * 0.75;
      return (
        <g stroke={color} strokeWidth={sw * 0.95} fill="none">
          <line x1={x} y1={top} x2={x + w} y2={top} />
          <line x1={x} y1={bot} x2={x + w} y2={bot} />
          <line x1={x + w * 0.12} y1={bot} x2={x + w * 0.3} y2={top} strokeWidth={sw * 0.75} />
          <line x1={x + w * 0.38} y1={bot} x2={x + w * 0.56} y2={top} strokeWidth={sw * 0.75} />
          <line x1={x + w * 0.64} y1={bot} x2={x + w * 0.82} y2={top} strokeWidth={sw * 0.75} />
        </g>
      );
    }

    case 'building': {
      // Classic cadastral solid filled rectangle
      const bw = w * 0.7;
      const bh = h * 0.72;
      return (
        <rect
          x={cx - bw / 2}
          y={cy - bh / 2}
          width={bw}
          height={bh}
          fill={color}
          stroke="#000000"
          strokeWidth={sw * 0.9}
        />
      );
    }

    case 'ruin': {
      const bw = w * 0.7;
      const bh = h * 0.72;
      return (
        <rect
          x={cx - bw / 2}
          y={cy - bh / 2}
          width={bw}
          height={bh}
          fill="none"
          stroke={color}
          strokeWidth={sw * 1.05}
          strokeDasharray={`${sw * 3.8} ${sw * 2.2}`}
        />
      );
    }

    case 'road': {
      const top = y + h * 0.32;
      const bot = y + h * 0.68;
      return (
        <g>
          <rect x={x} y={top} width={w} height={bot - top} fill="#ffffff" stroke="none" />
          <line x1={x} y1={top} x2={x + w} y2={top} stroke={color} strokeWidth={sw * 1.1} />
          <line x1={x} y1={bot} x2={x + w} y2={bot} stroke={color} strokeWidth={sw * 1.1} />
        </g>
      );
    }

    case 'track': {
      return (
        <line
          x1={x}
          y1={cy}
          x2={x + w}
          y2={cy}
          stroke={color}
          strokeWidth={sw * 1.35}
          strokeDasharray={`${sw * 5.2} ${sw * 3.2}`}
        />
      );
    }

    case 'river': {
      const amp = h * 0.23;
      const d = `M ${x} ${cy} Q ${x + w * 0.25} ${cy - amp * 2}, ${x + w * 0.5} ${cy} T ${x + w} ${cy}`;
      return <path d={d} fill="none" stroke={color} strokeWidth={sw * 1.45} strokeLinecap="round" />;
    }

    case 'well': {
      const r = h * 0.34;
      return (
        <g>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill={color}
            fillOpacity={0.2}
            stroke={color}
            strokeWidth={sw * 1.15}
          />
          <circle cx={cx} cy={cy} r={r * 0.3} fill={color} />
        </g>
      );
    }

    case 'boundary': {
      // Classic dash-dot forest/administrative boundary
      return (
        <line
          x1={x}
          y1={cy}
          x2={x + w}
          y2={cy}
          stroke={color}
          strokeWidth={sw * 1.3}
          strokeDasharray={`${sw * 6} ${sw * 2.5} ${sw * 1.4} ${sw * 2.5}`}
        />
      );
    }

    case 'beacon': {
      // Borne forestière: square beacon with centered dot
      const s = h * 0.68;
      return (
        <g>
          <rect
            x={cx - s / 2}
            y={cy - s / 2}
            width={s}
            height={s}
            fill="#ffffff"
            stroke={color}
            strokeWidth={sw * 1.15}
          />
          <circle cx={cx} cy={cy} r={s * 0.2} fill={color} />
        </g>
      );
    }

    case 'post': {
      // Poste forestier: small triangle beacon with top mast flag
      const top = y + h * 0.32;
      const bot = y + h * 0.86;
      const half = h * 0.32;
      return (
        <g>
          <line
            x1={cx}
            y1={top}
            x2={cx}
            y2={y + h * 0.08}
            stroke={color}
            strokeWidth={sw * 1.0}
          />
          <polygon
            points={`${cx},${y + h * 0.08} ${cx + h * 0.28},${y + h * 0.2} ${cx},${y + h * 0.3}`}
            fill={color}
          />
          <polygon
            points={`${cx},${top} ${cx - half},${bot} ${cx + half},${bot}`}
            fill="#ffffff"
            stroke={color}
            strokeWidth={sw * 1.05}
            strokeLinejoin="miter"
          />
          <circle cx={cx} cy={(top + bot * 2) / 3} r={sw * 0.85} fill={color} />
        </g>
      );
    }

    case 'swatch':
    default:
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={color}
          stroke="#000000"
          strokeWidth={sw * 0.9}
        />
      );
  }
}

interface LegendSymbolPreviewProps {
  symbol: LegendSymbolType;
  color: string;
  className?: string;
}

export function LegendSymbolPreview({ symbol, color, className = 'w-7 h-[18px]' }: LegendSymbolPreviewProps) {
  return (
    <svg
      viewBox="0 0 28 18"
      className={`${className} shrink-0 block`}
      aria-hidden="true"
    >
      <LegendSymbolShapes
        symbol={symbol}
        color={color}
        x={1}
        y={1}
        width={26}
        height={16}
        strokeUnit={1.15}
      />
    </svg>
  );
}
