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
  savePdfDocumentToDisk,
  triggerDirectPrint,
  getAvailablePrinters,
  wrapPrintHtml,
  buildUniquePdfFilename,
  formatRealTimeTimestamp,
  drawPdfWatermark,
  type DocumentOutputResult,
} from '@/services/printDocumentService';
import { useBrandingStore } from '@/store/useBrandingStore';

export function PrintSpooler() {
  const {
    profiles,
    activeProfileId,
    setActiveProfile,
    updateProfile,
  } = useTrayStore();

  const { batches, activeBatchId, selectBatch, rows, columns, updateRow, markRecordsPrinted } = useDataStore();
  const {
    nodes,
    frontNodes,
    backNodes,
    frontBackground,
    backBackground,
    savedTemplates,
    designRevision,
    cardWidth,
    cardHeight,
  } = useDesignStore();

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const activeBatch = batches.find((b) => b.id === activeBatchId) || batches[0];

  const [printSide, setPrintSide] = useState<'front' | 'back'>('front');
  const [printScope, setPrintScope] = useState<'all' | 'range' | 'pick'>('all');
  const [rangeFrom, setRangeFrom] = useState<number>(1);
  const [rangeTo, setRangeTo] = useState<number>(10);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [pickSearch, setPickSearch] = useState('');

  const matchedTemplate = useMemo(() => {
    if (activeBatch?.templateId) {
      return savedTemplates.find((t) => t.id === activeBatch.templateId);
    }
    return undefined;
  }, [activeBatch, savedTemplates]);

  const hasBackDesign = useMemo(() => {
    if (matchedTemplate) return (matchedTemplate.backNodes?.length || 0) > 0;
    return backNodes.length > 0;
  }, [matchedTemplate, backNodes]);

  const effectiveNodes = useMemo(() => {
    if (printSide === 'back') {
      if (matchedTemplate?.backNodes?.length) return matchedTemplate.backNodes;
      if (backNodes.length > 0) return backNodes;
      return [];
    }
    if (matchedTemplate?.nodes?.length) return matchedTemplate.nodes;
    return frontNodes.length > 0 ? frontNodes : nodes;
  }, [printSide, matchedTemplate, backNodes, frontNodes, nodes]);

  const effectiveBackground = useMemo(() => {
    if (printSide === 'back') {
      return matchedTemplate?.backBackground || backBackground;
    }
    return matchedTemplate?.frontBackground || frontBackground;
  }, [printSide, matchedTemplate, backBackground, frontBackground]);

  const effectiveCardWidth = matchedTemplate?.cardWidth || cardWidth;
  const effectiveCardHeight = matchedTemplate?.cardHeight || cardHeight;

  const nodesSignature = useMemo(() => {
    return `${designRevision}_${printSide}_${effectiveCardWidth}x${effectiveCardHeight}_${JSON.stringify(effectiveBackground)}_${JSON.stringify(effectiveNodes)}`;
  }, [designRevision, printSide, effectiveCardWidth, effectiveCardHeight, effectiveBackground, effectiveNodes]);

  // Exclude failed records from print production per FSD §5.1
  const allValidRecords = useMemo(
    () => rows.filter((r) => r.status !== 'failed' && Boolean(r.photoSrc)),
    [rows]
  );

  const validRecords = useMemo(() => {
    if (printScope === 'range') {
      const start = Math.max(1, rangeFrom) - 1;
      const end = Math.max(start + 1, rangeTo);
      return allValidRecords.slice(start, end);
    }
    if (printScope === 'pick') {
      const pickedSet = new Set(pickedIds);
      return allValidRecords.filter((r) => pickedSet.has(r.id));
    }
    return allValidRecords;
  }, [allValidRecords, printScope, rangeFrom, rangeTo, pickedIds]);

  const totalTrays = Math.ceil(validRecords.length / 2);

  // Print Mode: 'pvc_tray' (Hardware Epson 2-Card Tray) vs 'a4_proof' (Normal Paper 8-Card Proof Sheet)
  const [printFormat, setPrintFormat] = useState<'pvc_tray' | 'a4_proof'>('pvc_tray');

  // A4 Proof Sheet Configuration
  const [proofFilingMargin, setProofFilingMargin] = useState<'left' | 'right'>('left');
  const [proofShowCaptions, setProofShowCaptions] = useState(true);
  const [proofShowCardBorders, setProofShowCardBorders] = useState(true);
  const [currentProofPage, setCurrentProofPage] = useState(1);
  const [proofPreviews, setProofPreviews] = useState<(string | null)[]>(Array(8).fill(null));

  // Tenant branding & optional PDF watermark settings
  const businessName = useBrandingStore((s) => s.businessName);
  const taglineOrContact = useBrandingStore((s) => s.taglineOrContact);
  const logoDataUrl = useBrandingStore((s) => s.logoDataUrl);
  const showFooterOnProof = useBrandingStore((s) => s.showFooterOnProof);
  const defaultWatermarkEnabled = useBrandingStore((s) => s.defaultWatermarkEnabled);
  const defaultWatermarkText = useBrandingStore((s) => s.defaultWatermarkText);
  const defaultWatermarkOpacity = useBrandingStore((s) => s.defaultWatermarkOpacity);

  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(defaultWatermarkEnabled);
  const [watermarkText, setWatermarkText] = useState<string>(defaultWatermarkText || 'PROOF COPY — NOT FOR PRODUCTION');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(defaultWatermarkOpacity || 0.14);
  const [liveTimestamp, setLiveTimestamp] = useState<string>(() => formatRealTimeTimestamp());

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveTimestamp(formatRealTimeTimestamp());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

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
      Promise.resolve().then(() => setCurrentTrayPage(1));
    }
  }, [totalTrays, currentTrayPage]);

  useEffect(() => {
    if (currentProofPage > totalProofPages && totalProofPages > 0) {
      Promise.resolve().then(() => setCurrentProofPage(1));
    }
  }, [totalProofPages, currentProofPage]);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const [showWizardModal, setShowWizardModal] = useState(false);
  const [showEditRecordModal, setShowEditRecordModal] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Electron System Printer options
  const [printers, setPrinters] = useState<Array<{ name: string; displayName: string; isDefault: boolean }>>([]);
  const [selectedPrinter, setSelectedPrinter] = useState<string>('');
  const [silentPrint, setSilentPrint] = useState<boolean>(false);
  const [printCopies, setPrintCopies] = useState<number>(1);
  const isElectronEnv = typeof window !== 'undefined' && Boolean(window.electronAPI);

  const refreshPrinters = useCallback(async () => {
    const list = await getAvailablePrinters();
    setPrinters(list);
    if (list.length > 0) {
      const preferred = activeProfile?.preferredPrinter;
      if (preferred && list.some((p) => p.name === preferred)) {
        setSelectedPrinter(preferred);
      } else if (!selectedPrinter) {
        const def = list.find((p) => p.isDefault);
        if (def) setSelectedPrinter(def.name);
      }
    }
  }, [activeProfile?.preferredPrinter, selectedPrinter]);

  useEffect(() => {
    if (activeProfile?.preferredPrinter && printers.some((p) => p.name === activeProfile.preferredPrinter)) {
      const target = activeProfile.preferredPrinter;
      Promise.resolve().then(() => setSelectedPrinter(target));
    }
  }, [activeProfile?.id, activeProfile?.preferredPrinter, printers]);

  useEffect(() => {
    if (!isElectronEnv) return;
    let cancelled = false;
    getAvailablePrinters().then((list) => {
      if (cancelled) return;
      setPrinters(list);
      if (list.length > 0) {
        const preferred = activeProfile?.preferredPrinter;
        if (preferred && list.some((p) => p.name === preferred)) {
          setSelectedPrinter(preferred);
        } else {
          const def = list.find((p) => p.isDefault);
          if (def) setSelectedPrinter((prev) => prev || def.name);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isElectronEnv, activeProfile?.preferredPrinter]);

  const showErrorToast = (msg: string) => {
    setStatusError(msg);
    setTimeout(() => setStatusError(null), 4500);
  };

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
      const { photoSrc, ...recordFields } = record;
      const photoSig = photoSrc ? `${photoSrc.length}_${photoSrc.slice(-24)}` : 'none';
      const key = `${JSON.stringify(recordFields)}_${photoSig}_${nodesSignature}_${widthPx}x${heightPx}`;

      if (previewCacheRef.current.has(key)) {
        return previewCacheRef.current.get(key)!;
      }

      try {
        const canvas = await renderCardToCanvas(targetNodes, record, {
          widthPx,
          heightPx,
          cardWidthMm: effectiveCardWidth,
          cardHeightMm: effectiveCardHeight,
          cardBackground: effectiveBackground,
          hideGuides: true,
        });
        const url = canvas.toDataURL('image/jpeg', 0.88);
        if (previewCacheRef.current.size > 200) {
          previewCacheRef.current.clear();
        }
        previewCacheRef.current.set(key, url);
        return url;
      } catch (err) {
        console.error('Failed to render preview thumbnail:', err);
        return null;
      }
    },
    [nodesSignature, effectiveCardWidth, effectiveCardHeight, effectiveBackground]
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
    const isPortraitCard = effectiveCardHeight > effectiveCardWidth;
    const thumbW = isPortraitCard ? 319 : 508;
    const thumbH = isPortraitCard ? 508 : 319;
    const singleW = isPortraitCard ? 377 : 600;
    const singleH = isPortraitCard ? 600 : 377;

    if (printFormat === 'a4_proof') {
      const pageRecords = currentProofRecords;
      const renderPromises = pageRecords.map((rec) =>
        rec ? getCachedOrRender(rec, effectiveNodes, thumbW, thumbH) : Promise.resolve(null)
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
        getCachedOrRender(slot1Record, effectiveNodes, thumbW, thumbH).then((url) => {
          if (!isCancelled) {
            setSlot1PreviewUrl((prev) => (prev === url ? prev : url));
          }
        });
      } else {
        Promise.resolve().then(() => {
          if (!isCancelled) setSlot1PreviewUrl(null);
        });
      }

      if (slot2Record) {
        getCachedOrRender(slot2Record, effectiveNodes, thumbW, thumbH).then((url) => {
          if (!isCancelled) {
            setSlot2PreviewUrl((prev) => (prev === url ? prev : url));
          }
        });
      } else {
        Promise.resolve().then(() => {
          if (!isCancelled) setSlot2PreviewUrl(null);
        });
      }
    } else {
      if (activeSingleRecord) {
        getCachedOrRender(activeSingleRecord, effectiveNodes, singleW, singleH).then((url) => {
          if (!isCancelled) {
            setSinglePreviewUrl((prev) => (prev === url ? prev : url));
          }
        });
      } else {
        Promise.resolve().then(() => {
          if (!isCancelled) setSinglePreviewUrl(null);
        });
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
    effectiveCardWidth,
    effectiveCardHeight,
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

  const handleSavePdfDocument = async () => {
    if (!docResult) return;
    const savedPath = await savePdfDocumentToDisk(docResult);
    if (savedPath) {
      setPrintModalState((prev) => ({
        ...prev,
        statusMessage: `Saved PDF to ${savedPath}`,
      }));
    }
  };

  const handlePrintDirect = async () => {
    if (docResult) {
      const res = await triggerDirectPrint(docResult, {
        printerName: selectedPrinter || undefined,
        silent: Boolean(selectedPrinter && silentPrint),
        copies: Math.max(1, printCopies),
      });
      if (!res.success && res.failureReason && res.failureReason !== 'cancelled') {
        showErrorToast(`Print failed: ${res.failureReason}`);
      } else if (res.success) {
        void window.electronAPI?.auditAppend?.({
          timestamp: new Date().toISOString(),
          action: 'direct_print',
          batchName: activeBatch?.name || 'Batch',
          cardCount: validRecords.length,
          printerName: selectedPrinter || 'System Dialog',
        });
      }
    }
  };

  const handleExportBatchPDF = async () => {
    if (validRecords.length === 0) {
      showErrorToast('No valid records to export. Ensure records have matched photos.');
      return;
    }

    const exportTime = new Date();
    const timestampStr = formatRealTimeTimestamp(exportTime);
    setIsExporting(true);
    setExportProgress({ current: 0, total: totalTrays });
    setPrintModalState({
      isOpen: true,
      title: 'Generating Tray Production PDF',
      subtitle: `Production Batch: ${activeBatch?.name || 'CR80 Cards'} (${validRecords.length} cards)`,
      statusMessage: 'Initializing CR80 tray production layout...',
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
        title: `${activeBatch?.name || 'Production Batch'} - ID Cards`,
        subject: 'CR80 ID Cards Tray Production',
        author: businessName?.trim() || 'ID Studio',
        creator: businessName?.trim() || 'ID Studio',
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
          statusMessage: `Rendering Tray Sheet ${currentStep} of ${totalTrays} (${validRecords.length} total cards)...`,
        }));

        const rec1 = validRecords[i * 2];
        let imgData1: string | null = null;
        if (rec1) {
          const canvas1 = await renderCardToCanvas(effectiveNodes, rec1, {
            widthPx: CR80_WIDTH_600DPI,
            heightPx: CR80_HEIGHT_600DPI,
            cardWidthMm: effectiveCardWidth,
            cardHeightMm: effectiveCardHeight,
            cardBackground: effectiveBackground,
            hideGuides: true,
            highlightUnmatched: true,
          });
          imgData1 = canvas1.toDataURL('image/jpeg', 0.98);
          doc.addImage(imgData1, 'JPEG', slot1.x, slot1.y, slot1.width, slot1.height, undefined, 'FAST');
        }

        const rec2 = validRecords[i * 2 + 1];
        let imgData2: string | null = null;
        if (rec2) {
          const canvas2 = await renderCardToCanvas(effectiveNodes, rec2, {
            widthPx: CR80_WIDTH_600DPI,
            heightPx: CR80_HEIGHT_600DPI,
            cardWidthMm: effectiveCardWidth,
            cardHeightMm: effectiveCardHeight,
            cardBackground: effectiveBackground,
            hideGuides: true,
            highlightUnmatched: true,
          });
          imgData2 = canvas2.toDataURL('image/jpeg', 0.98);
          doc.addImage(imgData2, 'JPEG', slot2.x, slot2.y, slot2.width, slot2.height, undefined, 'FAST');
        }

        // Optional watermark on downloadable PDF only (never on physical PVC tray printHtml)
        if (watermarkEnabled && watermarkText.trim()) {
          drawPdfWatermark(doc, watermarkText, watermarkOpacity);
        }

        // Small single footer on PDF (timestamp + tenant brand)
        if (showFooterOnProof && watermarkEnabled) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(148, 163, 184);
          doc.text(
            `${businessName?.trim() || 'ID Studio'}  •  ${timestampStr}`,
            105,
            291,
            { align: 'center' }
          );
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
        `${activeBatch?.name || 'Batch'} - Tray Cards`
      );

      const filename = buildUniquePdfFilename(activeBatch?.name || 'Batch', 'Tray_ID_Cards', exportTime);

      setPrintModalState((prev) => ({
        ...prev,
        timeRemaining: 'Finalizing...',
        statusMessage: `Compiling unique PDF: ${filename}...`,
      }));

      const result = await preparePdfDocument(doc, filename, printHtml);
      setDocResult(result);
      markRecordsPrinted(validRecords.map((r) => r.id));
      void window.electronAPI?.auditAppend?.({
        timestamp: exportTime.toISOString(),
        action: 'pdf_tray',
        batchName: activeBatch?.name || 'Batch',
        cardCount: validRecords.length,
        filename,
        watermarked: watermarkEnabled,
      });

      if (!result.isElectron) {
        doc.save(filename);
      }

      setPrintModalState((prev) => ({
        ...prev,
        isCompleted: true,
        timeRemaining: undefined,
        statusMessage: `Exported ${validRecords.length} cards across ${totalTrays} tray sheets (${timestampStr}).`,
        savedFilename: filename,
      }));
    } catch (err) {
      console.error('Error generating batch PDF:', err);
      showErrorToast('Failed to export batch PDF.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const [isExportingTestSheet, setIsExportingTestSheet] = useState(false);

  const handlePrintTestSheet = async () => {
    try {
      const exportTime = new Date();
      setIsExportingTestSheet(true);
      setPrintModalState({
        isOpen: true,
        title: 'Generating Calibration Sheet',
        subtitle: `Hardware Profile: ${activeProfile.name}`,
        statusMessage: 'Rendering 600 DPI cards and millimeter registration marks...',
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

      const filename = buildUniquePdfFilename(activeProfile.name, 'Calibration', exportTime);

      setPrintModalState((prev) => ({
        ...prev,
        statusMessage: `Compiling calibration document: ${filename}...`,
      }));

      const result = await preparePdfDocument(doc, filename, printHtml);
      setDocResult(result);
      markRecordsPrinted(validRecords.map((r) => r.id));
      void window.electronAPI?.auditAppend?.({
        timestamp: exportTime.toISOString(),
        action: 'pdf_calibration',
        batchName: activeBatch?.name || activeProfile.name,
        cardCount: 2,
        filename,
      });

      if (!result.isElectron) {
        doc.save(filename);
      }

      setPrintModalState((prev) => ({
        ...prev,
        isCompleted: true,
        statusMessage: 'Calibration test sheet ready for physical tray measurement!',
        savedFilename: filename,
      }));
    } catch (err) {
      console.error('Error generating calibration test sheet:', err);
      showErrorToast('Failed to generate calibration test sheet.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExportingTestSheet(false);
    }
  };

  const handleExportA4ProofSheetPdf = async () => {
    if (validRecords.length === 0) {
      showErrorToast('No valid records to export. Ensure records have matched photos.');
      return;
    }

    const exportTime = new Date();
    const timestampStr = formatRealTimeTimestamp(exportTime);
    setIsExporting(true);
    setExportProgress({ current: 0, total: totalProofPages });
    setPrintModalState({
      isOpen: true,
      title: 'Generating A4 Proof Sheet',
      subtitle: `${activeBatch?.name || 'Batch'} (${validRecords.length} cards)`,
      statusMessage: 'Initializing A4 proof & filing sheet layout...',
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
        cardWidthMm: effectiveCardWidth,
        cardHeightMm: effectiveCardHeight,
        cardBackground: effectiveBackground,
        options: {
          filingMarginSide: proofFilingMargin,
          showCaptions: proofShowCaptions,
          showCardBorders: proofShowCardBorders,
          branding: {
            businessName,
            taglineOrContact,
            logoDataUrl,
            showFooter: showFooterOnProof,
          },
          watermark: {
            enabled: watermarkEnabled,
            text: watermarkText,
            opacity: watermarkOpacity,
          },
          timestampStr,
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
            statusMessage: `Rendering A4 Proof Sheet ${current} of ${total} (8 cards/page)...`,
          }));
        },
      });

      const filename = buildUniquePdfFilename(activeBatch?.name || 'Batch', 'A4_Proof_Sheet', exportTime);

      setPrintModalState((prev) => ({
        ...prev,
        timeRemaining: 'Finalizing...',
        statusMessage: `Compiling unique PDF: ${filename}...`,
      }));

      const result = await preparePdfDocument(doc, filename, printHtml);
      setDocResult(result);
      markRecordsPrinted(validRecords.map((r) => r.id));
      void window.electronAPI?.auditAppend?.({
        timestamp: exportTime.toISOString(),
        action: 'pdf_proof',
        batchName: activeBatch?.name || 'Batch',
        cardCount: validRecords.length,
        filename,
        watermarked: watermarkEnabled,
      });

      if (!result.isElectron) {
        doc.save(filename);
      }

      setPrintModalState((prev) => ({
        ...prev,
        isCompleted: true,
        timeRemaining: undefined,
        statusMessage: `Exported ${validRecords.length} cards across ${totalProofPages} A4 proof sheets (${timestampStr}).`,
        savedFilename: filename,
      }));
    } catch (err) {
      console.error('Error generating proof sheet PDF:', err);
      showErrorToast('Failed to export A4 proof sheet PDF.');
      setPrintModalState((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  return (
    <div className="flex h-full w-full bg-slate-50 text-slate-800 select-none relative">
      {statusError && (
        <div className="absolute top-3 right-6 z-50 bg-rose-600 text-white text-xs px-4 py-2 rounded-full shadow-2xl font-medium flex items-center gap-2">
          <AlertCircle size={14} />
          {statusError}
        </div>
      )}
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
              {batches.length === 0 ? (
                <option value="">No Batch Loaded</option>
              ) : (
                batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.rows.length} total, {b.rows.filter((r) => r.status === 'valid').length} valid)
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Card Side (Front / Back) & Reprint Scope */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            {hasBackDesign && (
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Card Side
                </label>
                <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setPrintSide('front')}
                    className={`py-1 rounded text-xs font-semibold transition-colors ${
                      printSide === 'front' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Front Side
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintSide('back')}
                    className={`py-1 rounded text-xs font-semibold transition-colors ${
                      printSide === 'back' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Back Side
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Print Scope ({validRecords.length} selected)
              </label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                {(['all', 'range', 'pick'] as const).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setPrintScope(scope)}
                    className={`py-1 rounded text-[11px] font-semibold capitalize transition-colors ${
                      printScope === scope ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {scope === 'all' ? 'All' : scope === 'range' ? 'Range' : 'Pick'}
                  </button>
                ))}
              </div>

              {printScope === 'range' && (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5">From Card #</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, allValidRecords.length)}
                      value={rangeFrom}
                      onChange={(e) => setRangeFrom(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs text-center font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5">To Card #</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, allValidRecords.length)}
                      value={rangeTo}
                      onChange={(e) => setRangeTo(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs text-center font-mono"
                    />
                  </div>
                </div>
              )}

              {printScope === 'pick' && (
                <div className="mt-2 border border-slate-200 rounded-lg bg-slate-50 p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <input
                      type="text"
                      value={pickSearch}
                      onChange={(e) => setPickSearch(e.target.value)}
                      placeholder="Filter name / ADM..."
                      className="flex-1 bg-white border border-slate-200 rounded px-2 py-1 text-[11px] outline-none focus:border-blue-500"
                    />
                    {pickedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPickedIds([])}
                        className="text-[10px] text-rose-600 font-semibold px-1.5"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                    {allValidRecords
                      .filter((r) => {
                        if (!pickSearch.trim()) return true;
                        const q = pickSearch.toLowerCase().trim();
                        return (
                          String(r.name || '').toLowerCase().includes(q) ||
                          String(r.admNo || '').toLowerCase().includes(q)
                        );
                      })
                      .map((r) => {
                        const checked = pickedIds.includes(r.id);
                        return (
                          <label
                            key={r.id}
                            className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer hover:bg-white px-1.5 py-0.5 rounded"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setPickedIds((prev) =>
                                  checked ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                                )
                              }
                              className="rounded text-blue-600"
                            />
                            <span className="truncate flex-1">{r.name || 'Student'}</span>
                            <span className="font-mono text-[10px] text-slate-400">{r.admNo || ''}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Electron System Printer & Copies Selector */}
          {isElectronEnv && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Target Printer
                </label>
                <button
                  type="button"
                  onClick={refreshPrinters}
                  className="text-[10px] text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                  title="Refresh System Printers"
                >
                  <RefreshCw size={10} /> Refresh
                </button>
              </div>
              <select
                value={selectedPrinter}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedPrinter(val);
                  updateProfile(activeProfile.id, { preferredPrinter: val || undefined });
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 outline-none hover:border-slate-300 focus:bg-white focus:border-blue-500 shadow-xs font-medium"
              >
                <option value="">System Print Dialog (Ask Every Time)</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName}{p.isDefault ? ' (Default)' : ''}
                  </option>
                ))}
              </select>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!selectedPrinter}
                    checked={Boolean(selectedPrinter && silentPrint)}
                    onChange={(e) => setSilentPrint(e.target.checked)}
                    className="rounded text-blue-600 disabled:opacity-40"
                  />
                  <span>Silent Direct Print</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500">Copies:</span>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={printCopies}
                    onChange={(e) => setPrintCopies(Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)))}
                    className="w-12 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-xs text-center font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {printFormat === 'pvc_tray' ? (
            /* ========================================================= */
            /* HARDWARE PVC TRAY PROFILE SELECTION                       */
            /* ========================================================= */
            <>
              {/* Active Saved Hardware Profile Selector */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Calibration Profile
                  </label>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                    Epson Tray
                  </span>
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
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  Edit, persist, or share tray offsets in <strong>Settings → Hardware Profiles</strong> or launch the <strong>Wizard</strong> above.
                </p>
              </div>

              {/* Read-Only Active Anchor Summary */}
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
                    {slot1Bounds.width.toFixed(1)} × {slot1Bounds.height.toFixed(1)} mm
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

          {/* Optional PDF Watermark Controls (For Downloaded PDFs) */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer">
              <span>PDF Watermark (Optional)</span>
              <input
                type="checkbox"
                checked={watermarkEnabled}
                onChange={(e) => setWatermarkEnabled(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
            </label>
            {watermarkEnabled && (
              <div className="space-y-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="PROOF COPY — NOT FOR PRODUCTION"
                  className="w-full bg-white border border-slate-200 rounded px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-blue-500"
                />
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span>Opacity: {Math.round(watermarkOpacity * 100)}%</span>
                  <input
                    type="range"
                    min={0.06}
                    max={0.35}
                    step={0.02}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                    className="w-24 accent-blue-600"
                  />
                </div>
              </div>
            )}
            <p className="text-[10px] text-slate-400 leading-snug">
              Applied to downloaded PDFs only; physical PVC tray prints remain clean.
            </p>
          </div>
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

              {/* Sheet Header (Clean, Minimal) */}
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
                      {activeBatch?.name || 'Default Batch'} — Proof &amp; Verification Sheet
                    </h3>
                    <p className="text-[9px] text-slate-500 mt-0.5 font-medium">
                      {validRecords.length} Cards &nbsp;|&nbsp; {liveTimestamp}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      Page {currentProofPage} of {totalProofPages}
                    </span>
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

              {/* Optional Diagonal Watermark Preview Overlay */}
              {watermarkEnabled && watermarkText.trim() && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
                  <div
                    className="font-black uppercase tracking-widest whitespace-nowrap"
                    style={{
                      transform: 'rotate(-38deg)',
                      fontSize: watermarkText.length > 26 ? '24pt' : '32pt',
                      color: `rgba(51, 65, 85, ${watermarkOpacity})`,
                    }}
                  >
                    {watermarkText}
                  </div>
                </div>
              )}

              {/* Single Small Tenant Branding Footer */}
              {showFooterOnProof && (
                <div
                  className="absolute text-slate-500 text-[8px] border-t border-slate-200 pt-1 flex justify-between items-center"
                  style={{
                    bottom: '7mm',
                    left: proofFilingMargin === 'left' ? '22mm' : '12mm',
                    right: proofFilingMargin === 'right' ? '22mm' : '12mm',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    {logoDataUrl && (
                      <img src={logoDataUrl} alt="Logo" className="w-3.5 h-3.5 object-contain" />
                    )}
                    <span>
                      {businessName?.trim() || 'Proof Copy'}
                      {taglineOrContact?.trim() ? ` • ${taglineOrContact.trim()}` : ''}
                    </span>
                  </span>
                  <span className="text-slate-400 font-mono">Generated: {liveTimestamp}</span>
                </div>
              )}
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
              <div
                className={`${
                  effectiveCardHeight > effectiveCardWidth
                    ? 'w-[315px] aspect-[54/86]'
                    : 'w-[500px] aspect-[86/54]'
                } bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden flex items-center justify-center`}
              >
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
        onSaveDocument={docResult ? handleSavePdfDocument : undefined}
        onPrintDirect={docResult ? handlePrintDirect : undefined}
      />
    </div>
  );
}
