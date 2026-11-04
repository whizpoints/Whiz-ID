import { useState } from 'react';
import {
  type CalibrationProfile,
  type CalibrationWizardMeasurements,
  calculateCalibrationFromWizard,
  TRAY_ANCHORS,
  generateCalibrationTestSheetPdf,
} from '@/services/calibrationMath';
import { Ruler, Check, X, Printer, ArrowRight, RefreshCw } from 'lucide-react';
import { PrintingProgressModal } from '@/components/modals/PrintingProgressModal';
import {
  preparePdfDocument,
  openPdfDocument,
  triggerDirectPrint,
  type DocumentOutputResult,
} from '@/services/printDocumentService';
import { useDesignStore } from '@/store/useDesignStore';
import { useDataStore } from '@/store/useDataStore';

interface CalibrationWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeProfile: CalibrationProfile;
  onSaveProfile: (updatedProfile: CalibrationProfile) => void;
}

export function CalibrationWizardModal({
  isOpen,
  onClose,
  activeProfile,
  onSaveProfile,
}: CalibrationWizardModalProps) {
  const [step, setStep] = useState<1 | 2>(1);

  // Measurement inputs (defaults set to ideal nominal values)
  const [measuredSlot1X, setMeasuredSlot1X] = useState<number>(TRAY_ANCHORS.slot1BaseX);
  const [measuredSlot1Y, setMeasuredSlot1Y] = useState<number>(TRAY_ANCHORS.slot1BaseY);
  const [measuredWidth100, setMeasuredWidth100] = useState<number>(100);
  const [measuredHeight100, setMeasuredHeight100] = useState<number>(100);
  const [measuredSlot2Y, setMeasuredSlot2Y] = useState<number>(TRAY_ANCHORS.slot2BaseY);

  const [calculatedProfile, setCalculatedProfile] = useState<CalibrationProfile | null>(null);
  const [isExportingTestSheet, setIsExportingTestSheet] = useState(false);
  const [docResult, setDocResult] = useState<DocumentOutputResult | null>(null);

  const [printModalState, setPrintModalState] = useState<{
    isOpen: boolean;
    statusMessage: string;
    isCompleted: boolean;
    savedFilename?: string;
  }>({
    isOpen: false,
    statusMessage: '',
    isCompleted: false,
  });

  const handleOpenPdfDocument = () => {
    if (docResult) {
      openPdfDocument(docResult);
    }
  };

  const handlePrintDirect = () => {
    if (docResult) {
      triggerDirectPrint(docResult);
    }
  };

  const handlePrintTestSheet = async () => {
    try {
      setIsExportingTestSheet(true);
      setPrintModalState({
        isOpen: true,
        statusMessage: 'WhizPoint ID is rendering high-resolution 300 DPI cards and registration marks...',
        isCompleted: false,
      });

      // Retrieve store nodes and records if available
      const nodes = useDesignStore.getState().nodes;
      const templateName = useDesignStore.getState().templateName;
      const activeBatch = useDataStore.getState().batches.find((b) => b.id === useDataStore.getState().activeBatchId);
      const validRows = useDataStore.getState().rows.filter((r) => r.status !== 'failed');

      const { doc, printHtml } = await generateCalibrationTestSheetPdf({
        profile: activeProfile,
        nodes,
        templateName,
        batchName: activeBatch?.name,
        slot1Record: validRows[0],
        slot2Record: validRows[1],
      });

      const filename = `WhizPoint_Calibration_${activeProfile.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;

      setPrintModalState((prev) => ({
        ...prev,
        statusMessage: `WhizPoint ID is compiling calibration document: ${filename}...`,
      }));

      const result = await preparePdfDocument(doc, filename, printHtml);
      setDocResult(result);

      // In browser fallback mode, also prompt save
      if (!result.isElectron) {
        doc.save(filename);
      }

      setPrintModalState((prev) => ({
        ...prev,
        isCompleted: true,
        statusMessage: 'WhizPoint ID calibration test sheet ready for physical Epson DVD tray measurement!',
        savedFilename: filename,
      }));
    } catch (err) {
      console.error('Error generating calibration test sheet:', err);
      alert('Failed to generate calibration test sheet.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExportingTestSheet(false);
    }
  };

  const handleCalculate = () => {
    const measurements: CalibrationWizardMeasurements = {
      measuredSlot1X,
      measuredSlot1Y,
      measuredWidth100,
      measuredHeight100,
      measuredSlot2Y,
    };

    const result = calculateCalibrationFromWizard(measurements, activeProfile);
    setCalculatedProfile(result);
    setStep(2);
  };

  const handleApplyAndSave = () => {
    if (calculatedProfile) {
      onSaveProfile(calculatedProfile);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-xl flex flex-col overflow-hidden text-slate-800">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-2.5">
            <Ruler className="text-blue-600" size={20} />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Printer Calibration Wizard</h3>
              <p className="text-[11px] text-slate-500">
                Measure test sheet print deviations to automatically calculate hardware offsets.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg">
            <X size={18} />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="bg-slate-50 px-6 py-2 border-b border-slate-200 flex items-center gap-4 text-xs">
          <span
            className={`font-bold ${step === 1 ? 'text-blue-600' : 'text-slate-500'}`}
          >
            1. Enter Measurements
          </span>
          <span className="text-slate-400">→</span>
          <span
            className={`font-bold ${step === 2 ? 'text-blue-600' : 'text-slate-400'}`}
          >
            2. Review & Apply
          </span>
        </div>

        {/* Step 1: Measurements */}
        {step === 1 && (
          <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh] bg-white">
            <div className="p-3.5 bg-blue-50 rounded-xl border border-blue-200 flex items-center justify-between shadow-xs">
              <div>
                <div className="text-xs font-bold text-slate-800">Haven't printed a test sheet yet?</div>
                <div className="text-[11px] text-slate-500">Print the 100x100mm calibration squares on A4.</div>
              </div>
              <button
                type="button"
                onClick={handlePrintTestSheet}
                disabled={isExportingTestSheet}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-700 font-semibold border border-slate-200 shadow-xs"
              >
                {isExportingTestSheet ? <RefreshCw size={13} className="animate-spin" /> : <Printer size={13} />}
                {isExportingTestSheet ? 'Generating...' : 'Print Test Sheet'}
              </button>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Slot 1 (Top Card) Measurements
              </h4>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Left Margin to Slot 1 (mm):
                    <span className="text-slate-400 block text-[10px]">Expected: 31.8 mm</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={measuredSlot1X}
                    onChange={(e) => setMeasuredSlot1X(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Top Margin to Slot 1 (mm):
                    <span className="text-slate-400 block text-[10px]">Expected: 12.3 mm</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={measuredSlot1Y}
                    onChange={(e) => setMeasuredSlot1Y(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                  />
                </div>
              </div>

              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider pt-2">
                100mm Calibration Square Dimensions
              </h4>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Measured Width (mm):
                    <span className="text-slate-400 block text-[10px]">Expected: 100.0 mm</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={measuredWidth100}
                    onChange={(e) => setMeasuredWidth100(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    Measured Height (mm):
                    <span className="text-slate-400 block text-[10px]">Expected: 100.0 mm</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={measuredHeight100}
                    onChange={(e) => setMeasuredHeight100(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                  />
                </div>
              </div>

              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider pt-2">
                Slot 2 (Bottom Card) Position
              </h4>

              <div className="text-xs">
                <label className="block text-slate-600 font-medium mb-1">
                  Top Margin to Slot 2 (mm):
                  <span className="text-slate-400 block text-[10px]">Expected: 97.8 mm</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={measuredSlot2Y}
                  onChange={(e) => setMeasuredSlot2Y(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Calculated Results */}
        {step === 2 && calculatedProfile && (
          <div className="p-6 space-y-4 text-xs bg-white">
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-700 font-medium">
              The Wizard has calculated optimal calibration offsets based on your real-world measurements.
            </div>

            <div className="space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Offset X (Left/Right Shift):</span>
                <span className="font-mono font-bold text-slate-800">
                  {calculatedProfile.offsetX > 0 ? `+${calculatedProfile.offsetX}` : calculatedProfile.offsetX} mm
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Offset Y (Up/Down Shift):</span>
                <span className="font-mono font-bold text-slate-800">
                  {calculatedProfile.offsetY > 0 ? `+${calculatedProfile.offsetY}` : calculatedProfile.offsetY} mm
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Slot 2 Y Correction (Bottom Card):</span>
                <span className="font-mono font-bold text-slate-800">
                  {calculatedProfile.slot2YCorrection > 0 ? `+${calculatedProfile.slot2YCorrection}` : calculatedProfile.slot2YCorrection} mm
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Scale X (Width Error Correction):</span>
                <span className="font-mono font-bold text-slate-800">
                  {calculatedProfile.scaleX > 0 ? `+${calculatedProfile.scaleX}` : calculatedProfile.scaleX} mm / 100mm
                </span>
              </div>

              <div className="flex justify-between py-1">
                <span className="text-slate-500">Scale Y (Height Error Correction):</span>
                <span className="font-mono font-bold text-slate-800">
                  {calculatedProfile.scaleY > 0 ? `+${calculatedProfile.scaleY}` : calculatedProfile.scaleY} mm / 100mm
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 flex justify-between items-center bg-slate-50">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCalculate}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors shadow-sm"
              >
                Calculate Offsets <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Back to Measurements
              </button>
              <button
                type="button"
                onClick={handleApplyAndSave}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm transition-colors"
              >
                <Check size={14} /> Apply & Save Profile
              </button>
            </>
          )}
        </div>
      </div>

      {/* WhizPoint ID Calibration Printing Progress Modal */}
      <PrintingProgressModal
        isOpen={printModalState.isOpen}
        onClose={() => setPrintModalState((prev) => ({ ...prev, isOpen: false }))}
        title="WhizPoint ID is Printing Calibration Sheet"
        subtitle={`Hardware Profile: ${activeProfile.name}`}
        statusMessage={printModalState.statusMessage}
        currentStep={1}
        totalSteps={1}
        isCompleted={printModalState.isCompleted}
        savedFilename={printModalState.savedFilename}
        onOpenDocument={docResult ? handleOpenPdfDocument : undefined}
        onPrintDirect={docResult ? handlePrintDirect : undefined}
      />
    </div>
  );
}
