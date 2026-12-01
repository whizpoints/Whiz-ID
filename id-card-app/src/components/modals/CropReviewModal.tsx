import { useEffect, useMemo, useRef, useState } from 'react';
import type { StudentRecord } from '@/services/cardRenderer';
import {
  detectFaceRegion,
  calculateIdCardCrop,
  replaceStudioBackdropOffline,
} from '@/services/smartPhotoService';
import { X, ZoomIn, ZoomOut, ArrowUp, ArrowDown, Wand2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';

interface CropReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  rows: StudentRecord[];
  onUpdateAdjustments: (
    rowId: string,
    adjustments: { zoom: number; offsetX: number; offsetY: number }
  ) => void;
  onReplacePhoto: (rowId: string, photoSrc: string) => void;
}

function CropTile({
  record,
  onUpdateAdjustments,
  onReplacePhoto,
}: {
  record: StudentRecord;
  onUpdateAdjustments: (
    rowId: string,
    adjustments: { zoom: number; offsetX: number; offsetY: number }
  ) => void;
  onReplacePhoto: (rowId: string, photoSrc: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState(false);

  const zoom = record.photoAdjustments?.zoom ?? 1;
  const offsetX = record.photoAdjustments?.offsetX ?? 0;
  const offsetY = record.photoAdjustments?.offsetY ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !record.photoSrc) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      if (cancelled) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const faceBox = await detectFaceRegion(img, record.photoSrc || undefined);
      if (cancelled) return;
      const crop = calculateIdCardCrop(
        img.naturalWidth,
        img.naturalHeight,
        canvas.width,
        canvas.height,
        faceBox,
        { zoom, offsetX, offsetY }
      );
      ctx.drawImage(img, crop.sx, crop.sy, crop.sWidth, crop.sHeight, 0, 0, canvas.width, canvas.height);
    };
    img.src = record.photoSrc;
    return () => {
      cancelled = true;
    };
  }, [record.photoSrc, zoom, offsetX, offsetY]);

  const handleBackdrop = async (color: string) => {
    if (!record.photoSrc || busy) return;
    setBusy(true);
    try {
      const updated = await replaceStudioBackdropOffline(record.photoSrc, color);
      onReplacePhoto(record.id, updated);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-col items-center gap-2 shadow-xs">
      <div className="w-28 h-36 rounded-lg overflow-hidden border border-slate-300 bg-white flex items-center justify-center relative">
        <canvas ref={canvasRef} width={168} height={216} className="w-full h-full object-cover" />
        <span className="absolute top-1 right-1 bg-slate-900/70 text-white text-[9px] px-1.5 py-0.5 rounded font-mono">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      <div className="w-full text-center">
        <div className="text-[11px] font-bold text-slate-800 truncate">{record.name || 'Student'}</div>
        <div className="text-[10px] font-mono text-slate-500 truncate">{record.admNo || 'No ADM'}</div>
      </div>

      <div className="flex items-center justify-center gap-1 w-full">
        <button
          type="button"
          title="Zoom Out"
          onClick={() => onUpdateAdjustments(record.id, { zoom: Math.max(0.5, Number((zoom - 0.1).toFixed(2))), offsetX, offsetY })}
          className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700"
        >
          <ZoomOut size={12} />
        </button>
        <button
          type="button"
          title="Zoom In"
          onClick={() => onUpdateAdjustments(record.id, { zoom: Math.min(2.5, Number((zoom + 0.1).toFixed(2))), offsetX, offsetY })}
          className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700"
        >
          <ZoomIn size={12} />
        </button>
        <button
          type="button"
          title="Move Head Up"
          onClick={() => onUpdateAdjustments(record.id, { zoom, offsetX, offsetY: offsetY - 4 })}
          className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700"
        >
          <ArrowUp size={12} />
        </button>
        <button
          type="button"
          title="Move Head Down"
          onClick={() => onUpdateAdjustments(record.id, { zoom, offsetX, offsetY: offsetY + 4 })}
          className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700"
        >
          <ArrowDown size={12} />
        </button>
        <button
          type="button"
          title="Reset Auto Crop"
          onClick={() => onUpdateAdjustments(record.id, { zoom: 1, offsetX: 0, offsetY: 0 })}
          className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-500"
        >
          <RotateCcw size={12} />
        </button>
      </div>

      <div className="flex gap-1 w-full">
        <button
          type="button"
          disabled={busy}
          onClick={() => handleBackdrop('#ffffff')}
          className="flex-1 py-1 text-[10px] font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded flex items-center justify-center gap-1 disabled:opacity-50"
        >
          <Wand2 size={10} /> White
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => handleBackdrop('#93b4f0')}
          className="flex-1 py-1 text-[10px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded flex items-center justify-center gap-1 disabled:opacity-50"
        >
          <Wand2 size={10} /> Blue
        </button>
      </div>
    </div>
  );
}

export function CropReviewModal({
  isOpen,
  onClose,
  rows,
  onUpdateAdjustments,
  onReplacePhoto,
}: CropReviewModalProps) {
  const [page, setPage] = useState(1);
  const withPhotos = useMemo(() => rows.filter((r) => Boolean(r.photoSrc)), [rows]);
  const perPage = 12;
  const totalPages = Math.max(1, Math.ceil(withPhotos.length / perPage));
  const safePage = Math.min(page, totalPages);
  const currentSlice = withPhotos.slice((safePage - 1) * perPage, safePage * perPage);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Offline Auto-Crop QA Contact Sheet ({withPhotos.length} Photos)
            </h3>
            <p className="text-[11px] text-slate-500">
              Quickly verify face framing across students, nudge zoom/headroom, or apply one-click studio backdrops offline.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="font-mono text-[11px]">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {currentSlice.length === 0 ? (
            <div className="col-span-full py-16 text-center text-xs text-slate-400">
              No student photos matched in this batch yet. Match photos first to review auto-cropping.
            </div>
          ) : (
            currentSlice.map((rec) => (
              <CropTile
                key={rec.id}
                record={rec}
                onUpdateAdjustments={onUpdateAdjustments}
                onReplacePhoto={onReplacePhoto}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
