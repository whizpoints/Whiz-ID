import { type CalibrationProfile } from '@/services/calibrationMath';
import { TrayCalibrationPreview } from './TrayCalibrationPreview';
import { Ruler, Check, X, Printer } from 'lucide-react';

interface CalibrationPreviewModalProps {
  isOpen: boolean;
  profile: CalibrationProfile | null;
  filename?: string;
  onClose: () => void;
  onImport: (profile: CalibrationProfile) => void;
}

export function CalibrationPreviewModal({
  isOpen,
  profile,
  filename,
  onClose,
  onImport,
}: CalibrationPreviewModalProps) {
  if (!isOpen || !profile) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden text-slate-800 max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <Ruler className="text-blue-600" size={20} />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Calibration Profile Preview — {profile.name}
              </h3>
              <p className="text-[11px] text-slate-500">
                {filename ? `Opened from ${filename}` : 'Inspect card tray coordinates against A4 rulers before applying.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-4">
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 leading-relaxed">
              Visualizing calibrated Slot 1 and Slot 2 card output on physical A4 (210 × 297 mm) tray rulers. Click <strong>Import & Activate</strong> to save these hardware offsets permanently.
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-500 font-medium">Profile Name:</span>
                <span className="font-bold text-slate-900">{profile.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-500 font-medium">Offset X (Left / Right):</span>
                <span className="font-mono font-bold text-slate-900">
                  {profile.offsetX > 0 ? `+${profile.offsetX}` : profile.offsetX} mm
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-500 font-medium">Offset Y (Up / Down):</span>
                <span className="font-mono font-bold text-slate-900">
                  {profile.offsetY > 0 ? `+${profile.offsetY}` : profile.offsetY} mm
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-500 font-medium">Slot 2 Y Correction:</span>
                <span className="font-mono font-bold text-slate-900">
                  {profile.slot2YCorrection > 0 ? `+${profile.slot2YCorrection}` : profile.slot2YCorrection} mm
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200">
                <span className="text-slate-500 font-medium">Scale X / Scale Y:</span>
                <span className="font-mono font-bold text-slate-900">
                  {profile.scaleX} / {profile.scaleY} mm per 100mm
                </span>
              </div>
              <div className="flex justify-between py-1.5 items-center">
                <span className="text-slate-500 font-medium flex items-center gap-1">
                  <Printer size={12} /> Bound Printer:
                </span>
                <span className="font-medium text-slate-800">
                  {profile.preferredPrinter || 'System Default'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <TrayCalibrationPreview profile={profile} title="A4 Physical Tray Preview (mm)" />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onImport(profile)}
            className="px-4 py-2 rounded-lg text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Check size={14} /> Import & Activate Profile
          </button>
        </div>
      </div>
    </div>
  );
}
