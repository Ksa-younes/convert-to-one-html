/**
 * PDF Export Utility with OKLCH-to-sRGB sanitization for html2pdf.js / html2canvas
 * Resolves the "Attempting to parse an unsupported color function 'oklch'" error in Tailwind CSS v4
 * and prevents "TypeError: Illegal invocation" on native DOM CSSStyleDeclaration getters.
 */
// @ts-ignore
import html2pdf from 'html2pdf.js';

let offscreenCanvas: HTMLCanvasElement | null = null;
let offscreenCtx: CanvasRenderingContext2D | null = null;

function getCanvasContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!offscreenCanvas) {
    offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = 1;
    offscreenCanvas.height = 1;
    offscreenCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
  }
  return offscreenCtx;
}

/**
 * Pure JS mathematical fallback to convert OKLCH into rgb(...) string
 * Used if Canvas 2D is unavailable or cannot parse the string.
 */
function oklchToRgbFallback(lStr: string, cStr: string, hStr: string, alphaStr?: string): string {
  let L = parseFloat(lStr);
  let C = parseFloat(cStr);
  let H = parseFloat(hStr);

  if (lStr && lStr.includes('%')) L = L / 100;
  if (isNaN(L)) L = 0;
  if (isNaN(C)) C = 0;
  if (isNaN(H)) H = 0;

  // Convert hue to radians
  const hRad = (H * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  // OKLab to linear LMS
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  // Linear LMS to linear sRGB
  const rLin = +4.0767434036 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

  // Gamma correction to sRGB [0, 1]
  const gamma = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    return clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  };

  const r = Math.round(gamma(rLin) * 255);
  const g = Math.round(gamma(gLin) * 255);
  const bVal = Math.round(gamma(bLin) * 255);

  if (alphaStr) {
    let alpha = parseFloat(alphaStr);
    if (alphaStr.includes('%')) alpha = alpha / 100;
    if (isNaN(alpha)) alpha = 1;
    return `rgba(${r}, ${g}, ${bVal}, ${alpha})`;
  }

  return `rgb(${r}, ${g}, ${bVal})`;
}

/**
 * Converts any CSS string containing oklch(...) expressions to standard rgb/rgba format.
 */
export function convertOklchToRgb(input: string): string {
  if (!input || typeof input !== 'string' || !input.includes('oklch')) {
    return input;
  }

  const ctx = getCanvasContext();

  return input.replace(/oklch\([^)]+\)/gi, (fullMatch) => {
    // 1. Try native Canvas 2D serialization first
    if (ctx) {
      try {
        ctx.fillStyle = '#000000';
        ctx.fillStyle = fullMatch;
        const serialized = ctx.fillStyle;
        if (serialized && !serialized.includes('oklch')) {
          return serialized;
        }
      } catch {
        // Fall back to math
      }
    }

    // 2. Math fallback
    const match = fullMatch.match(/oklch\(\s*([^\s)]+)\s+([^\s/)]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\s*\)/i);
    if (match) {
      try {
        return oklchToRgbFallback(match[1], match[2], match[3], match[4]);
      } catch {
        return '#000000';
      }
    }

    return '#000000';
  });
}

/**
 * Creates a Proxy around a CSSStyleDeclaration that converts all oklch values to rgb/rgba.
 * CRITICAL: Always uses `target` as receiver (never the Proxy) to avoid "TypeError: Illegal invocation"
 * on native browser DOM getters (e.g., style.length, style.cssText).
 */
function createSafeStyleProxy(originalStyle: CSSStyleDeclaration): CSSStyleDeclaration {
  return new Proxy(originalStyle, {
    get(target, prop) {
      if (prop === 'getPropertyValue') {
        return (propertyName: string) => {
          try {
            const raw = target.getPropertyValue(propertyName);
            return convertOklchToRgb(raw);
          } catch {
            return '';
          }
        };
      }

      if (prop === 'item') {
        return (index: number) => {
          try {
            return target.item(index);
          } catch {
            return '';
          }
        };
      }

      if (prop === 'getPropertyPriority') {
        return (propertyName: string) => {
          try {
            return target.getPropertyPriority(propertyName);
          } catch {
            return '';
          }
        };
      }

      // CRITICAL FIX: Pass `target` as the receiver to Reflect.get (NOT the Proxy receiver).
      // Native C++ getters on CSSStyleDeclaration throw "TypeError: Illegal invocation"
      // if `this` is not the genuine underlying CSSStyleDeclaration.
      let val: any;
      try {
        val = Reflect.get(target, prop, target);
      } catch {
        val = (target as any)[prop];
      }

      if (typeof val === 'function') {
        return val.bind(target);
      }

      if (typeof val === 'string') {
        return convertOklchToRgb(val);
      }

      return val;
    }
  });
}

/**
 * Hooks getComputedStyle on a Window object to sanitize oklch colors without breaking native calls
 */
function patchWindowGetComputedStyle(win: Window): () => void {
  const originalGetComputedStyle = win.getComputedStyle;

  win.getComputedStyle = function(elt: Element, pseudoElt?: string | null) {
    try {
      const style = originalGetComputedStyle.call(win, elt, pseudoElt);
      return createSafeStyleProxy(style);
    } catch {
      return originalGetComputedStyle.call(win, elt, pseudoElt);
    }
  };

  return () => {
    win.getComputedStyle = originalGetComputedStyle;
  };
}

export interface PdfExportOptions {
  filename?: string;
  margin?: number | [number, number, number, number];
  scale?: number;
}

/**
 * Safely generates and downloads a PDF from an HTML element strictly matching the preview 1:1 on a single A4 page
 */
export async function exportElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions = {}
): Promise<void> {
  const filename = options.filename || 'document.pdf';
  // 0 margin ensures the PDF canvas maps 1:1 to the full A4 sheet (210mm x 297mm) exactly like the preview
  const margin = options.margin ?? 0;
  const scale = options.scale ?? 2;

  // 1. Wait for all web fonts to be completely ready before measuring metrics
  if (typeof document !== 'undefined' && (document as any).fonts && (document as any).fonts.ready) {
    try {
      await (document as any).fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }

  // 2. Temporarily patch global getComputedStyle during export
  const unpatchGlobal = typeof window !== 'undefined' ? patchWindowGetComputedStyle(window) : () => {};

  // 3. Temporarily inject baseline correction style into main document
  let baselineFixStyle: HTMLStyleElement | null = null;
  if (typeof document !== 'undefined') {
    baselineFixStyle = document.createElement('style');
    baselineFixStyle.id = 'html2canvas-baseline-fix';
    baselineFixStyle.textContent = `
      img {
        display: inline !important;
        vertical-align: baseline !important;
      }
    `;
    document.head.appendChild(baselineFixStyle);
  }

  // 4. Monkey-patch document.createElement to ensure any <img> created during FontMetrics measurement is inline
  const origCreateElement = typeof document !== 'undefined' ? document.createElement : null;
  if (typeof document !== 'undefined' && origCreateElement) {
    document.createElement = function(tagName: string, ...args: any[]) {
      const el = origCreateElement.call(this, tagName, ...args);
      if (typeof tagName === 'string' && tagName.toLowerCase() === 'img') {
        el.style.display = 'inline';
        el.style.verticalAlign = 'baseline';
      }
      return el;
    };
  }

  try {
    const opt: any = {
      margin,
      filename,
      image: { type: 'jpeg' as const, quality: 0.98 },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
      html2canvas: {
        scale,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc: Document) => {
          // 1. Patch getComputedStyle on the cloned document's defaultView/iframe
          if (clonedDoc.defaultView) {
            patchWindowGetComputedStyle(clonedDoc.defaultView);
          }

          // 2. Patch clonedDoc.createElement to ensure dummy images in FontMetrics stay inline
          const origClonedCreateElement = clonedDoc.createElement;
          clonedDoc.createElement = function(tagName: string, ...args: any[]) {
            const el = origClonedCreateElement.call(this, tagName, ...args);
            if (typeof tagName === 'string' && tagName.toLowerCase() === 'img') {
              el.style.display = 'inline';
              el.style.verticalAlign = 'baseline';
            }
            return el;
          };

          // 3. Remove outer shadow from the cloned invoice container so it prints cleanly
          const clonedContainer = clonedDoc.querySelector('[data-invoice-container]') as HTMLElement;
          if (clonedContainer) {
            clonedContainer.style.boxShadow = 'none';
          }

          // 4. Inject an override stylesheet to eliminate OKLCH shadow vars and fix img/table alignment
          const style = clonedDoc.createElement('style');
          style.textContent = `
            *, *::before, *::after {
              --tw-shadow-color: transparent !important;
              --tw-shadow: 0 0 #0000 !important;
              --tw-shadow-colored: 0 0 #0000 !important;
              box-shadow: none !important;
              text-shadow: none !important;
            }
            img {
              display: inline !important;
              vertical-align: baseline !important;
            }
            table {
              border-collapse: collapse !important;
            }
            th, td {
              vertical-align: middle !important;
            }
          `;
          clonedDoc.head.appendChild(style);

          // 5. Ensure all table cells explicitly have vertical-align middle
          const cells = clonedDoc.querySelectorAll('th, td');
          cells.forEach((cell) => {
            (cell as HTMLElement).style.verticalAlign = 'middle';
          });

          // 6. Walk all elements in the cloned document and normalize inline styles
          const allElements = clonedDoc.querySelectorAll('*');
          allElements.forEach((node) => {
            const htmlEl = node as HTMLElement;
            if (htmlEl.style) {
              if (htmlEl.style.boxShadow) htmlEl.style.boxShadow = 'none';
              if (htmlEl.style.textShadow) htmlEl.style.textShadow = 'none';

              const colorProps = [
                'color',
                'backgroundColor',
                'borderColor',
                'borderTopColor',
                'borderBottomColor',
                'borderLeftColor',
                'borderRightColor',
                'outlineColor'
              ] as const;

              colorProps.forEach((prop) => {
                try {
                  const val = htmlEl.style[prop];
                  if (val && typeof val === 'string' && val.includes('oklch')) {
                    htmlEl.style[prop] = convertOklchToRgb(val);
                  }
                } catch {
                  // Ignore
                }
              });
            }
          });
        }
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    await html2pdf().from(element).set(opt).save();
  } finally {
    if (typeof document !== 'undefined') {
      if (origCreateElement) {
        document.createElement = origCreateElement;
      }
      if (baselineFixStyle && baselineFixStyle.parentNode) {
        baselineFixStyle.parentNode.removeChild(baselineFixStyle);
      }
    }
    unpatchGlobal();
  }
}
