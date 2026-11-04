import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTrayStore } from '@/store/useTrayStore';
import { useDataStore } from '@/store/useDataStore';
import { useDesignStore } from '@/store/useDesignStore';
import {
  getCalibratedCardBounds,
  generateCalibrationTestSheetPdf,
} from '@/services/calibrationMath';
import {
  renderCardToCanvas,
  CR80_WIDTH_600DPI,
  CR80_HEIGHT_600DPI,
  type StudentRecord,
} from '@/services/cardRenderer';
import {
  generateA4ProofSheetPdf,
  getProofSheetSlotPositions,
} from '@/services/proofSheetService';
import { CalibrationWizardModal } from '@/components/modals/CalibrationWizardModal';
import { EditRecordModal } from '@/components/modals/EditRecordModal';
import { PrintingProgressModal } from '@/components/modals/PrintingProgressModal';
import {
  Printer,
  Settings2,
  Download,
  RefreshCw,
  AlertCircle,
  Ruler,
  Plus,
  Trash2,
  Edit3,
  FileText,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  preparePdfDocument,
  openPdfDocument,
  triggerDirectPrint,
  wrapPrintHtml,
  type DocumentOutputResult,
} from '@/services/printDocumentService';

export function PrintSpooler() {
  const {
    profiles,
    activeProfileId,
    setActiveProfile,
    updateProfile,
    addProfile,
    deleteProfile,
  } = useTrayStore();

  const { batches, activeBatchId, selectBatch, rows, columns, updateRow } = useDataStore();
  const { nodes, savedTemplates } = useDesignStore();

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const activeBatch = batches.find((b) => b.id === activeBatchId) || batches[0];

  const effectiveNodes = useMemo(() => {
    if (activeBatch?.templateId) {
      const matched = savedTemplates.find((t) => t.id === activeBatch.templateId);
      if (matched?.nodes?.length) return matched.nodes;
    }
    return nodes;
  }, [activeBatch?.templateId, savedTemplates, nodes]);

  // Exclude failed records from print production per FSD §5.1:
  // "They are excluded from the final Batch PDF export."
  const validRecords = useMemo(
    () => rows.filter((r) => r.status !== 'failed' && Boolean(r.photoSrc)),
    [rows]
  );
  const totalTrays = Math.ceil(validRecords.length / 2);

  // Print Mode: 'pvc_tray' (Hardware Epson 2-Card Tray) vs 'a4_proof' (Normal Paper 8-Card Proof Sheet)
  const [printFormat, setPrintFormat] = useState<'pvc_tray' | 'a4_proof'>('pvc_tray');

  // A4 Proof Sheet Configuration
  const [proofFilingMargin, setProofFilingMargin] = useState<'left' | 'right'>('left');
  const [proofShowCaptions, setProofShowCaptions] = useState(true);
  const [proofShowCardBorders, setProofShowCardBorders] = useState(true);
  const [currentProofPage, setCurrentProofPage] = useState(1);
  const [proofPreviews, setProofPreviews] = useState<(string | null)[]>(Array(8).fill(null));

  const totalProofPages = Math.max(1, Math.ceil(validRecords.length / 8));
  const proofSlots = getProofSheetSlotPositions(proofFilingMargin);
  const currentProofRecords = useMemo(
    () => validRecords.slice((currentProofPage - 1) * 8, currentProofPage * 8),
    [validRecords, currentProofPage]
  );

  // View state: 'pair' (2 cards per A4 sheet) vs 'single' (1 card preview) for Tray mode
  const [viewMode, setViewMode] = useState<'pair' | 'single'>('pair');
  const [currentTrayPage, setCurrentTrayPage] = useState(1);
  const [currentSingleIndex, setCurrentSingleIndex] = useState(0);

  // Guard against out-of-range pages when batch changes
  useEffect(() => {
    if (currentTrayPage > totalTrays && totalTrays > 0) {
      setCurrentTrayPage(1);
    }
  }, [totalTrays, currentTrayPage]);

  useEffect(() => {
    if (currentProofPage > totalProofPages && totalProofPages > 0) {
      setCurrentProofPage(1);
    }
  }, [totalProofPages, currentProofPage]);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const [showWizardModal, setShowWizardModal] = useState(false);
  const [showEditRecordModal, setShowEditRecordModal] = useState(false);

  // Rendered canvas previews for Tray & Proof preview with in-memory caching to prevent render thrashing
  const [slot1PreviewUrl, setSlot1PreviewUrl] = useState<string | null>(null);
  const [slot2PreviewUrl, setSlot2PreviewUrl] = useState<string | null>(null);
  const [singlePreviewUrl, setSinglePreviewUrl] = useState<string | null>(null);

  const previewCacheRef = useRef<Map<string, string>>(new Map());

  const getCachedOrRender = useCallback(
    async (
      record: StudentRecord | undefined,
      targetNodes: typeof nodes,
      widthPx: number,
      heightPx: number
    ): Promise<string | null> => {
      if (!record) return null;
      const adj = record.photoAdjustments
        ? `${record.photoAdjustments.zoom}_${record.photoAdjustments.offsetX}_${record.photoAdjustments.offsetY}`
        : '0';
      const key = `${record.id}_${record.name || ''}_${record.admNo || ''}_${record.photoSrc || ''}_${adj}_${targetNodes.length}_${widthPx}x${heightPx}`;

      if (previewCacheRef.current.has(key)) {
        return previewCacheRef.current.get(key)!;
      }

      try {
        const canvas = await renderCardToCanvas(targetNodes, record, {
          widthPx,
          heightPx,
          hideGuides: true,
        });
        const url = canvas.toDataURL('image/jpeg', 0.88);
        previewCacheRef.current.set(key, url);
        return url;
      } catch (err) {
        console.error('Failed to render preview thumbnail:', err);
        return null;
      }
    },
    []
  );

  // Zoom & Preview Viewport controls
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(0.6);
  const [isAutoFit, setIsAutoFit] = useState<boolean>(true);

  const calculateFitZoom = useCallback(() => {
    if (!previewContainerRef.current) return 0.6;
    const container = previewContainerRef.current;
    // Allow 48px padding (24px on each side)
    const availableWidth = Math.max(100, container.clientWidth - 48);
    const availableHeight = Math.max(100, container.clientHeight - 48);
    // Standard A4 sheet: 210mm x 297mm (1mm ≈ 3.7795px at 96 DPI)
    const mmToPx = 3.779527559;
    const sheetWidthPx = 210 * mmToPx;
    const sheetHeightPx = 297 * mmToPx;

    const scaleX = availableWidth / sheetWidthPx;
    const scaleY = availableHeight / sheetHeightPx;
    const fitScale = Math.min(scaleX, scaleY);
    return Math.max(0.35, Math.min(1.5, Number(fitScale.toFixed(2))));
  }, []);

  useEffect(() => {
    if (!isAutoFit) return;
    const updateZoom = () => {
      const fit = calculateFitZoom();
      setZoom((prev) => (Math.abs(prev - fit) < 0.01 ? prev : fit));
    };
    // Run after DOM paint
    const timer = setTimeout(updateZoom, 50);
    window.addEventListener('resize', updateZoom);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateZoom);
    };
  }, [isAutoFit, calculateFitZoom, printFormat, viewMode]);

  const handleWheelZoom = (e: React.WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setIsAutoFit(false);
      const delta = e.deltaY < 0 ? 0.05 : -0.05;
      setZoom((prev) => Math.max(0.35, Math.min(1.5, Number((prev + delta).toFixed(2)))));
    }
  };

  const { slot1: slot1Bounds, slot2: slot2Bounds } = getCalibratedCardBounds(activeProfile);

  // Calculate current records for Tray page
  const slot1Record = validRecords[(currentTrayPage - 1) * 2];
  const slot2Record = validRecords[(currentTrayPage - 1) * 2 + 1];
  const activeSingleRecord = validRecords[currentSingleIndex] || rows[0];

  // Update live preview thumbnails without infinite render cycles
  useEffect(() => {
    let isCancelled = false;

    if (printFormat === 'a4_proof') {
      const pageRecords = currentProofRecords;
      const renderPromises = pageRecords.map((rec) =>
        rec ? getCachedOrRender(rec, effectiveNodes, 508, 319) : Promise.resolve(null)
      );

      Promise.all(renderPromises).then((urls) => {
        if (isCancelled) return;
        const padded: (string | null)[] = Array(8).fill(null);
        urls.forEach((url, i) => {
          padded[i] = url;
        });
        setProofPreviews((prev) => {
          const isIdentical =
            prev.length === padded.length && prev.every((u, i) => u === padded[i]);
          return isIdentical ? prev : padded;
        });
      });
    } else if (viewMode === 'pair') {
      if (slot1Record) {
        getCachedOrRender(slot1Record, effectiveNodes, 508, 319).then((url) => {
          if (!isCancelled) {
            setSlot1PreviewUrl((prev) => (prev === url ? prev : url));
          }
        });
      } else {
        setSlot1PreviewUrl(null);
      }

      if (slot2Record) {
        getCachedOrRender(slot2Record, effectiveNodes, 508, 319).then((url) => {
          if (!isCancelled) {
            setSlot2PreviewUrl((prev) => (prev === url ? prev : url));
          }
        });
      } else {
        setSlot2PreviewUrl(null);
      }
    } else {
      if (activeSingleRecord) {
        getCachedOrRender(activeSingleRecord, effectiveNodes, 600, 377).then((url) => {
          if (!isCancelled) {
            setSinglePreviewUrl((prev) => (prev === url ? prev : url));
          }
        });
      } else {
        setSinglePreviewUrl(null);
      }
    }

    return () => {
      isCancelled = true;
    };
  }, [
    printFormat,
    viewMode,
    currentProofRecords,
    slot1Record,
    slot2Record,
    activeSingleRecord,
    effectiveNodes,
    getCachedOrRender,
  ]);

  // Helper to format estimated time remaining
  function formatRemainingTime(seconds: number): string {
    if (seconds <= 0) return 'Almost done...';
    if (seconds === 1) return '~1s left';
    if (seconds < 60) return `~${seconds}s left`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `~${mins}m ${secs}s left` : `~${mins}m left`;
  }

  // Printing Progress Modal State
  const [printModalState, setPrintModalState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    statusMessage: string;
    currentStep: number;
    totalSteps: number;
    timeRemaining?: string;
    isCompleted: boolean;
    savedFilename?: string;
  }>({
    isOpen: false,
    title: '',
    subtitle: '',
    statusMessage: '',
    currentStep: 0,
    totalSteps: 0,
    timeRemaining: undefined,
    isCompleted: false,
  });

  const [docResult, setDocResult] = useState<DocumentOutputResult | null>(null);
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



  // FSD §1.6 & §4.1: Export Batch PDF with lossless 300 DPI PNG embedding
  const handleExportBatchPDF = async () => {
    if (validRecords.length === 0) {
      alert('No valid records to export. Please ensure records have matched photos.');
      return;
    }

    setIsExporting(true);
    setExportProgress({ current: 0, total: totalTrays });
    setPrintModalState({
      isOpen: true,
      title: 'WhizPoint ID is Printing',
      subtitle: `Production Batch: ${activeBatch?.name || 'CR80 Cards'} (${validRecords.length} cards)`,
      statusMessage: 'WhizPoint ID is initializing production print layout...',
      currentStep: 0,
      totalSteps: totalTrays,
      timeRemaining: totalTrays > 1 ? 'Estimating...' : undefined,
      isCompleted: false,
    });

    const startTime = Date.now();

    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      doc.setDocumentProperties({
        title: `WhizPoint ID - ${activeBatch?.name || 'Production Batch'}`,
        subject: 'CR80 ID Cards Epson Tray Production',
        author: 'WhizPoint ID',
        creator: 'WhizPoint ID Maker',
      });

      const { slot1, slot2 } = getCalibratedCardBounds(activeProfile);
      const htmlPages: string[] = [];

      for (let i = 0; i < totalTrays; i++) {
        if (i > 0) doc.addPage();
        const currentStep = i + 1;
        setExportProgress({ current: currentStep, total: totalTrays });

        let timeRemainingStr: string | undefined;
        if (i > 0) {
          const elapsedMs = Date.now() - startTime;
          const avgMsPerTray = elapsedMs / i;
          const remainingTrays = totalTrays - currentStep;
          const remainingSec = Math.ceil((avgMsPerTray * remainingTrays) / 1000);
          timeRemainingStr = formatRemainingTime(remainingSec);
        } else if (totalTrays > 1) {
          timeRemainingStr = 'Estimating...';
        }

        setPrintModalState((prev) => ({
          ...prev,
          currentStep,
          timeRemaining: timeRemainingStr,
          statusMessage: `WhizPoint ID is rendering and spooling Tray Sheet ${currentStep} of ${totalTrays} (${validRecords.length} total cards)...`,
        }));

        // Slot 1 (Top Card) - 600 DPI Ultra-HD High Fidelity Rendering
        const rec1 = validRecords[i * 2];
        let imgData1: string | null = null;
        if (rec1) {
          const canvas1 = await renderCardToCanvas(effectiveNodes, rec1, {
            widthPx: CR80_WIDTH_600DPI,
            heightPx: CR80_HEIGHT_600DPI,
            hideGuides: true,
            highlightUnmatched: true,
          });
          imgData1 = canvas1.toDataURL('image/jpeg', 0.98);
          doc.addImage(imgData1, 'JPEG', slot1.x, slot1.y, slot1.width, slot1.height, undefined, 'FAST');
        }

        // Slot 2 (Bottom Card) - 600 DPI Ultra-HD High Fidelity Rendering
        const rec2 = validRecords[i * 2 + 1];
        let imgData2: string | null = null;
        if (rec2) {
          const canvas2 = await renderCardToCanvas(effectiveNodes, rec2, {
            widthPx: CR80_WIDTH_600DPI,
            heightPx: CR80_HEIGHT_600DPI,
            hideGuides: true,
            highlightUnmatched: true,
          });
          imgData2 = canvas2.toDataURL('image/jpeg', 0.98);
          doc.addImage(imgData2, 'JPEG', slot2.x, slot2.y, slot2.width, slot2.height, undefined, 'FAST');
        }

        htmlPages.push(`
          <div class="print-page">
            ${imgData1 ? `<img src="${imgData1}" style="position: absolute; left: ${slot1.x}mm; top: ${slot1.y}mm; width: ${slot1.width}mm; height: ${slot1.height}mm; object-fit: fill;" />` : ''}
            ${imgData2 ? `<img src="${imgData2}" style="position: absolute; left: ${slot2.x}mm; top: ${slot2.y}mm; width: ${slot2.width}mm; height: ${slot2.height}mm; object-fit: fill;" />` : ''}
          </div>
        `);
      }

      const printHtml = wrapPrintHtml(
        htmlPages.join('\n'),
        `WhizPoint ID - ${activeBatch?.name || 'Batch'}`
      );

      const filename = `${(activeBatch?.name || 'Batch').replace(/[^a-zA-Z0-9_-]/g, '_')}_ID_Cards.pdf`;

      setPrintModalState((prev) => ({
        ...prev,
        timeRemaining: 'Finalizing...',
        statusMessage: `WhizPoint ID is compiling print document: ${filename}...`,
      }));

      const result = await preparePdfDocument(doc, filename, printHtml);
      setDocResult(result);

      if (!result.isElectron) {
        doc.save(filename);
      }

      setPrintModalState((prev) => ({
        ...prev,
        isCompleted: true,
        timeRemaining: undefined,
        statusMessage: `WhizPoint ID has successfully exported and saved all ${validRecords.length} cards across ${totalTrays} tray sheets!`,
        savedFilename: filename,
      }));
    } catch (err) {
      console.error('Error generating batch PDF:', err);
      alert('Failed to export batch PDF.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const [isExportingTestSheet, setIsExportingTestSheet] = useState(false);

  const handlePrintTestSheet = async () => {
    try {
      setIsExportingTestSheet(true);
      setPrintModalState({
        isOpen: true,
        title: 'WhizPoint ID is Printing Calibration Sheet',
        subtitle: `Hardware Profile: ${activeProfile.name}`,
        statusMessage: 'WhizPoint ID is rendering high-resolution 300 DPI cards and physical registration marks...',
        currentStep: 1,
        totalSteps: 1,
        isCompleted: false,
      });

      const { doc, printHtml } = await generateCalibrationTestSheetPdf({
        profile: activeProfile,
        nodes: effectiveNodes,
        slot1Record,
        slot2Record,
        batchName: activeBatch?.name,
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
      alert('Failed to generate calibration test sheet.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExportingTestSheet(false);
    }
  };

  const handleExportA4ProofSheetPdf = async () => {
    if (validRecords.length === 0) {
      alert('No valid records to export. Please ensure records have matched photos.');
      return;
    }

    setIsExporting(true);
    setExportProgress({ current: 0, total: totalProofPages });
    setPrintModalState({
      isOpen: true,
      title: 'WhizPoint ID is Printing Proof Sheet',
      subtitle: `A4 Archival & Proof Sheet: ${activeBatch?.name || 'Batch'} (${validRecords.length} cards)`,
      statusMessage: 'WhizPoint ID is initializing A4 proof & filing sheet layout...',
      currentStep: 0,
      totalSteps: totalProofPages,
      timeRemaining: totalProofPages > 1 ? 'Estimating...' : undefined,
      isCompleted: false,
    });

    const startTime = Date.now();

    try {
      const { doc, printHtml } = await generateA4ProofSheetPdf({
        records: validRecords,
        nodes: effectiveNodes,
        batchName: activeBatch?.name,
        options: {
          filingMarginSide: proofFilingMargin,
          showCaptions: proofShowCaptions,
          showCardBorders: proofShowCardBorders,
        },
        onProgress: (current, total) => {
          setExportProgress({ current, total });
          let timeRemainingStr: string | undefined;
          if (current > 1) {
            const elapsedMs = Date.now() - startTime;
            const avgMsPerPage = elapsedMs / (current - 1);
            const remainingPages = total - current;
            const remainingSec = Math.ceil((avgMsPerPage * remainingPages) / 1000);
            timeRemainingStr = formatRemainingTime(remainingSec);
          } else if (total > 1) {
            timeRemainingStr = 'Estimating...';
          }

          setPrintModalState((prev) => ({
            ...prev,
            currentStep: current,
            timeRemaining: timeRemainingStr,
            statusMessage: `WhizPoint ID is rendering A4 Proof Sheet ${current} of ${total} (8 cards/page)...`,
          }));
        },
      });

      const filename = `${(activeBatch?.name || 'Batch').replace(/[^a-zA-Z0-9_-]/g, '_')}_A4_Proof_Sheet_8Cards.pdf`;

      setPrintModalState((prev) => ({
        ...prev,
        timeRemaining: 'Finalizing...',
        statusMessage: `WhizPoint ID is compiling A4 proof document: ${filename}...`,
      }));

      const result = await preparePdfDocument(doc, filename, printHtml);
      setDocResult(result);

      if (!result.isElectron) {
        doc.save(filename);
      }

      setPrintModalState((prev) => ({
        ...prev,
        isCompleted: true,
        timeRemaining: undefined,
        statusMessage: `WhizPoint ID has successfully exported all ${validRecords.length} cards across ${totalProofPages} A4 proof sheets!`,
        savedFilename: filename,
      }));
    } catch (err) {
      console.error('Error generating proof sheet PDF:', err);
      alert('Failed to export A4 proof sheet PDF.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const handleCreateProfile = () => {
    const name = prompt('Enter a name for the new hardware calibration profile:');
    if (name?.trim()) {
      addProfile({
        ...activeProfile,
        id: `profile_${Date.now()}`,
        name: name.trim(),
      });
    }
  };

  return (
    <div className="flex h-full w-full bg-slate-50 text-slate-800 select-none">
      {/* Left Settings & Calibration Panel */}
      <div className="w-84 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 z-10 overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-200 font-bold text-sm flex items-center justify-between bg-slate-50 text-slate-800">
          <div className="flex items-center gap-2">
            <Settings2 size={18} className="text-blue-600" />
            <span>{printFormat === 'pvc_tray' ? 'Print & Tray Setup' : 'A4 Proof Setup'}</span>
          </div>
          {printFormat === 'pvc_tray' && (
            <button
              onClick={() => setShowWizardModal(true)}
              className="flex items-center gap-1 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold px-2.5 py-1 rounded-lg transition-colors shadow-xs"
              title="Open Calibration Wizard"
            >
              <Ruler size={13} /> Wizard
            </button>
          )}
        </div>

        {/* Print Medium Selector: Hardware PVC Tray vs A4 Proof Sheet */}
        <div className="p-3 border-b border-slate-200 bg-slate-50/70">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            Print Medium
          </label>
          <div className="grid grid-cols-2 gap-1 bg-slate-200/80 p-1 rounded-xl">
            <button
              onClick={() => setPrintFormat('pvc_tray')}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                printFormat === 'pvc_tray'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Printer size={13} />
              <span>PVC Tray (2)</span>
            </button>
            <button
              onClick={() => setPrintFormat('a4_proof')}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                printFormat === 'a4_proof'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText size={13} />
              <span>A4 Proof (8)</span>
            </button>
          </div>
        </div>

        <div className="p-4 flex flex-col gap-4 overflow-y-auto flex-1 text-xs">
          {/* Production Batch Selector (Common to both modes) */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Production Batch
            </label>
            <select
              value={activeBatchId || ''}
              onChange={(e) => selectBatch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 outline-none hover:border-slate-300 focus:bg-white focus:border-blue-500 shadow-xs font-medium"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.rows.length} total, {b.rows.filter((r) => r.status === 'valid').length} valid)
                </option>
              ))}
            </select>
          </div>

          {printFormat === 'pvc_tray' ? (
            /* ========================================================= */
            /* HARDWARE PVC TRAY SETTINGS                                */
            /* ========================================================= */
            <>
              {/* Profile Select with Create & Delete */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Hardware Profile
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleCreateProfile}
                      className="p-1 hover:bg-slate-100 text-slate-500 hover:text-slate-800 rounded transition-colors"
                      title="Create New Profile"
                    >
                      <Plus size={14} />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        onClick={() => deleteProfile(activeProfile.id)}
                        className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded transition-colors"
                        title="Delete Profile"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <select
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 outline-none hover:border-slate-300 focus:bg-white focus:border-blue-500 shadow-xs font-medium"
                  value={activeProfileId}
                  onChange={(e) => setActiveProfile(e.target.value)}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Calibration Offsets Inputs (FSD §1.5 & §2.4) */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Calibration Offsets
                  </span>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                    Epson Tray
                  </span>
                </div>

                {/* Offset X & Offset Y */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5 font-medium">Offset X (mm)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={activeProfile.offsetX}
                      onChange={(e) => updateProfile(activeProfile.id, { offsetX: parseFloat(e.target.value) || 0 })}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs w-full text-center text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5 font-medium">Offset Y (mm)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={activeProfile.offsetY}
                      onChange={(e) => updateProfile(activeProfile.id, { offsetY: parseFloat(e.target.value) || 0 })}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs w-full text-center text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Slot 2 Y Correction */}
                <div>
                  <span className="text-[10px] text-slate-500 block mb-0.5 font-medium">
                    Slot 2 Vertical Correction (mm)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    value={activeProfile.slot2YCorrection}
                    onChange={(e) =>
                      updateProfile(activeProfile.id, { slot2YCorrection: parseFloat(e.target.value) || 0 })
                    }
                    className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs w-full text-center text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                  />
                </div>

                {/* Scale X & Scale Y Factors */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5 font-medium">Scale X (mm/100)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={activeProfile.scaleX}
                      onChange={(e) => updateProfile(activeProfile.id, { scaleX: parseFloat(e.target.value) || 0 })}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs w-full text-center text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5 font-medium">Scale Y (mm/100)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={activeProfile.scaleY}
                      onChange={(e) => updateProfile(activeProfile.id, { scaleY: parseFloat(e.target.value) || 0 })}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs w-full text-center text-slate-800 font-mono shadow-xs focus:bg-white focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Anchor Readouts */}
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-[11px] space-y-1 text-slate-500">
                <div className="flex justify-between">
                  <span>Slot 1 Pos:</span>
                  <span className="font-mono text-slate-800 font-semibold">
                    ({slot1Bounds.x.toFixed(1)}, {slot1Bounds.y.toFixed(1)}) mm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Slot 2 Pos:</span>
                  <span className="font-mono text-slate-800 font-semibold">
                    ({slot2Bounds.x.toFixed(1)}, {slot2Bounds.y.toFixed(1)}) mm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Card Size:</span>
                  <span className="font-mono text-slate-800 font-semibold">
                    {slot1Bounds.width.toFixed(1)} x {slot1Bounds.height.toFixed(1)} mm
                  </span>
                </div>
              </div>
            </>
          ) : (
            /* ========================================================= */
            /* A4 PROOF & FILING SHEET SETTINGS (8 Cards / Page)         */
            /* ========================================================= */
            <>
              {/* Filing Punch Margin Side */}
              <div className="space-y-1.5 pt-1">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Filing Punch Margin (22mm)
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
                  <button
                    onClick={() => setProofFilingMargin('left')}
                    className={`py-1.5 px-2 rounded-md font-semibold text-xs transition-all ${
                      proofFilingMargin === 'left'
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Left Side
                  </button>
                  <button
                    onClick={() => setProofFilingMargin('right')}
                    className={`py-1.5 px-2 rounded-md font-semibold text-xs transition-all ${
                      proofFilingMargin === 'right'
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Right Side
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  Leaves 22mm clearance so hole punches for standard 2-hole and 4-hole office binders never clip student cards.
                </p>
              </div>

              {/* Proof Sheet Display Options */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Sheet Layout Options
                </span>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-slate-900 select-none">
                  <input
                    type="checkbox"
                    checked={proofShowCaptions}
                    onChange={(e) => setProofShowCaptions(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                  />
                  <span>Student Name & ADM NO caption</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-slate-900 select-none">
                  <input
                    type="checkbox"
                    checked={proofShowCardBorders}
                    onChange={(e) => setProofShowCardBorders(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                  />
                  <span>Hairline card cutting outline</span>
                </label>
              </div>

              {/* Layout Statistics Card */}
              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-[11px] space-y-1.5 text-slate-600">
                <div className="flex items-center gap-1.5 font-bold text-blue-900 mb-1">
                  <FileText size={14} className="text-blue-600" />
                  <span>A4 Normal Paper Sheet</span>
                </div>
                <div className="flex justify-between">
                  <span>Sheet Size:</span>
                  <span className="font-mono text-slate-800 font-semibold">210 x 297 mm (A4)</span>
                </div>
                <div className="flex justify-between">
                  <span>Layout Grid:</span>
                  <span className="font-mono text-slate-800 font-semibold">8 Cards (2 cols x 4 rows)</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Valid Cards:</span>
                  <span className="font-mono text-slate-800 font-semibold">{validRecords.length} Cards</span>
                </div>
                <div className="flex justify-between">
                  <span>Total A4 Pages:</span>
                  <span className="font-mono text-blue-700 font-bold">{totalProofPages} Sheet{totalProofPages > 1 ? 's' : ''}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2">
          {printFormat === 'pvc_tray' ? (
            <>
              <button
                onClick={handlePrintTestSheet}
                disabled={isExportingTestSheet}
                className="w-full bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border border-slate-200 shadow-xs"
              >
                {isExportingTestSheet ? <RefreshCw size={14} className="animate-spin" /> : <Printer size={14} />}
                {isExportingTestSheet ? 'Generating Calibration Page...' : 'Print Calibration Page'}
              </button>

              <button
                disabled={validRecords.length === 0 || isExporting}
                onClick={handleExportBatchPDF}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                {isExporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                {isExporting
                  ? `Exporting Page ${exportProgress?.current || 0}/${exportProgress?.total || totalTrays}...`
                  : `Export Batch PDF (${validRecords.length} Cards)`}
              </button>
            </>
          ) : (
            <button
              disabled={validRecords.length === 0 || isExporting}
              onClick={handleExportA4ProofSheetPdf}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              {isExporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
              {isExporting
                ? `Exporting Sheet ${exportProgress?.current || 0}/${exportProgress?.total || totalProofPages}...`
                : `Export A4 Proof Sheet (${validRecords.length} Cards)`}
            </button>
          )}
        </div>
      </div>

      {/* Main Preview Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden bg-slate-100">
        {/* Toolbar */}
        <div className="h-14 bg-white border-b border-slate-200 shadow-xs flex items-center justify-between px-6 flex-shrink-0 z-10">
          <div className="flex items-center gap-4">
            {printFormat === 'pvc_tray' ? (
              <>
                {/* View Mode Toggle: Single vs Pair */}
                <div className="flex bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-xs">
                  <button
                    onClick={() => setViewMode('pair')}
                    className={`px-3 py-1 rounded-md transition-colors ${
                      viewMode === 'pair' ? 'bg-white text-blue-600 font-semibold shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pair View (Tray A4)
                  </button>
                  <button
                    onClick={() => setViewMode('single')}
                    className={`px-3 py-1 rounded-md transition-colors ${
                      viewMode === 'single' ? 'bg-white text-blue-600 font-semibold shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Single Card View
                  </button>
                </div>

                {/* Pagination Controls for PVC Tray */}
                {viewMode === 'pair' ? (
                  totalTrays > 0 && (
                    <div className="flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                      <button
                        onClick={() => setCurrentTrayPage((p) => Math.max(1, p - 1))}
                        className="hover:text-blue-600 px-1 font-bold"
                      >
                        ←
                      </button>
                      <span className="text-slate-700 font-mono font-medium">
                        Tray {currentTrayPage} / {totalTrays}
                      </span>
                      <button
                        onClick={() => setCurrentTrayPage((p) => Math.min(totalTrays, p + 1))}
                        className="hover:text-blue-600 px-1 font-bold"
                      >
                        →
                      </button>
                    </div>
                  )
                ) : (
                  validRecords.length > 0 && (
                    <div className="flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                      <button
                        onClick={() => setCurrentSingleIndex((p) => Math.max(0, p - 1))}
                        className="hover:text-blue-600 px-1 font-bold"
                      >
                        ←
                      </button>
                      <span className="text-slate-700 font-mono font-medium">
                        Card {currentSingleIndex + 1} / {validRecords.length}
                      </span>
                      <button
                        onClick={() => setCurrentSingleIndex((p) => Math.min(validRecords.length - 1, p + 1))}
                        className="hover:text-blue-600 px-1 font-bold"
                      >
                        →
                      </button>
                    </div>
                  )
                )}
              </>
            ) : (
              /* A4 Proof Sheet Pagination Toolbar */
              totalProofPages > 0 && (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                    <button
                      onClick={() => setCurrentProofPage((p) => Math.max(1, p - 1))}
                      disabled={currentProofPage <= 1}
                      className="hover:text-blue-600 disabled:opacity-30 px-1 font-bold"
                    >
                      ←
                    </button>
                    <span className="text-slate-700 font-mono font-medium">
                      Sheet {currentProofPage} / {totalProofPages}
                    </span>
                    <button
                      onClick={() => setCurrentProofPage((p) => Math.min(totalProofPages, p + 1))}
                      disabled={currentProofPage >= totalProofPages}
                      className="hover:text-blue-600 disabled:opacity-30 px-1 font-bold"
                    >
                      →
                    </button>
                  </div>
                  <span className="text-xs text-slate-500 font-medium">
                    Showing cards {(currentProofPage - 1) * 8 + 1} -{' '}
                    {Math.min(validRecords.length, currentProofPage * 8)} of {validRecords.length}
                  </span>
                </div>
              )
            )}
          </div>

          <div className="flex items-center gap-4 text-xs">
            {/* Zoom Controls */}
            <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 gap-0.5">
              <button
                onClick={() => {
                  setIsAutoFit(false);
                  setZoom((prev) => Math.max(0.35, Number((prev - 0.1).toFixed(2))));
                }}
                className="p-1 hover:bg-white text-slate-600 hover:text-slate-900 rounded-md transition-colors"
                title="Zoom Out (-10%)"
              >
                <ZoomOut size={14} />
              </button>

              <button
                onClick={() => {
                  setIsAutoFit(true);
                  setZoom(calculateFitZoom());
                }}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors ${
                  isAutoFit ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Fit Whole Page to Screen"
              >
                <Maximize2 size={12} className="inline mr-1 -mt-0.5" />
                Fit {isAutoFit ? `(${Math.round(zoom * 100)}%)` : ''}
              </button>

              <button
                onClick={() => {
                  setIsAutoFit(false);
                  setZoom((prev) => Math.min(1.5, Number((prev + 0.1).toFixed(2))));
                }}
                className="p-1 hover:bg-white text-slate-600 hover:text-slate-900 rounded-md transition-colors"
                title="Zoom In (+10%)"
              >
                <ZoomIn size={14} />
              </button>

              <button
                onClick={() => {
                  setIsAutoFit(false);
                  setZoom(1.0);
                }}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors ${
                  !isAutoFit && zoom === 1.0 ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Actual 100% Size (1:1 mm)"
              >
                100%
              </button>

              {!isAutoFit && zoom !== 1.0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-mono text-slate-500 font-semibold">
                  {Math.round(zoom * 100)}%
                </span>
              )}
            </div>

            {printFormat === 'pvc_tray' ? (
              <>
                {viewMode === 'single' && activeSingleRecord && (
                  <button
                    onClick={() => setShowEditRecordModal(true)}
                    className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-semibold transition-colors border border-slate-200"
                  >
                    <Edit3 size={13} /> Edit Record Data
                  </button>
                )}

                <div className="text-slate-500 flex items-center gap-1.5 font-medium">
                  <AlertCircle size={14} className="text-amber-500" />
                  <span>Ensure Epson DVD tray is loaded with 2 cards</span>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 font-medium text-slate-500">
                <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                  Filing Punch Margin: {proofFilingMargin === 'left' ? 'Left Side' : 'Right Side'} (22mm)
                </span>
                <span className="text-slate-400">•</span>
                <span>Normal A4 Paper (8 Cards / Page)</span>
              </div>
            )}
          </div>
        </div>

        {/* Preview Canvas Stage */}
        <div
          ref={previewContainerRef}
          onWheel={handleWheelZoom}
          className="flex-1 overflow-auto bg-slate-200/50 p-6 flex justify-center items-start"
        >
          <div className="m-auto flex flex-col items-center py-2">
            {validRecords.length === 0 ? (
              <div className="text-slate-500 flex flex-col items-center gap-3 text-sm">
                <Printer size={44} className="text-slate-700" />
                <p>No valid student records with photos available for printing.</p>
                <p className="text-xs text-slate-600">
                  Go to the Data tab and click "Match Photos" to prepare cards.
                </p>
              </div>
            ) : printFormat === 'a4_proof' ? (
              /* ========================================================= */
              /* A4 PROOF & FILING SHEET SIMULATION (210mm x 297mm)        */
              /* ========================================================= */
              <div
                style={{
                  width: `${210 * zoom}mm`,
                  height: `${297 * zoom}mm`,
                  position: 'relative',
                  flexShrink: 0,
                }}
              >
                <div
                  className="bg-white shadow-2xl relative select-none origin-top-left"
                  style={{
                    width: '210mm',
                    height: '297mm',
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {/* Clean 22mm Filing Margin Clearance Guide Band (no circles with plus) */}
                  <div
                    className="absolute top-0 bottom-0 pointer-events-none"
                    style={{
                      width: '22mm',
                      left: proofFilingMargin === 'left' ? 0 : undefined,
                      right: proofFilingMargin === 'right' ? 0 : undefined,
                      borderLeft: proofFilingMargin === 'right' ? '1px dashed rgb(226 232 240)' : undefined,
                      borderRight: proofFilingMargin === 'left' ? '1px dashed rgb(226 232 240)' : undefined,
                    }}
                  />

              {/* Sheet Header */}
              <div
                className="absolute text-slate-800"
                style={{
                  top: '9mm',
                  left: proofFilingMargin === 'left' ? '22mm' : '12mm',
                  right: proofFilingMargin === 'right' ? '22mm' : '12mm',
                }}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-[12px] font-bold text-slate-900 tracking-tight leading-tight">
                      WhizPoint ID • ID Verification & Archival Sheet
                    </h3>
                    <p className="text-[9px] text-slate-500 mt-0.5 font-medium">
                      Batch: <strong className="text-slate-800">{activeBatch?.name || 'Default Batch'}</strong> |{' '}
                      {validRecords.length} Total Cards | Normal A4 Paper Proof
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      Page {currentProofPage} of {totalProofPages}
                    </span>
                    <p className="text-[8px] text-slate-400 mt-0.5 font-mono">
                      Sheet {currentProofPage}/{totalProofPages}
                    </p>
                  </div>
                </div>
                <div className="w-full h-[1px] bg-slate-200 mt-2" />
              </div>

              {/* 8 Card Grid Slots */}
              {proofSlots.map((slot, slotIdx) => {
                const record = currentProofRecords[slotIdx];
                const previewUrl = proofPreviews[slotIdx];
                const globalNum = (currentProofPage - 1) * 8 + slotIdx + 1;

                return (
                  <div key={slotIdx}>
                    {/* Card Container */}
                    <div
                      className={`absolute overflow-hidden bg-white ${
                        proofShowCardBorders ? 'border border-slate-300 shadow-sm' : ''
                      }`}
                      style={{
                        left: `${slot.x}mm`,
                        top: `${slot.y}mm`,
                        width: `${slot.width}mm`,
                        height: `${slot.height}mm`,
                      }}
                    >
                      {record ? (
                        previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={`Card ${globalNum}`}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs bg-slate-50 animate-pulse">
                            <span>Rendering #{globalNum}...</span>
                          </div>
                        )
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center border border-dashed border-slate-200 text-slate-300 text-xs bg-slate-50/50">
                          <span className="italic text-[10px]">— Empty Slot —</span>
                        </div>
                      )}
                    </div>

                    {/* Student Info Caption */}
                    {proofShowCaptions && record && (
                      <div
                        className="absolute text-center overflow-hidden text-ellipsis whitespace-nowrap px-1"
                        style={{
                          left: `${slot.x}mm`,
                          top: `${slot.captionY}mm`,
                          width: `${slot.width}mm`,
                        }}
                      >
                        <span className="text-[8px] font-semibold text-slate-700 font-mono">
                          #{globalNum} • {record.name || 'Student'}{' '}
                          {record.admNo ? `• ADM: ${record.admNo}` : ''}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Sheet Footer */}
              <div
                className="absolute text-slate-400 text-[8px] border-t border-slate-200 pt-1 flex justify-between items-center"
                style={{
                  bottom: '7mm',
                  left: proofFilingMargin === 'left' ? '22mm' : '12mm',
                  right: proofFilingMargin === 'right' ? '22mm' : '12mm',
                }}
              >
                <span>WhizPoint ID • Production Proof & Archival Sheet • Standard A4 Normal Paper</span>
                <span className="font-semibold text-slate-500">Confidential School Record</span>
              </div>
            </div>
          </div>
        ) : viewMode === 'pair' ? (
          /* Pair View: Exact A4 Sheet simulation (210mm x 297mm) for PVC Tray with Zoom */
          <div
            style={{
              width: `${210 * zoom}mm`,
              height: `${297 * zoom}mm`,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <div
              className="bg-white shadow-2xl relative origin-top-left"
              style={{
                width: '210mm',
                height: '297mm',
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              {/* 10mm Background Alignment Grid */}
              <div
                className="absolute inset-0 opacity-10 pointer-events-none"
                style={{
                  backgroundImage:
                    'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)',
                  backgroundSize: '10mm 10mm',
                }}
              />

              {/* Slot 1 (Top Card) */}
              <div
                className="absolute shadow-lg border border-slate-400 bg-slate-100 overflow-hidden"
                style={{
                  width: `${slot1Bounds.width}mm`,
                  height: `${slot1Bounds.height}mm`,
                  left: `${slot1Bounds.x}mm`,
                  top: `${slot1Bounds.y}mm`,
                }}
              >
                {slot1PreviewUrl ? (
                  <img
                    src={slot1PreviewUrl}
                    alt="Slot 1 Card"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                    <span className="font-bold text-slate-700">Slot 1 (Empty)</span>
                  </div>
                )}
              </div>

              {/* Slot 2 (Bottom Card) */}
              {slot2Record && (
                <div
                  className="absolute shadow-lg border border-slate-400 bg-slate-100 overflow-hidden"
                  style={{
                    width: `${slot2Bounds.width}mm`,
                    height: `${slot2Bounds.height}mm`,
                    left: `${slot2Bounds.x}mm`,
                    top: `${slot2Bounds.y}mm`,
                  }}
                >
                  {slot2PreviewUrl ? (
                    <img
                      src={slot2PreviewUrl}
                      alt="Slot 2 Card"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                      <span className="font-bold text-slate-700">Slot 2 (Empty)</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          ) : (
            /* Single Mode Preview */
            <div className="flex flex-col items-center gap-4">
              <div className="w-[500px] aspect-[86/54] bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden flex items-center justify-center">
                {singlePreviewUrl ? (
                  <img
                    src={singlePreviewUrl}
                    alt="Card Preview"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-slate-400 text-xs">Rendering card...</div>
                )}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-4 font-medium">
                <span>
                  Name: <strong className="text-slate-800">{activeSingleRecord?.name || 'N/A'}</strong>
                </span>
                <span>
                  ADM NO: <strong className="text-slate-800">{activeSingleRecord?.admNo || 'N/A'}</strong>
                </span>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Calibration Wizard Modal */}
      {showWizardModal && (
        <CalibrationWizardModal
          isOpen={showWizardModal}
          onClose={() => setShowWizardModal(false)}
          activeProfile={activeProfile}
          onSaveProfile={(updated) => updateProfile(activeProfile.id, updated)}
        />
      )}

      {/* Edit Record Modal in Single View Mode */}
      {showEditRecordModal && activeSingleRecord && (
        <EditRecordModal
          isOpen={showEditRecordModal}
          onClose={() => setShowEditRecordModal(false)}
          record={activeSingleRecord}
          columns={columns}
          onSave={(updates) => updateRow(activeSingleRecord.id, updates)}
        />
      )}

      {/* WhizPoint ID Printing Progress Modal */}
      <PrintingProgressModal
        isOpen={printModalState.isOpen}
        onClose={() => setPrintModalState((prev) => ({ ...prev, isOpen: false }))}
        title={printModalState.title}
        subtitle={printModalState.subtitle}
        statusMessage={printModalState.statusMessage}
        currentStep={printModalState.currentStep}
        totalSteps={printModalState.totalSteps}
        timeRemaining={printModalState.timeRemaining}
        isCompleted={printModalState.isCompleted}
        savedFilename={printModalState.savedFilename}
        onOpenDocument={docResult ? handleOpenPdfDocument : undefined}
        onPrintDirect={docResult ? handlePrintDirect : undefined}
      />
    </div>
  );
}
