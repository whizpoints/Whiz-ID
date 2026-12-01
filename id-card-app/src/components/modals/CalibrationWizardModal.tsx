import { useMemo, useState } from 'react';
import {
  type CalibrationProfile,
  type CalibrationWizardMeasurements,
  calculateCalibrationFromWizard,
  TRAY_ANCHORS,
  generateCalibrationTestSheetPdf,
} from '@/services/calibrationMath';
import { Ruler, Check, X, Printer, ArrowRight, RefreshCw, RotateCcw } from 'lucide-react';
import { PrintingProgressModal } from '@/components/modals/PrintingProgressModal';
import { TrayCalibrationPreview } from '@/components/modals/TrayCalibrationPreview';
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

  // Initialize measurement inputs inversely from active profile offsets so user sees current alignment immediately
  const [measuredSlot1X, setMeasuredSlot1X] = useState<number>(() =>
    Number((TRAY_ANCHORS.slot1BaseX - (activeProfile.offsetX || 0)).toFixed(2))
  );
  const [measuredSlot1Y, setMeasuredSlot1Y] = useState<number>(() =>
    Number((TRAY_ANCHORS.slot1BaseY - (activeProfile.offsetY || 0)).toFixed(2))
  );
  const [measuredWidth100, setMeasuredWidth100] = useState<number>(() =>
    Number((100 - (activeProfile.scaleX || 0)).toFixed(2))
  );
  const [measuredHeight100, setMeasuredHeight100] = useState<number>(() =>
    Number((100 - (activeProfile.scaleY || 0)).toFixed(2))
  );
  const [measuredSlot2Y, setMeasuredSlot2Y] = useState<number>(() =>
    Number(
      (TRAY_ANCHORS.slot2BaseY + (activeProfile.offsetY || 0) - (activeProfile.slot2YCorrection || 0)).toFixed(2)
    )
  );

  const [calculatedProfile, setCalculatedProfile] = useState<CalibrationProfile | null>(null);
  const [isExportingTestSheet, setIsExportingTestSheet] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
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

  // Live preview computed on every keystroke/nudge so card movement on A4 rulers is instantaneous
  const liveProfile = useMemo(() => {
    const measurements: CalibrationWizardMeasurements = {
      measuredSlot1X,
      measuredSlot1Y,
      measuredWidth100,
      measuredHeight100,
      measuredSlot2Y,
    };
    return calculateCalibrationFromWizard(measurements, activeProfile);
  }, [
    measuredSlot1X,
    measuredSlot1Y,
    measuredWidth100,
    measuredHeight100,
    measuredSlot2Y,
    activeProfile,
  ]);

  const handleOpenPdfDocument = () => {
    if (docResult) openPdfDocument(docResult);
  };

  const handlePrintDirect = () => {
    if (docResult) triggerDirectPrint(docResult);
  };

  const handlePrintTestSheet = async () => {
    setErrorMessage(null);
    try {
      setIsExportingTestSheet(true);
      setPrintModalState({
        isOpen: true,
        statusMessage: 'WhizPoint ID is rendering high-resolution 300 DPI cards and registration marks...',
        isCompleted: false,
      });

      const designState = useDesignStore.getState();
      const nodes = designState.frontNodes.length > 0 ? designState.frontNodes : designState.nodes;
      const templateName = designState.templateName;
      const activeBatch = useDataStore
        .getState()
        .batches.find((b) => b.id === useDataStore.getState().activeBatchId);
      const validRows = useDataStore.getState().rows.filter((r) => r.status !== 'failed');

      const { doc, printHtml } = await generateCalibrationTestSheetPdf({
        profile: activeProfile,
        nodes,
        cardBackground: designState.frontBackground,
        cardWidthMm: designState.cardWidth,
        cardHeightMm: designState.cardHeight,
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
      setErrorMessage('Failed to generate calibration test sheet.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExportingTestSheet(false);
    }
  };

  const handleResetNominal = () => {
    setMeasuredSlot1X(TRAY_ANCHORS.slot1BaseX);
    setMeasuredSlot1Y(TRAY_ANCHORS.slot1BaseY);
    setMeasuredWidth100(100);
    setMeasuredHeight100(100);
    setMeasuredSlot2Y(TRAY_ANCHORS.slot2BaseY);
  };

  const handleCalculate = () => {
    setCalculatedProfile(liveProfile);
    setStep(2);
  };

  const handleApplyAndSave = () => {
    onSaveProfile(calculatedProfile || liveProfile);
    onClose();
  };

  if (!isOpen) return null;

  const renderStepperInput = (
    label: string,
    expectedLabel: string,
    value: number,
    onChangeVal: (val: number) => void
  ) => (
    <div>
      <label className="block text-slate-600 font-medium mb-1 text-[11px]">
        {label}
        <span className="text-slate-400 block text-[10px]">{expectedLabel}</span>
      </label>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChangeVal(Number((value - 0.2).toFixed(2)))}
          className="w-7 h-8 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
          title="-0.2 mm"
        >
          -
        </button>
        <input
          type="number"
          step="0.1"
          value={value}
          onWheel={(e) => e.currentTarget.blur()}
          onChange={(e) => onChangeVal(parseFloat(e.target.value) || 0)}
          className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-center text-slate-800 font-mono font-semibold shadow-xs focus:bg-white focus:border-blue-500 outline-none"
        />
        <button
          type="button"
          onClick={() => onChangeVal(Number((value + 0.2).toFixed(2)))}
          className="w-7 h-8 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
          title="+0.2 mm"
        >
          +
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden text-slate-800 max-h-[94vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-2.5">
            <Ruler className="text-blue-600" size={20} />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Printer Calibration Wizard — {activeProfile.name}
              </h3>
              <p className="text-[11px] text-slate-500">
                Enter physical test-sheet measurements and watch card alignment move live against millimeter A4 rulers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="bg-slate-50 px-6 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-4">
            <span className={`font-bold ${step === 1 ? 'text-blue-600' : 'text-slate-500'}`}>
              1. Enter Measurements
            </span>
            <span className="text-slate-400">→</span>
            <span className={`font-bold ${step === 2 ? 'text-blue-600' : 'text-slate-400'}`}>
              2. Review & Apply
            </span>
          </div>
          {step === 1 && (
            <button
              type="button"
              onClick={handleResetNominal}
              className="text-[11px] text-slate-600 hover:text-slate-900 font-semibold flex items-center gap-1"
            >
              <RotateCcw size={12} /> Nominal Defaults
            </button>
          )}
        </div>

        {/* Split Body: Left Controls + Right Live A4 Ruler Preview */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6 bg-white">
          {/* Left Column (Inputs / Review) */}
          <div className="md:col-span-6 space-y-4">
            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {errorMessage}
              </div>
            )}

            {step === 1 ? (
              <>
                <div className="p-3.5 bg-blue-50 rounded-xl border border-blue-200 flex items-center justify-between gap-2 shadow-xs">
                  <div>
                    <div className="text-xs font-bold text-slate-800">Test Calibration Sheet</div>
                    <div className="text-[11px] text-slate-500">
                      Print A4 millimeter rulers + 100mm square.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrintTestSheet}
                    disabled={isExportingTestSheet}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-700 font-semibold border border-slate-200 shadow-xs shrink-0"
                  >
                    {isExportingTestSheet ? (
                      <RefreshCw size={13} className="animate-spin" />
                    ) : (
                      <Printer size={13} />
                    )}
                    {isExportingTestSheet ? 'Generating...' : 'Print Test Sheet'}
                  </button>
                </div>

                <div className="space-y-3">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Slot 1 (Top Card) Margins
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    {renderStepperInput(
                      'Left Edge to Slot 1 (mm)',
                      `Expected: ${TRAY_ANCHORS.slot1BaseX.toFixed(1)} mm`,
                      measuredSlot1X,
                      setMeasuredSlot1X
                    )}
                    {renderStepperInput(
                      'Top Edge to Slot 1 (mm)',
                      `Expected: ${TRAY_ANCHORS.slot1BaseY.toFixed(1)} mm`,
                      measuredSlot1Y,
                      setMeasuredSlot1Y
                    )}
                  </div>

                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider pt-2">
                    100mm Calibration Square
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    {renderStepperInput(
                      'Measured Width (mm)',
                      'Expected: 100.0 mm',
                      measuredWidth100,
                      setMeasuredWidth100
                    )}
                    {renderStepperInput(
                      'Measured Height (mm)',
                      'Expected: 100.0 mm',
                      measuredHeight100,
                      setMeasuredHeight100
                    )}
                  </div>

                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider pt-2">
                    Slot 2 (Bottom Card) Margin
                  </h4>
                  {renderStepperInput(
                    'Top Edge to Slot 2 (mm)',
                    `Expected: ${TRAY_ANCHORS.slot2BaseY.toFixed(1)} mm`,
                    measuredSlot2Y,
                    setMeasuredSlot2Y
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-medium">
                  Calibration offsets calculated! Verify the A4 card preview on the right before saving.
                </div>

                <div className="space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex justify-between py-1.5 border-b border-slate-200">
                    <span className="text-slate-500">Offset X (Left / Right Shift):</span>
                    <span className="font-mono font-bold text-slate-800">
                      {liveProfile.offsetX > 0 ? `+${liveProfile.offsetX}` : liveProfile.offsetX} mm
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200">
                    <span className="text-slate-500">Offset Y (Up / Down Shift):</span>
                    <span className="font-mono font-bold text-slate-800">
                      {liveProfile.offsetY > 0 ? `+${liveProfile.offsetY}` : liveProfile.offsetY} mm
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200">
                    <span className="text-slate-500">Slot 2 Y Correction:</span>
                    <span className="font-mono font-bold text-slate-800">
                      {liveProfile.slot2YCorrection > 0
                        ? `+${liveProfile.slot2YCorrection}`
                        : liveProfile.slot2YCorrection}{' '}
                      mm
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200">
                    <span className="text-slate-500">Scale X (Width Error):</span>
                    <span className="font-mono font-bold text-slate-800">
                      {liveProfile.scaleX > 0 ? `+${liveProfile.scaleX}` : liveProfile.scaleX} mm / 100mm
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Scale Y (Height Error):</span>
                    <span className="font-mono font-bold text-slate-800">
                      {liveProfile.scaleY > 0 ? `+${liveProfile.scaleY}` : liveProfile.scaleY} mm / 100mm
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Computed Offsets Pill Bar */}
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-600 flex flex-wrap justify-between gap-2">
              <span>ΔX: <strong>{liveProfile.offsetX}mm</strong></span>
              <span>ΔY: <strong>{liveProfile.offsetY}mm</strong></span>
              <span>S2ΔY: <strong>{liveProfile.slot2YCorrection}mm</strong></span>
              <span>Scale: <strong>{liveProfile.scaleX}/{liveProfile.scaleY}</strong></span>
            </div>
          </div>

          {/* Right Column (Real Physical Millimeter Rulers + Live Card Position Preview) */}
          <div className="md:col-span-6 flex flex-col items-center justify-center bg-slate-50/70 rounded-xl border border-slate-200 p-4">
            <TrayCalibrationPreview
              profile={liveProfile}
              title="Live A4 Tray Preview (0–210 × 0–297 mm)"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 flex justify-between items-center bg-slate-50">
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
                Review Offsets <ArrowRight size={14} />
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
