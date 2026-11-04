import { useRef, useEffect } from 'react';

const PIXELS_PER_MM = 4;
export const RULER_THICKNESS = 24; // Width/height of the ruler bars in px

interface RulersProps {
  stageWidth: number;
  stageHeight: number;
  localPos: { x: number; y: number };
  localScale: number;
  cardWidthMm: number;
  cardHeightMm: number;
  mousePos: { x: number; y: number } | null;
  onStartDragGuideline: (orientation: 'horizontal' | 'vertical', clientPos: { clientX: number; clientY: number }) => void;
}

export function Rulers({
  stageWidth,
  stageHeight,
  localPos,
  localScale,
  cardWidthMm,
  cardHeightMm,
  mousePos,
  onStartDragGuideline,
}: RulersProps) {
  const topCanvasRef = useRef<HTMLCanvasElement>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement>(null);

  const pxPerMm = PIXELS_PER_MM * localScale;

  // Render Horizontal (Top) Ruler
  useEffect(() => {
    const canvas = topCanvasRef.current;
    if (!canvas || stageWidth <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = stageWidth * dpr;
    canvas.height = RULER_THICKNESS * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, stageWidth, RULER_THICKNESS);

    // 1. Base background (pasteboard outside card)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, stageWidth, RULER_THICKNESS);

    // 2. Active Card Width Highlight (from 0 to cardWidthMm)
    const cardStartPx = localPos.x;
    const cardEndPx = localPos.x + cardWidthMm * pxPerMm;

    if (cardEndPx > 0 && cardStartPx < stageWidth) {
      const highlightStart = Math.max(0, cardStartPx);
      const highlightEnd = Math.min(stageWidth, cardEndPx);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(highlightStart, 0, highlightEnd - highlightStart, RULER_THICKNESS);
    }

    // 3. Ruler border bottom
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, RULER_THICKNESS - 0.5);
    ctx.lineTo(stageWidth, RULER_THICKNESS - 0.5);
    ctx.stroke();

    // 4. Determine tick step based on zoom scale
    // 1 mm is pxPerMm pixels.
    // When pxPerMm >= 10, show every 1mm tick.
    // When pxPerMm >= 3.5, show 1mm minor, 5mm medium, 10mm major.
    // When pxPerMm < 3.5, show 5mm minor, 10mm major.
    const show1mmTicks = pxPerMm >= 3.5;
    const showSub1mmTicks = pxPerMm >= 18;

    // Range of visible millimeters
    const minVisibleMm = Math.floor((0 - localPos.x) / pxPerMm) - 2;
    const maxVisibleMm = Math.ceil((stageWidth - localPos.x) / pxPerMm) + 2;

    ctx.fillStyle = '#475569';
    ctx.font = '9px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let mm = minVisibleMm; mm <= maxVisibleMm; mm++) {
      const px = Math.round(localPos.x + mm * pxPerMm) + 0.5;
      if (px < -10 || px > stageWidth + 10) continue;

      const is10mm = mm % 10 === 0;
      const is5mm = mm % 5 === 0;

      if (is10mm) {
        // Major 10mm (1 cm) tick
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, RULER_THICKNESS - 11);
        ctx.lineTo(px, RULER_THICKNESS);
        ctx.stroke();

        // Label in cm (e.g. 0, 1, 2, ... 8, 9, 10)
        const cm = mm / 10;
        const text = cm === 0 ? '0' : `${cm}`;
        ctx.fillText(text, px + 2, 2);
      } else if (is5mm) {
        // Medium 5mm tick
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, RULER_THICKNESS - 7);
        ctx.lineTo(px, RULER_THICKNESS);
        ctx.stroke();
      } else if (show1mmTicks) {
        // Minor 1mm tick
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, RULER_THICKNESS - 4);
        ctx.lineTo(px, RULER_THICKNESS);
        ctx.stroke();
      }

      if (showSub1mmTicks && mm < maxVisibleMm) {
        // 0.5mm tick when zoomed in deeply
        const halfPx = Math.round(localPos.x + (mm + 0.5) * pxPerMm) + 0.5;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(halfPx, RULER_THICKNESS - 2.5);
        ctx.lineTo(halfPx, RULER_THICKNESS);
        ctx.stroke();
      }
    }

    // 5. Mouse cursor position indicator
    if (mousePos && mousePos.x >= 0 && mousePos.x <= stageWidth) {
      const mx = Math.round(mousePos.x) + 0.5;
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, RULER_THICKNESS);
      ctx.stroke();

      // Top indicator triangle
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(mx - 3, 0);
      ctx.lineTo(mx + 3, 0);
      ctx.lineTo(mx, 4);
      ctx.closePath();
      ctx.fill();
    }
  }, [stageWidth, localPos.x, pxPerMm, cardWidthMm, mousePos]);

  // Render Vertical (Left) Ruler
  useEffect(() => {
    const canvas = leftCanvasRef.current;
    if (!canvas || stageHeight <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = RULER_THICKNESS * dpr;
    canvas.height = stageHeight * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, RULER_THICKNESS, stageHeight);

    // 1. Base background
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, RULER_THICKNESS, stageHeight);

    // 2. Active Card Height Highlight (from 0 to cardHeightMm)
    const cardStartPy = localPos.y;
    const cardEndPy = localPos.y + cardHeightMm * pxPerMm;

    if (cardEndPy > 0 && cardStartPy < stageHeight) {
      const highlightStart = Math.max(0, cardStartPy);
      const highlightEnd = Math.min(stageHeight, cardEndPy);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, highlightStart, RULER_THICKNESS, highlightEnd - highlightStart);
    }

    // 3. Ruler border right
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(RULER_THICKNESS - 0.5, 0);
    ctx.lineTo(RULER_THICKNESS - 0.5, stageHeight);
    ctx.stroke();

    // 4. Tick step
    const show1mmTicks = pxPerMm >= 3.5;
    const showSub1mmTicks = pxPerMm >= 18;

    const minVisibleMm = Math.floor((0 - localPos.y) / pxPerMm) - 2;
    const maxVisibleMm = Math.ceil((stageHeight - localPos.y) / pxPerMm) + 2;

    ctx.fillStyle = '#475569';
    ctx.font = '9px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let mm = minVisibleMm; mm <= maxVisibleMm; mm++) {
      const py = Math.round(localPos.y + mm * pxPerMm) + 0.5;
      if (py < -10 || py > stageHeight + 10) continue;

      const is10mm = mm % 10 === 0;
      const is5mm = mm % 5 === 0;

      if (is10mm) {
        // Major 10mm (1 cm) tick
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(RULER_THICKNESS - 11, py);
        ctx.lineTo(RULER_THICKNESS, py);
        ctx.stroke();

        // Label in cm
        const cm = mm / 10;
        const text = cm === 0 ? '0' : `${cm}`;
        ctx.fillText(text, 2, py + 2);
      } else if (is5mm) {
        // Medium 5mm tick
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(RULER_THICKNESS - 7, py);
        ctx.lineTo(RULER_THICKNESS, py);
        ctx.stroke();
      } else if (show1mmTicks) {
        // Minor 1mm tick
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(RULER_THICKNESS - 4, py);
        ctx.lineTo(RULER_THICKNESS, py);
        ctx.stroke();
      }

      if (showSub1mmTicks && mm < maxVisibleMm) {
        const halfPy = Math.round(localPos.y + (mm + 0.5) * pxPerMm) + 0.5;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(RULER_THICKNESS - 2.5, halfPy);
        ctx.lineTo(RULER_THICKNESS, halfPy);
        ctx.stroke();
      }
    }

    // 5. Mouse cursor indicator
    if (mousePos && mousePos.y >= 0 && mousePos.y <= stageHeight) {
      const my = Math.round(mousePos.y) + 0.5;
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, my);
      ctx.lineTo(RULER_THICKNESS, my);
      ctx.stroke();

      // Left indicator triangle
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(0, my - 3);
      ctx.lineTo(0, my + 3);
      ctx.lineTo(4, my);
      ctx.closePath();
      ctx.fill();
    }
  }, [stageHeight, localPos.y, pxPerMm, cardHeightMm, mousePos]);

  return (
    <>
      {/* Top-Left Corner Box with Unit Label */}
      <div
        className="absolute top-0 left-0 bg-slate-50 border-r border-b border-slate-200 z-30 flex items-center justify-center select-none"
        style={{ width: RULER_THICKNESS, height: RULER_THICKNESS }}
        title="Ruler unit: Centimeters (cm) with Millimeter (mm) marks"
      >
        <span className="text-[9px] font-bold text-slate-500 font-mono tracking-tighter">cm</span>
      </div>

      {/* Top Horizontal Ruler */}
      <canvas
        ref={topCanvasRef}
        className="absolute top-0 z-20 cursor-ns-resize select-none"
        style={{
          left: RULER_THICKNESS,
          width: stageWidth,
          height: RULER_THICKNESS,
        }}
        title="Click and drag down to pull a Horizontal Guideline onto the card"
        onMouseDown={(e) => {
          onStartDragGuideline('horizontal', { clientX: e.clientX, clientY: e.clientY });
        }}
      />

      {/* Left Vertical Ruler */}
      <canvas
        ref={leftCanvasRef}
        className="absolute left-0 z-20 cursor-ew-resize select-none"
        style={{
          top: RULER_THICKNESS,
          width: RULER_THICKNESS,
          height: stageHeight,
        }}
        title="Click and drag right to pull a Vertical Guideline onto the card"
        onMouseDown={(e) => {
          onStartDragGuideline('vertical', { clientX: e.clientX, clientY: e.clientY });
        }}
      />
    </>
  );
}
