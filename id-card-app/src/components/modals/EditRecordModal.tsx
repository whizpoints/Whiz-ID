import { useState, useRef, useEffect } from 'react';
import type { StudentRecord } from '@/services/cardRenderer';
import {
  calculateIdCardCrop,
  detectFaceRegion,
  replaceStudioBackdropOffline,
  type BoundingBox,
} from '@/services/smartPhotoService';
import { ZoomIn, Move, Upload, Check, X, Wand2 } from 'lucide-react';

interface EditRecordModalProps {
  record: StudentRecord;
  columns: string[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedRecord: Partial<StudentRecord>) => void;
}

export function EditRecordModal({
  record,
  columns,
  isOpen,
  onClose,
  onSave,
}: EditRecordModalProps) {
  const [formData, setFormData] = useState<Record<string, any>>({ ...record });
  const [photoSrc, setPhotoSrc] = useState<string | null>(record.photoSrc || null);
  const [zoom, setZoom] = useState<number>(record.photoAdjustments?.zoom ?? 1.0);
  const [offsetX, setOffsetX] = useState<number>(record.photoAdjustments?.offsetX ?? 0);
  const [offsetY, setOffsetY] = useState<number>(record.photoAdjustments?.offsetY ?? 0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [faceBox, setFaceBox] = useState<BoundingBox | null>(null);
  const [isProcessingBg, setIsProcessingBg] = useState(false);

  const handleReplaceBackdrop = async (colorHex: string) => {
    if (!photoSrc || isProcessingBg) return;
    setIsProcessingBg(true);
    try {
      const updated = await replaceStudioBackdropOffline(photoSrc, colorHex);
      setPhotoSrc(updated);
    } catch (err) {
      console.warn('Backdrop replacement failed:', err);
    } finally {
      setIsProcessingBg(false);
    }
  };

  useEffect(() => {
    let isCurrent = true;
    if (!photoSrc) {
      Promise.resolve().then(() => {
        if (isCurrent) setFaceBox(null);
      });
      return () => {
        isCurrent = false;
      };
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      if (!isCurrent) return;
      setLoadedImg(img);
      try {
        const detected = await detectFaceRegion(img, photoSrc);
        if (isCurrent) setFaceBox(detected);
      } catch {
        if (isCurrent) setFaceBox(null);
      }
    };
    img.src = photoSrc;
    return () => {
      isCurrent = false;
    };
  }, [photoSrc]);

  const activeImage = photoSrc ? loadedImg : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    const crop = calculateIdCardCrop(
      activeImage.naturalWidth,
      activeImage.naturalHeight,
      w,
      h,
      faceBox,
      { zoom, offsetX, offsetY }
    );

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
      activeImage,
      crop.sx,
      crop.sy,
      crop.sWidth,
      crop.sHeight,
      crop.dx,
      crop.dy,
      crop.dWidth,
      crop.dHeight
    );
  }, [activeImage, zoom, offsetX, offsetY, faceBox]);

  if (!isOpen) return null;

  const handleFieldChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handlePhotoReplace = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      setPhotoSrc(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCommit = () => {
    onSave({
      ...formData,
      photoSrc,
      photoAdjustments: {
        zoom,
        offsetX,
        offsetY,
      },
      status: photoSrc ? 'valid' : 'failed',
      failureReason: photoSrc ? undefined : 'Missing Photo',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-800">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-900">Edit Student Record & Photo</h3>
            <p className="text-xs text-slate-500">
              Adjust data fields and fine-tune photo framing (zoom, X/Y offsets).
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 bg-white">
          {/* Left: Text Data Fields */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Student Information
            </h4>
            {columns.map((col) => (
              <div key={col}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{col}</label>
                <input
                  type="text"
                  value={formData[col] != null ? String(formData[col]) : ''}
                  onChange={(e) => handleFieldChange(col, e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-blue-500 shadow-xs"
                />
              </div>
            ))}
          </div>

          {/* Right: Photo & Framing Adjustments */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Photo Framing & Adjustments
            </h4>

            {/* Photo Preview Box with real-time canvas crop preview */}
            <div className="relative w-40 h-52 mx-auto bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden flex items-center justify-center shadow-inner">
              {photoSrc ? (
                <canvas
                  ref={canvasRef}
                  width={320}
                  height={416}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center text-xs text-slate-400 p-4">
                  No photo linked for this student
                </div>
              )}
            </div>

            {/* Photo Action Buttons */}
            <div className="flex flex-wrap justify-center gap-1.5">
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={handlePhotoReplace}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors border border-slate-200 shadow-xs"
              >
                <Upload size={13} /> Replace Photo
              </button>
              {photoSrc && (
                <>
                  <button
                    type="button"
                    disabled={isProcessingBg}
                    onClick={() => handleReplaceBackdrop('#ffffff')}
                    title="Offline studio white backdrop cleanup"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors border border-slate-200 shadow-xs disabled:opacity-50"
                  >
                    <Wand2 size={12} className="text-blue-600" /> White BG
                  </button>
                  <button
                    type="button"
                    disabled={isProcessingBg}
                    onClick={() => handleReplaceBackdrop('#93b4f0')}
                    title="Offline passport blue backdrop cleanup"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition-colors border border-blue-200 shadow-xs disabled:opacity-50"
                  >
                    <Wand2 size={12} /> Blue BG
                  </button>
                </>
              )}
            </div>

            {/* Adjustment Sliders */}
            <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <div className="flex justify-between text-[11px] text-slate-600 font-medium mb-1">
                  <span className="flex items-center gap-1">
                    <ZoomIn size={12} className="text-blue-600" /> Photo Zoom:
                  </span>
                  <span className="font-mono font-bold text-slate-800">{Math.round(zoom * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="3.0"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-blue-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-600 font-medium mb-1">
                  <span className="flex items-center gap-1">
                    <Move size={12} className="text-blue-600" /> Horizontal Offset (X):
                  </span>
                  <span className="font-mono font-bold text-slate-800">{offsetX > 0 ? `+${offsetX}%` : `${offsetX}%`}</span>
                </div>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  step="1"
                  value={offsetX}
                  onChange={(e) => setOffsetX(parseInt(e.target.value, 10))}
                  className="w-full accent-blue-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-600 font-medium mb-1">
                  <span className="flex items-center gap-1">
                    <Move size={12} className="text-blue-600" /> Vertical Offset (Y):
                  </span>
                  <span className="font-mono font-bold text-slate-800">{offsetY > 0 ? `+${offsetY}%` : `${offsetY}%`}</span>
                </div>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  step="1"
                  value={offsetY}
                  onChange={(e) => setOffsetY(parseInt(e.target.value, 10))}
                  className="w-full accent-blue-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setZoom(1.0);
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                className="text-[10px] text-blue-600 hover:text-blue-700 font-medium underline mt-1"
              >
                Reset Framing
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleCommit}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors shadow-sm"
          >
            <Check size={14} /> Commit Changes
          </button>
        </div>
      </div>
    </div>
  );
}
