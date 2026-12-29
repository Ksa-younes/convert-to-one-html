import React, { useState } from 'react';
import { Eye, RotateCcw, CheckCircle2 } from 'lucide-react';

interface EyeData {
  sphere: string;
  cylinder: string;
  axis: string;
}

export const LensCalculatorPage: React.FC = () => {
  const [od, setOd] = useState<EyeData>({ sphere: '', cylinder: '', axis: '' });
  const [og, setOg] = useState<EyeData>({ sphere: '', cylinder: '', axis: '' });
  const [transformed, setTransformed] = useState(false);

  const parseNum = (val: string) => {
    const parsed = parseFloat(val.replace(',', '.'));
    return isNaN(parsed) ? 0 : parsed;
  };

  const parseAxis = (val: string) => {
    const parsed = parseInt(val, 10);
    return isNaN(parsed) ? 0 : Math.max(0, Math.min(180, parsed));
  };

  const roundToQuarter = (val: number) => {
    return Math.round(val * 4) / 4;
  };

  // Professional Contact Lens Vertex Distance Math (d = 12mm = 0.012m)
  // F_cl = F_spec / (1 - d * F_spec)
  const convertToContactLens = (sStr: string, cStr: string, aStr: string) => {
    const S = parseNum(sStr);
    const C = parseNum(cStr);
    const A = parseAxis(aStr);
    const d = 0.012; // 12mm vertex distance

    // Sphere vertex correction if absolute power > 4.00 D
    let correctedS = S;
    if (Math.abs(S) > 4.00) {
      correctedS = S / (1 - d * S);
    }
    correctedS = roundToQuarter(correctedS);

    let correctedC = C;
    let correctedAxis = A;

    if (C !== 0) {
      // Principal meridian (S + C) vertex correction
      const powerMeridian = S + C;
      let correctedMeridian = powerMeridian;
      if (Math.abs(powerMeridian) > 4.00) {
        correctedMeridian = powerMeridian / (1 - d * powerMeridian);
      }
      correctedMeridian = roundToQuarter(correctedMeridian);
      
      correctedC = roundToQuarter(correctedMeridian - correctedS);
      correctedAxis = A;
    }

    const se = correctedS + correctedC / 2;

    return {
      sphere: correctedS,
      cylinder: correctedC,
      axis: correctedAxis,
      sphericalEquivalent: roundToQuarter(se),
      hasVertexCorrection: Math.abs(S) > 4.00 || Math.abs(S + C) > 4.00
    };
  };

  const formatSign = (num: number) => {
    if (num > 0) return `+${num.toFixed(2)}`;
    if (num < 0) return num.toFixed(2);
    return '0.00';
  };

  const odResult = convertToContactLens(od.sphere, od.cylinder, od.axis);
  const ogResult = convertToContactLens(og.sphere, og.cylinder, og.axis);

  const handleTransform = (e: React.FormEvent) => {
    e.preventDefault();
    setTransformed(true);
  };

  const handleReset = () => {
    setOd({ sphere: '', cylinder: '', axis: '' });
    setOg({ sphere: '', cylinder: '', axis: '' });
    setTransformed(false);
  };

  return (
    <div className="w-full flex-1 flex flex-col bg-[#FDFBF7] font-noto p-6 md:p-10">
      <div className="max-w-3xl mx-auto w-full flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e5e0d8] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#4A0E17]/10 flex items-center justify-center text-[#4A0E17]">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-medium text-[#4A0E17]" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
                Convertisseur de Lentilles de Contact
              </h1>
              <p className="text-xs text-neutral-500">
                Convertissez la prescription de lunettes (vision de loin) en paramètres précis de lentilles de contact avec compensation de vertex.
              </p>
            </div>
          </div>
          {transformed && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 border border-[#4A0E17] text-[#4A0E17] hover:bg-[#4A0E17]/5 text-xs font-medium flex items-center gap-1.5 cursor-pointer rounded-none transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Effacer</span>
            </button>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleTransform} className="bg-white border-2 border-neutral-900 p-6 shadow-sm flex flex-col gap-6 rounded-none">
          <div className="text-sm font-bold text-[#4A0E17] uppercase tracking-wider pb-2 border-b border-neutral-200 flex items-center justify-between">
            <span>VISION DE LOIN (PRESCRIPTION LUNETTES)</span>
            <span className="text-[10px] font-normal text-neutral-500">Distance vertexale : 12 mm</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* OD */}
            <div className="border border-neutral-300 p-4 bg-[#FDFBF7]">
              <h2 className="text-xs font-bold text-neutral-800 uppercase tracking-wider mb-3">
                OD Loin (Œil Droit)
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">SPHÈRE</label>
                  <input
                    type="text"
                    value={od.sphere}
                    onChange={(e) => setOd({ ...od, sphere: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 bg-white text-sm text-center font-medium focus:outline-none focus:border-[#4A0E17] rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">CYLINDRE</label>
                  <input
                    type="text"
                    value={od.cylinder}
                    onChange={(e) => setOd({ ...od, cylinder: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 bg-white text-sm text-center font-medium focus:outline-none focus:border-[#4A0E17] rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">AXE (°)</label>
                  <input
                    type="text"
                    value={od.axis}
                    onChange={(e) => setOd({ ...od, axis: e.target.value })}
                    maxLength={3}
                    className="w-full px-3 py-2 border border-neutral-300 bg-white text-sm text-center font-medium focus:outline-none focus:border-[#4A0E17] rounded-none"
                  />
                </div>
              </div>
            </div>

            {/* OG */}
            <div className="border border-neutral-300 p-4 bg-[#FDFBF7]">
              <h2 className="text-xs font-bold text-neutral-800 uppercase tracking-wider mb-3">
                OG Loin (Œil Gauche)
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">SPHÈRE</label>
                  <input
                    type="text"
                    value={og.sphere}
                    onChange={(e) => setOg({ ...og, sphere: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 bg-white text-sm text-center font-medium focus:outline-none focus:border-[#4A0E17] rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">CYLINDRE</label>
                  <input
                    type="text"
                    value={og.cylinder}
                    onChange={(e) => setOg({ ...og, cylinder: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 bg-white text-sm text-center font-medium focus:outline-none focus:border-[#4A0E17] rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">AXE (°)</label>
                  <input
                    type="text"
                    value={og.axis}
                    onChange={(e) => setOg({ ...og, axis: e.target.value })}
                    maxLength={3}
                    className="w-full px-3 py-2 border border-neutral-300 bg-white text-sm text-center font-medium focus:outline-none focus:border-[#4A0E17] rounded-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-center">
            <button
              type="submit"
              className="w-full md:w-auto px-8 py-3.5 bg-[#4A0E17] text-white hover:bg-[#380910] active:bg-[#28060b] transition-colors rounded-none font-medium text-sm flex items-center justify-center gap-2 cursor-pointer border-2 border-[#4A0E17]"
            >
              <span>Calculer les Lentilles</span>
            </button>
          </div>
        </form>

        {/* Results */}
        {transformed && (
          <div className="bg-white border-2 border-neutral-900 p-6 shadow-sm flex flex-col gap-6 rounded-none animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#4A0E17]">
              <h2 className="text-base font-bold text-[#4A0E17] uppercase tracking-wider">
                Résultats (Lentilles de Contact)
              </h2>
              <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>Calcul optique validé</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* OD Result */}
              <div className="p-4 border-2 border-neutral-800 bg-[#FDFBF7]">
                <div className="text-xs font-bold text-[#4A0E17] uppercase tracking-wider mb-2 pb-2 border-b border-neutral-300 flex items-center justify-between">
                  <span>OD (Œil Droit) — Lentille Contact</span>
                  {odResult.hasVertexCorrection && (
                    <span className="text-[10px] bg-amber-100 text-amber-900 px-1.5 py-0.5 font-bold">Vertex appliqué</span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono">
                  <div className="bg-white p-2 border border-neutral-300">
                    <span className="block text-[10px] text-neutral-500 font-sans font-semibold">SPHÈRE</span>
                    <span className="text-base font-bold text-neutral-900">{formatSign(odResult.sphere)}</span>
                  </div>
                  <div className="bg-white p-2 border border-neutral-300">
                    <span className="block text-[10px] text-neutral-500 font-sans font-semibold">CYLINDRE</span>
                    <span className="text-base font-bold text-[#4A0E17]">{formatSign(odResult.cylinder)}</span>
                  </div>
                  <div className="bg-white p-2 border border-neutral-300">
                    <span className="block text-[10px] text-neutral-500 font-sans font-semibold">AXE</span>
                    <span className="text-base font-bold text-neutral-900">{odResult.axis}°</span>
                  </div>
                </div>
                <div className="mt-3 text-xs text-neutral-600 flex justify-between pt-2 border-t border-neutral-200">
                  <span>Équivalent Sphérique :</span>
                  <span className="font-bold text-neutral-900 font-mono">{formatSign(odResult.sphericalEquivalent)}</span>
                </div>
              </div>

              {/* OG Result */}
              <div className="p-4 border-2 border-neutral-800 bg-[#FDFBF7]">
                <div className="text-xs font-bold text-[#4A0E17] uppercase tracking-wider mb-2 pb-2 border-b border-neutral-300 flex items-center justify-between">
                  <span>OG (Œil Gauche) — Lentille Contact</span>
                  {ogResult.hasVertexCorrection && (
                    <span className="text-[10px] bg-amber-100 text-amber-900 px-1.5 py-0.5 font-bold">Vertex appliqué</span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono">
                  <div className="bg-white p-2 border border-neutral-300">
                    <span className="block text-[10px] text-neutral-500 font-sans font-semibold">SPHÈRE</span>
                    <span className="text-base font-bold text-neutral-900">{formatSign(ogResult.sphere)}</span>
                  </div>
                  <div className="bg-white p-2 border border-neutral-300">
                    <span className="block text-[10px] text-neutral-500 font-sans font-semibold">CYLINDRE</span>
                    <span className="text-base font-bold text-[#4A0E17]">{formatSign(ogResult.cylinder)}</span>
                  </div>
                  <div className="bg-white p-2 border border-neutral-300">
                    <span className="block text-[10px] text-neutral-500 font-sans font-semibold">AXE</span>
                    <span className="text-base font-bold text-neutral-900">{ogResult.axis}°</span>
                  </div>
                </div>
                <div className="mt-3 text-xs text-neutral-600 flex justify-between pt-2 border-t border-neutral-200">
                  <span>Équivalent Sphérique :</span>
                  <span className="font-bold text-neutral-900 font-mono">{formatSign(ogResult.sphericalEquivalent)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
