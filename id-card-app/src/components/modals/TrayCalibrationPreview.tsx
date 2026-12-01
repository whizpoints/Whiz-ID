import { useEffect, useState } from 'react';
import {
  type CalibrationProfile,
  TRAY_ANCHORS,
  getCalibratedCardBounds,
} from '@/services/calibrationMath';
import { renderCardToCanvas } from '@/services/cardRenderer';
import { useDesignStore } from '@/store/useDesignStore';
import { useDataStore } from '@/store/useDataStore';

interface TrayCalibrationPreviewProps {
  profile: CalibrationProfile;
  title?: string;
}

const SCALE_PX_PER_MM = 1.48; // 210mm -> ~311px, 297mm -> ~440px
const SHEET_W = Math.round(TRAY_ANCHORS.a4WidthMm * SCALE_PX_PER_MM);
const SHEET_H = Math.round(TRAY_ANCHORS.a4HeightMm * SCALE_PX_PER_MM);
const RULER_SIZE = 24;

export function TrayCalibrationPreview({ profile, title }: TrayCalibrationPreviewProps) {
  const nodes = useDesignStore((s) => (s.frontNodes.length > 0 ? s.frontNodes : s.nodes));
  const frontBackground = useDesignStore((s) => s.frontBackground);
  const cardWidth = useDesignStore((s) => s.cardWidth);
  const cardHeight = useDesignStore((s) => s.cardHeight);
  const rows = useDataStore((s) => s.rows);

  const [slot1Img, setSlot1Img] = useState<string | null>(null);
  const [slot2Img, setSlot2Img] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (nodes.length === 0) return;

    const valid = rows.filter((r) => r.status !== 'failed');
    const rec1 = valid[0] || {
      id: 'calib_p1',
      name: 'SAMPLE STUDENT 1',
      admNo: 'ADM-001',
    };
    const rec2 = valid[1] || {
      id: 'calib_p2',
      name: 'SAMPLE STUDENT 2',
      admNo: 'ADM-002',
    };

    Promise.all([
      renderCardToCanvas(nodes, rec1, {
        widthPx: 344,
        heightPx: 216,
        cardWidthMm: cardWidth,
        cardHeightMm: cardHeight,
        cardBackground: frontBackground,
        hideGuides: true,
        highlightUnmatched: false,
      }),
      renderCardToCanvas(nodes, rec2, {
        widthPx: 344,
        heightPx: 216,
        cardWidthMm: cardWidth,
        cardHeightMm: cardHeight,
        cardBackground: frontBackground,
        hideGuides: true,
        highlightUnmatched: false,
      }),
    ])
      .then(([c1, c2]) => {
        if (cancelled) return;
        setSlot1Img(c1.toDataURL('image/jpeg', 0.85));
        setSlot2Img(c2.toDataURL('image/jpeg', 0.85));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [nodes, frontBackground, cardWidth, cardHeight, rows]);

  const { slot1, slot2 } = getCalibratedCardBounds(profile);

  const nom1X = TRAY_ANCHORS.slot1BaseX * SCALE_PX_PER_MM;
  const nom1Y = TRAY_ANCHORS.slot1BaseY * SCALE_PX_PER_MM;
  const nom2X = TRAY_ANCHORS.slot2BaseX * SCALE_PX_PER_MM;
  const nom2Y = TRAY_ANCHORS.slot2BaseY * SCALE_PX_PER_MM;
  const nomW = TRAY_ANCHORS.cardWidthMm * SCALE_PX_PER_MM;
  const nomH = TRAY_ANCHORS.cardHeightMm * SCALE_PX_PER_MM;

  const cal1X = slot1.x * SCALE_PX_PER_MM;
  const cal1Y = slot1.y * SCALE_PX_PER_MM;
  const cal1W = slot1.width * SCALE_PX_PER_MM;
  const cal1H = slot1.height * SCALE_PX_PER_MM;

  const cal2X = slot2.x * SCALE_PX_PER_MM;
  const cal2Y = slot2.y * SCALE_PX_PER_MM;
  const cal2W = slot2.width * SCALE_PX_PER_MM;
  const cal2H = slot2.height * SCALE_PX_PER_MM;

  // Build millimeter tick arrays for Top (0..210mm) and Left (0..297mm) rulers
  const xTicks: number[] = [];
  for (let mm = 0; mm <= 210; mm += 5) xTicks.push(mm);
  const yTicks: number[] = [];
  for (let mm = 0; mm <= 295; mm += 5) yTicks.push(mm);

  return (
    <div className="flex flex-col items-center select-none">
      {title && (
        <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
          {title}
        </div>
      )}

      {/* A4 Frame + Physical Rulers */}
      <div
        className="relative bg-slate-200 border border-slate-300 rounded-lg p-1.5 shadow-inner"
        style={{
          width: SHEET_W + RULER_SIZE + 14,
          height: SHEET_H + RULER_SIZE + 14,
        }}
      >
        {/* Top-Left Corner Unit Badge */}
        <div
          className="absolute top-1.5 left-1.5 bg-slate-800 text-white text-[9px] font-mono font-bold flex items-center justify-center rounded-tl"
          style={{ width: RULER_SIZE, height: RULER_SIZE }}
        >
          mm
        </div>

        {/* Top X Ruler (0..210mm) */}
        <div
          className="absolute top-1.5 bg-white border-b border-slate-300 overflow-hidden"
          style={{ left: 6 + RULER_SIZE, width: SHEET_W, height: RULER_SIZE }}
        >
          {xTicks.map((mm) => {
            const left = mm * SCALE_PX_PER_MM;
            const isMajor = mm % 20 === 0;
            const isMed = mm % 10 === 0;
            return (
              <div key={mm} className="absolute bottom-0" style={{ left }}>
                <div
                  className="bg-slate-500"
                  style={{ width: 1, height: isMajor ? 9 : isMed ? 6 : 3 }}
                />
                {isMajor && mm > 0 && mm < 205 && (
                  <span className="absolute -top-3.5 -translate-x-1/2 text-[8px] font-mono text-slate-600">
                    {mm}
                  </span>
                )}
              </div>
            );
          })}
          {/* Live Slot 1 X Marker on Ruler */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-blue-600"
            style={{ left: cal1X }}
            title={`Slot 1 Left: ${slot1.x.toFixed(1)}mm`}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-blue-400"
            style={{ left: cal1X + cal1W }}
            title={`Slot 1 Right: ${(slot1.x + slot1.width).toFixed(1)}mm`}
          />
        </div>

        {/* Left Y Ruler (0..297mm) */}
        <div
          className="absolute left-1.5 bg-white border-r border-slate-300 overflow-hidden"
          style={{ top: 6 + RULER_SIZE, width: RULER_SIZE, height: SHEET_H }}
        >
          {yTicks.map((mm) => {
            const top = mm * SCALE_PX_PER_MM;
            const isMajor = mm % 20 === 0;
            const isMed = mm % 10 === 0;
            return (
              <div key={mm} className="absolute right-0" style={{ top }}>
                <div
                  className="bg-slate-500"
                  style={{ height: 1, width: isMajor ? 9 : isMed ? 6 : 3 }}
                />
                {isMajor && mm > 0 && mm < 290 && (
                  <span className="absolute right-2.5 -translate-y-1/2 text-[8px] font-mono text-slate-600">
                    {mm}
                  </span>
                )}
              </div>
            );
          })}
          {/* Live Slot 1 & Slot 2 Top Y Markers */}
          <div
            className="absolute left-0 right-0 h-0.5 bg-blue-600"
            style={{ top: cal1Y }}
            title={`Slot 1 Top: ${slot1.y.toFixed(1)}mm`}
          />
          <div
            className="absolute left-0 right-0 h-0.5 bg-emerald-600"
            style={{ top: cal2Y }}
            title={`Slot 2 Top: ${slot2.y.toFixed(1)}mm`}
          />
        </div>

        {/* A4 Canvas Sheet (210 x 297 mm) */}
        <div
          className="absolute bg-white shadow-md overflow-hidden border border-slate-300"
          style={{
            left: 6 + RULER_SIZE,
            top: 6 + RULER_SIZE,
            width: SHEET_W,
            height: SHEET_H,
          }}
        >
          {/* 10mm Alignment Grid */}
          <div
            className="absolute inset-0 pointer-events-none opacity-35"
            style={{
              backgroundImage:
                'linear-gradient(#cbd5e1 1px, transparent 1px), linear-gradient(90deg, #cbd5e1 1px, transparent 1px)',
              backgroundSize: `${10 * SCALE_PX_PER_MM}px ${10 * SCALE_PX_PER_MM}px`,
            }}
          />

          {/* Guide Hairlines from Rulers to Live Slots */}
          <div
            className="absolute top-0 bottom-0 border-l border-dashed border-blue-300 pointer-events-none"
            style={{ left: cal1X }}
          />
          <div
            className="absolute left-0 right-0 border-t border-dashed border-blue-300 pointer-events-none"
            style={{ top: cal1Y }}
          />
          <div
            className="absolute left-0 right-0 border-t border-dashed border-emerald-300 pointer-events-none"
            style={{ top: cal2Y }}
          />

          {/* Nominal Reference Slot 1 (Dashed Slate) */}
          <div
            className="absolute border border-dashed border-slate-400 pointer-events-none"
            style={{ left: nom1X, top: nom1Y, width: nomW, height: nomH }}
          />

          {/* Nominal Reference Slot 2 (Dashed Slate) */}
          <div
            className="absolute border border-dashed border-slate-400 pointer-events-none"
            style={{ left: nom2X, top: nom2Y, width: nomW, height: nomH }}
          />

          {/* Live Calibrated Slot 1 Card */}
          <div
            className="absolute border-2 border-blue-600 bg-blue-50/70 rounded-[3px] overflow-hidden shadow-sm transition-all duration-150 flex flex-col items-center justify-center"
            style={{ left: cal1X, top: cal1Y, width: cal1W, height: cal1H }}
          >
            {slot1Img ? (
              <img src={slot1Img} alt="Slot 1 Card" className="w-full h-full object-fill opacity-90" />
            ) : (
              <div className="text-[9px] font-bold text-blue-700">SLOT 1</div>
            )}
            <span className="absolute bottom-0.5 right-0.5 bg-blue-700/85 text-white text-[8px] font-mono px-1 rounded">
              ({slot1.x.toFixed(1)}, {slot1.y.toFixed(1)})
            </span>
          </div>

          {/* Live Calibrated Slot 2 Card */}
          <div
            className="absolute border-2 border-emerald-600 bg-emerald-50/70 rounded-[3px] overflow-hidden shadow-sm transition-all duration-150 flex flex-col items-center justify-center"
            style={{ left: cal2X, top: cal2Y, width: cal2W, height: cal2H }}
          >
            {slot2Img ? (
              <img src={slot2Img} alt="Slot 2 Card" className="w-full h-full object-fill opacity-90" />
            ) : (
              <div className="text-[9px] font-bold text-emerald-700">SLOT 2</div>
            )}
            <span className="absolute bottom-0.5 right-0.5 bg-emerald-700/85 text-white text-[8px] font-mono px-1 rounded">
              ({slot2.x.toFixed(1)}, {slot2.y.toFixed(1)})
            </span>
          </div>

          {/* 100x100mm Reference Test Square Indicator Bottom */}
          <div
            className="absolute border border-dashed border-rose-400/70 pointer-events-none flex items-end justify-end p-1"
            style={{
              left: 55 * SCALE_PX_PER_MM,
              top: 170 * SCALE_PX_PER_MM,
              width: 100 * (1 + (profile.scaleX || 0) / 100) * SCALE_PX_PER_MM,
              height: 100 * (1 + (profile.scaleY || 0) / 100) * SCALE_PX_PER_MM,
            }}
          >
            <span className="text-[8px] font-mono text-rose-500 font-semibold">100×100mm</span>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-3 mt-2.5 text-[10px] text-slate-500">
        <span className="flex items-center gap-1">
          <span className="w-3 h-2 border border-dashed border-slate-400 inline-block" /> Nominal Tray Anchor
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-2 border-2 border-blue-600 bg-blue-50 inline-block" /> Slot 1 Live
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-2 border-2 border-emerald-600 bg-emerald-50 inline-block" /> Slot 2 Live
        </span>
      </div>
    </div>
  );
}
