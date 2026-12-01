import { useState, useRef, useEffect, useMemo } from 'react';
import { useDataStore, type StatusFilter } from '@/store/useDataStore';
import { useDesignStore, createUniqueId } from '@/store/useDesignStore';
import {
  parseExcelPreview,
  buildStudentRecordsFromExcel,
  exportExceptionReport,
  exportBatchToExcel,
  type ExcelPreviewResult,
} from '@/services/excelService';
import { importWhizBatchArchive } from '@/services/packageService';
import { matchPhotosToRecords, matchBrowserPhotosToRecords } from '@/services/photoMatcher';
import {
  renderCardToCanvas,
  downloadCanvasAsPng,
  CR80_WIDTH_600DPI,
  CR80_HEIGHT_600DPI,
} from '@/services/cardRenderer';
import { SinglePreviewModal } from '@/components/modals/SinglePreviewModal';
import { EditRecordModal } from '@/components/modals/EditRecordModal';
import { CropReviewModal } from '@/components/modals/CropReviewModal';
import { ShareBatchModal } from '@/components/modals/ShareBatchModal';
import {
  UploadCloud,
  Folder,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  Plus,
  Search,
  FileSpreadsheet,
  Layers,
  Eye,
  Download,
  Edit3,
  FolderKanban,
  LayoutGrid,
  Table,
  Users,
  Clock,
  ArrowLeft,
  Share2,
  Crop,
  Split,
  Link2,
  PackageOpen,
  Radio,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';

export function DataManager() {
  const {
    batches,
    activeBatchId,
    createBatch,
    selectBatch,
    deleteBatch,
    renameBatch,
    assignTemplateToBatch,
    rows,
    columns,
    addRow,
    updateRow,
    deleteRow,
    deleteRows,
    resetRecordsPrintStatus,
    splitActiveBatchByColumn,
    updatePhotoAdjustments,
    replacePhoto,
    setPhotoDirectory,
    activeRowIndex,
    setActiveRowIndex,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    setRows,
  } = useDataStore();

  const { nodes, savedTemplates, templateName, cardWidth, cardHeight, frontBackground } = useDesignStore();

  const [viewMode, setViewMode] = useState<'table' | 'batches'>('batches');
  const [batchSearchQuery, setBatchSearchQuery] = useState('');
  const [batchToRename, setBatchToRename] = useState<{ id: string; name: string } | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [batchToDelete, setBatchToDelete] = useState<{ id: string; name: string; count: number } | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [pendingExcelPreview, setPendingExcelPreview] = useState<ExcelPreviewResult | null>(null);
  const [mapNameCol, setMapNameCol] = useState('');
  const [mapIdCol, setMapIdCol] = useState('');
  const [batchNameInput, setBatchNameInput] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [showSinglePreview, setShowSinglePreview] = useState(false);
  const [showEditRecord, setShowEditRecord] = useState(false);
  const [showCropReview, setShowCropReview] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitColumn, setSplitColumn] = useState('');
  const [showLinkImportModal, setShowLinkImportModal] = useState(false);
  const [linkImportInput, setLinkImportInput] = useState('');
  const [isImportingLink, setIsImportingLink] = useState(false);
  const [isWatchingFolder, setIsWatchingFolder] = useState(false);
  const [showImportMenu, setShowImportMenu] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [sidebarPreviewUrl, setSidebarPreviewUrl] = useState<string | null>(null);
  const [isMatchingPhotos, setIsMatchingPhotos] = useState(false);
  const [isExportingPngs, setIsExportingPngs] = useState(false);
  const [dragOverRowId, setDragOverRowId] = useState<string | null>(null);
  const [statusNotification, setStatusNotification] = useState<{ message: string; type: 'info' | 'error' } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const whizBatchInputRef = useRef<HTMLInputElement>(null);
  const importMenuRef = useRef<HTMLDivElement>(null);
  const sidebarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!showImportMenu) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target as Node)) {
        setShowImportMenu(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [showImportMenu]);

  const activeBatch = batches.find((b) => b.id === activeBatchId) || batches[0];
  const activeRecord = rows[activeRowIndex] || rows[0];

  // Resolve nodes and dimensions to render: if batch has an assigned template, use that template
  const batchTemplate = activeBatch?.templateId
    ? savedTemplates.find((t) => t.id === activeBatch.templateId)
    : null;
  const effectiveNodes = batchTemplate?.nodes?.length ? batchTemplate.nodes : nodes;
  const effectiveCardWidth = batchTemplate?.cardWidth || cardWidth;
  const effectiveCardHeight = batchTemplate?.cardHeight || cardHeight;
  const effectiveCardBackground = batchTemplate?.frontBackground || frontBackground;

  const showNotification = (message: string, type: 'info' | 'error' = 'info') => {
    setStatusNotification({ message, type });
    setTimeout(() => setStatusNotification(null), 4000);
  };

  // Render sidebar card preview whenever active record or design changes
  useEffect(() => {
    let isCancelled = false;
    if (activeRecord && rows.length > 0) {
      const isPortrait = effectiveCardHeight > effectiveCardWidth;
      renderCardToCanvas(effectiveNodes, activeRecord, {
        widthPx: isPortrait ? 319 : 508,
        heightPx: isPortrait ? 508 : 319,
        cardWidthMm: effectiveCardWidth,
        cardHeightMm: effectiveCardHeight,
        cardBackground: effectiveCardBackground,
        hideGuides: true,
      })
        .then((canvas) => {
          if (!isCancelled) {
            sidebarCanvasRef.current = canvas;
            setSidebarPreviewUrl(canvas.toDataURL('image/png'));
          }
        })
        .catch((err) => console.warn('Sidebar render error', err));
    } else {
      Promise.resolve().then(() => {
        if (!isCancelled) {
          sidebarCanvasRef.current = null;
          setSidebarPreviewUrl(null);
        }
      });
    }
    return () => {
      isCancelled = true;
    };
  }, [activeRecord, activeRowIndex, effectiveNodes, effectiveCardWidth, effectiveCardHeight, effectiveCardBackground, rows]);

  // Excel drag and drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      prepareExcelFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      prepareExcelFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const prepareExcelFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = e.target?.result;
      if (data) {
        try {
          const preview = parseExcelPreview(data as ArrayBuffer);
          if (preview.rawRows.length === 0) {
            showNotification('The selected spreadsheet is empty.', 'error');
            return;
          }
          setPendingExcelPreview(preview);
          setMapNameCol(preview.detectedNameCol);
          setMapIdCol(preview.detectedIdCol);
          const defaultName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
          setBatchNameInput(defaultName);
          setShowBatchModal(true);
        } catch (err) {
          console.error('Failed to parse Excel file', err);
          showNotification('Error parsing Excel file. Ensure it is a valid .xlsx, .xls, or .csv document.', 'error');
        }
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // FSD §1.2: Modal prompts user to enter Batch Name + Column Mapping
  const handleConfirmBatchCreation = () => {
    if (!pendingExcelPreview) return;
    try {
      const parsedRows = buildStudentRecordsFromExcel(
        pendingExcelPreview.rawRows,
        pendingExcelPreview.columns,
        { nameColumn: mapNameCol, idColumn: mapIdCol }
      );
      const chosenTemplate = savedTemplates.find((t) => t.id === selectedTemplateId);
      const newBatch = createBatch(
        batchNameInput || 'New Batch',
        pendingExcelPreview.columns,
        parsedRows,
        chosenTemplate?.id,
        chosenTemplate?.name || templateName
      );
      setShowBatchModal(false);
      setPendingExcelPreview(null);
      setViewMode('table');
      showNotification(`Batch "${newBatch.name}" created with ${parsedRows.length} records!`);
    } catch (err) {
      console.error('Failed to build batch', err);
      showNotification('Error creating batch from spreadsheet.', 'error');
    }
  };

  const handleDropPhotoOnRecord = (rowId: string, file: File) => {
    if (!file.type.startsWith('image/')) {
      showNotification('Drop an image file (.png, .jpg, .webp) to attach a photo.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      if (dataUrl) {
        updateRow(rowId, {
          photoSrc: dataUrl,
          status: 'valid',
          failureReason: undefined,
        });
        showNotification('Photo attached and record marked valid!');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportAllPngs = async () => {
    const valid = rows.filter((r) => r.status !== 'failed' && Boolean(r.photoSrc));
    if (valid.length === 0) {
      showNotification('No valid records with photos to export.', 'error');
      return;
    }

    const isPortrait = effectiveCardHeight > effectiveCardWidth;
    const widthPx = isPortrait ? CR80_HEIGHT_600DPI : CR80_WIDTH_600DPI;
    const heightPx = isPortrait ? CR80_WIDTH_600DPI : CR80_HEIGHT_600DPI;

    if (typeof window !== 'undefined' && window.electronAPI?.writeFileBase64) {
      const res = await window.electronAPI.showOpenDialog({
        title: 'Select Destination Folder for 600 DPI Card PNGs',
        properties: ['openDirectory', 'createDirectory'],
      });
      if (res.canceled || !res.filePaths?.[0]) return;
      const destDir = res.filePaths[0].replace(/[\\/]+$/, '');

      setIsExportingPngs(true);
      try {
        let exported = 0;
        for (let i = 0; i < valid.length; i++) {
          const rec = valid[i];
          const canvas = await renderCardToCanvas(effectiveNodes, rec, {
            widthPx,
            heightPx,
            cardWidthMm: effectiveCardWidth,
            cardHeightMm: effectiveCardHeight,
            cardBackground: effectiveCardBackground,
            hideGuides: true,
          });
          const dataUrl = canvas.toDataURL('image/png');
          const base64 = dataUrl.split(',')[1];
          const safeAdm = (rec.admNo || `card_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
          const safeName = (rec.name || 'student').replace(/[^a-zA-Z0-9_-]/g, '_');
          const targetPath = `${destDir}/${safeAdm}_${safeName}.png`;
          await window.electronAPI.writeFileBase64(targetPath, base64);
          exported++;
        }
        showNotification(`Exported ${exported} 600 DPI PNGs to ${destDir}`);
      } catch (err) {
        console.error('Batch PNG export failed:', err);
        showNotification('Failed to export batch PNGs.', 'error');
      } finally {
        setIsExportingPngs(false);
      }
      return;
    }

    // Browser fallback: download first 10 or sequential
    setIsExportingPngs(true);
    try {
      for (let i = 0; i < valid.length; i++) {
        const rec = valid[i];
        const canvas = await renderCardToCanvas(effectiveNodes, rec, {
          widthPx,
          heightPx,
          cardWidthMm: effectiveCardWidth,
          cardHeightMm: effectiveCardHeight,
          cardBackground: effectiveCardBackground,
          hideGuides: true,
        });
        const safeAdm = (rec.admNo || `card_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
        downloadCanvasAsPng(canvas, `${safeAdm}_CR80.png`);
      }
      showNotification(`Downloaded ${valid.length} 600 DPI card PNGs!`);
    } finally {
      setIsExportingPngs(false);
    }
  };

  // Match Photos (FSD §1.2 & §2.2)
  const handleMatchPhotos = async () => {
    if (rows.length === 0) {
      showNotification('Please import student records before matching photos.', 'error');
      return;
    }

    // Try native Electron folder picker
    if (typeof window !== 'undefined' && window.electronAPI) {
      try {
        const res = await window.electronAPI.showOpenDialog({
          title: 'Select Folder Containing Student Photos',
          properties: ['openDirectory'],
        });

        if (!res.canceled && res.filePaths && res.filePaths.length > 0) {
          const selectedPath = res.filePaths[0];
          setPhotoDirectory(selectedPath);
          setIsMatchingPhotos(true);
          const result = await matchPhotosToRecords(selectedPath, rows);
          setRows(result.updatedRows);
          setIsMatchingPhotos(false);
          showNotification(
            `Matched ${result.matchedCount} photos! (${result.unmatchedCount} missing photos)`
          );
          return;
        }
      } catch (err) {
        console.warn('Native folder dialog error, falling back to browser folder picker', err);
      }
    }

    // Browser fallback folder picker
    folderInputRef.current?.click();
  };

  const handleBrowserFolderSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsMatchingPhotos(true);
    setPhotoDirectory('Browser Uploaded Folder');
    const result = await matchBrowserPhotosToRecords(files, rows);
    setRows(result.updatedRows);
    setIsMatchingPhotos(false);
    showNotification(
      `Matched ${result.matchedCount} photos! (${result.unmatchedCount} missing photos)`
    );
    e.target.value = '';
  };

  // Filter & Search records
  const filteredRows = rows.filter((row) => {
    // Status filter
    if (statusFilter === 'valid' && row.status !== 'valid') return false;
    if (statusFilter === 'failed' && row.status !== 'failed') return false;
    if (statusFilter === 'pending' && row.status !== 'pending' && row.status != null) return false;
    if (statusFilter === 'unprinted' && (row.status !== 'valid' || (row.printCount || 0) > 0)) return false;
    if (statusFilter === 'printed' && !(row.printCount && row.printCount > 0)) return false;

    // Search query (matches Name or ADM_NO)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const nameMatch = row.name ? String(row.name).toLowerCase().includes(q) : false;
      const admMatch = row.admNo ? String(row.admNo).toLowerCase().includes(q) : false;
      const anyFieldMatch = Object.values(row).some(
        (val) => val != null && String(val).toLowerCase().includes(q)
      );
      return nameMatch || admMatch || anyFieldMatch;
    }

    return true;
  });

  const filteredBatches = batches.filter((b) => {
    if (!batchSearchQuery.trim()) return true;
    return b.name.toLowerCase().includes(batchSearchQuery.toLowerCase().trim());
  });

  const validCount = rows.filter((r) => r.status === 'valid').length;
  const failedCount = rows.filter((r) => r.status === 'failed').length;
  const unprintedCount = rows.filter((r) => r.status === 'valid' && (r.printCount || 0) === 0).length;
  const printedCount = rows.filter((r) => (r.printCount || 0) > 0).length;

  const duplicateAdmNos = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rows) {
      const key = (r.admNo || '').trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, v] of counts.entries()) {
      if (v > 1) dups.add(k);
    }
    return dups;
  }, [rows]);

  // Live Electron photo folder watcher
  useEffect(() => {
    const dir = activeBatch?.photoDirectory;
    const api = window.electronAPI;
    if (!isWatchingFolder || !dir || !api?.watchDir || !api?.onDirChanged) return;

    let cancelled = false;
    api.watchDir(dir).catch(() => {});
    const unsub = api.onDirChanged(async (changedDir) => {
      if (cancelled) return;
      const currRows = useDataStore.getState().rows;
      const result = await matchPhotosToRecords(changedDir, currRows);
      if (!cancelled) {
        useDataStore.getState().setRows(result.updatedRows);
        showNotification(`Live Watch matched ${result.matchedCount} photos!`);
      }
    });

    return () => {
      cancelled = true;
      unsub();
      api.unwatchDir?.().catch(() => {});
    };
  }, [isWatchingFolder, activeBatch?.photoDirectory]);

  const handleImportWhizBatchBytes = (bytes: Uint8Array) => {
    try {
      const imported = importWhizBatchArchive(bytes);
      let tplId: string | undefined;
      let tplName: string | undefined;
      if (imported.template) {
        const ds = useDesignStore.getState();
        ds.loadFromWid(imported.template);
        const saved = ds.saveTemplate(imported.template.templateName);
        tplId = saved.id;
        tplName = saved.name;
      }
      createBatch(imported.batchName, imported.columns, imported.rows, tplId, tplName);
      setViewMode('table');
      showNotification(`Imported batch package "${imported.batchName}" (${imported.rows.length} cards)!`);
    } catch (err) {
      console.error('Failed to import .whizbatch:', err);
      showNotification('Invalid or corrupted .whizbatch package.', 'error');
    }
  };

  const handleWhizBatchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const buf = evt.target?.result as ArrayBuffer;
      if (buf) handleImportWhizBatchBytes(new Uint8Array(buf));
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleConfirmLinkImport = async () => {
    const raw = linkImportInput.trim();
    if (!raw) return;
    let targetUrl = raw;
    if (raw.toLowerCase().startsWith('whizid://')) {
      try {
        targetUrl = new URL(raw).searchParams.get('url') || '';
      } catch {
        targetUrl = '';
      }
    }
    if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
      showNotification('Enter a valid http:// LAN share link or whizid:// link.', 'error');
      return;
    }

    setIsImportingLink(true);
    try {
      let bytes: Uint8Array;
      let filename = targetUrl;
      if (window.electronAPI?.fetchRemotePackage) {
        const res = await window.electronAPI.fetchRemotePackage(targetUrl);
        const bin = atob(res.base64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        filename = res.filename;
      } else {
        const resp = await fetch(targetUrl);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        bytes = new Uint8Array(await resp.arrayBuffer());
      }

      if (filename.toLowerCase().endsWith('.wid')) {
        const loaded = useDesignStore.getState().loadFromWid(bytes);
        if (loaded) {
          showNotification(`Imported template "${useDesignStore.getState().templateName}"!`);
          setShowLinkImportModal(false);
          setLinkImportInput('');
        } else {
          showNotification('Failed to parse shared .wid file.', 'error');
        }
      } else {
        handleImportWhizBatchBytes(bytes);
        setShowLinkImportModal(false);
        setLinkImportInput('');
      }
    } catch (err) {
      console.error('Remote import failed:', err);
      showNotification('Could not download from share link.', 'error');
    } finally {
      setIsImportingLink(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 text-slate-800 select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleFileInputChange}
      />
      <input
        ref={whizBatchInputRef}
        type="file"
        accept=".whizbatch,.zip"
        className="hidden"
        onChange={handleWhizBatchInputChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        // @ts-ignore
        webkitdirectory="true"
        directory=""
        multiple
        className="hidden"
        onChange={handleBrowserFolderSelect}
      />

      {statusNotification && (
        <div
          className={`absolute top-2 right-6 z-50 text-white text-xs px-4 py-2 rounded-full shadow-2xl font-medium animate-fade-in flex items-center gap-2 ${
            statusNotification.type === 'error' ? 'bg-rose-600' : 'bg-blue-600'
          }`}
        >
          {statusNotification.type === 'error' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
          {statusNotification.message}
        </div>
      )}

      {/* Spacious Two-Row Top Header & Batch Context Bar */}
      <div className="bg-white border-b border-slate-200 shadow-xs px-5 py-2.5 flex-shrink-0 flex flex-col gap-2">
        {/* Row 1: Title, Mode Tabs, & Primary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg border border-blue-100 shrink-0">
                <FileSpreadsheet size={18} />
              </div>
              <h2 className="text-sm font-bold text-slate-800 whitespace-nowrap">
                Batch & Data Manager
              </h2>
            </div>

            {/* View Mode Switcher Pill */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 shrink-0">
              <button
                onClick={() => setViewMode('batches')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${
                  viewMode === 'batches'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid size={13} />
                <span>Batches</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                    viewMode === 'batches'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {batches.length}
                </span>
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table size={13} />
                <span>Records Table</span>
              </button>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleMatchPhotos}
              disabled={isMatchingPhotos}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors shadow-sm disabled:opacity-50"
            >
              <Folder size={14} />
              {isMatchingPhotos ? 'Matching...' : 'Match Photos'}
            </button>

            {activeBatch?.photoDirectory && typeof window !== 'undefined' && Boolean(window.electronAPI?.watchDir) && (
              <button
                onClick={() => setIsWatchingFolder((w) => !w)}
                title={isWatchingFolder ? `Watching ${activeBatch.photoDirectory} for new photos` : 'Auto-watch linked photo folder for live arrivals'}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                  isWatchingFolder
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                }`}
              >
                <Radio size={13} className={isWatchingFolder ? 'animate-pulse' : ''} />
                {isWatchingFolder ? 'Watching' : 'Auto-Watch'}
              </button>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border border-slate-200"
            >
              <UploadCloud size={14} /> Import Excel
            </button>

            {/* Open .whizbatch / Link Dropdown */}
            <div ref={importMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowImportMenu((open) => !open)}
                className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border border-slate-200"
              >
                <PackageOpen size={14} />
                <span>Open</span>
                <ChevronDown size={13} />
              </button>
              {showImportMenu && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportMenu(false);
                      whizBatchInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2"
                  >
                    <PackageOpen size={14} /> Open .whizbatch File
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportMenu(false);
                      setShowLinkImportModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2"
                  >
                    <Link2 size={14} /> Open Wi-Fi / URL Link
                  </button>
                </div>
              )}
            </div>

            {activeBatch && (
              <button
                onClick={() => setShowShareModal(true)}
                className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border border-emerald-200"
                title="Export compact .whizbatch package, Wi-Fi QR link, or verification HTML"
              >
                <Share2 size={14} /> Share Batch
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Active Batch Selector, Assigned Card Template, & Save Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-slate-500 font-medium whitespace-nowrap">Active Batch:</span>
            <select
              value={activeBatchId || ''}
              onChange={(e) => {
                selectBatch(e.target.value);
                setViewMode('table');
              }}
              className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-800 font-semibold outline-none min-w-[190px] max-w-[300px] hover:border-slate-300 focus:border-blue-500 shadow-xs"
            >
              {batches.length === 0 ? (
                <option value="">No Batch Loaded</option>
              ) : (
                batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.rows.length} records)
                  </option>
                ))
              )}
            </select>
            {activeBatch && (
              <span className="flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-emerald-200 whitespace-nowrap">
                <CheckCircle2 size={11} /> Auto-Saved
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Layers size={14} className="text-slate-400 shrink-0" />
            <span className="text-slate-500 font-medium whitespace-nowrap">Card Template:</span>
            <select
              value={activeBatch?.templateId || ''}
              onChange={(e) => {
                const tpl = savedTemplates.find((t) => t.id === e.target.value);
                if (activeBatch) {
                  assignTemplateToBatch(activeBatch.id, e.target.value, tpl?.name || templateName);
                }
              }}
              className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-800 font-medium outline-none min-w-[180px] max-w-[280px] hover:border-slate-300 focus:border-blue-500 shadow-xs"
            >
              <option value="">Current Design</option>
              {savedTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {viewMode === 'batches' ? (
        <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50 p-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FolderKanban size={22} className="text-blue-600" />
                Production Batches Dashboard
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                All production batches are saved persistently in IndexedDB on this computer. Switch between classes or manage records.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {activeBatch && (
                <button
                  onClick={() => setViewMode('table')}
                  className="flex items-center gap-2 bg-white hover:bg-slate-100 text-slate-700 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 transition-colors shadow-xs"
                >
                  <ArrowLeft size={14} /> Back to Records Table
                </button>
              )}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-sm"
              >
                <Plus size={14} /> Import New Batch
              </button>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                <Layers size={20} />
              </div>
              <div>
                <div className="text-xs text-slate-500 font-medium">Total Batches</div>
                <div className="text-lg font-bold text-slate-900">{batches.length}</div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-3 bg-purple-50 text-purple-600 rounded-lg">
                <Users size={20} />
              </div>
              <div>
                <div className="text-xs text-slate-500 font-medium">Total Cards / Students</div>
                <div className="text-lg font-bold text-slate-900">
                  {batches.reduce((acc, b) => acc + (b.rows?.length || 0), 0)}
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <div className="text-xs text-slate-500 font-medium">Ready with Photo</div>
                <div className="text-lg font-bold text-emerald-600">
                  {batches.reduce((acc, b) => acc + (b.rows?.filter((r) => r.status === 'valid').length || 0), 0)}
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-3 bg-rose-50 text-rose-600 rounded-lg">
                <AlertTriangle size={20} />
              </div>
              <div>
                <div className="text-xs text-slate-500 font-medium">Missing Photos</div>
                <div className="text-lg font-bold text-rose-600">
                  {batches.reduce((acc, b) => acc + (b.rows?.filter((r) => r.status === 'failed' || !r.photoSrc).length || 0), 0)}
                </div>
              </div>
            </div>
          </div>

          {/* Search Bar for Batches */}
          <div className="mb-5 flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search batches by name..."
                value={batchSearchQuery}
                onChange={(e) => setBatchSearchQuery(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500 shadow-xs"
              />
            </div>
            <div className="text-xs text-slate-500">
              Showing {filteredBatches.length} of {batches.length} batches
            </div>
          </div>

          {/* Batches Grid */}
          {filteredBatches.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white rounded-xl border border-dashed border-slate-300">
              <div className="p-4 bg-slate-100 text-slate-400 rounded-full mb-3">
                <Layers size={36} />
              </div>
              <h3 className="text-sm font-bold text-slate-700 mb-1">
                {batches.length === 0 ? 'No Batches Created Yet' : 'No Batches Matched'}
              </h3>
              <p className="text-xs text-slate-500 mb-4 text-center max-w-md">
                {batches.length === 0
                  ? 'Import your first Excel spreadsheet to create a student batch and start producing ID cards.'
                  : `No batches found matching "${batchSearchQuery}". Try a different search term.`}
              </p>
              {batches.length === 0 ? (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-xs"
                >
                  Import Excel Spreadsheet
                </button>
              ) : (
                <button
                  onClick={() => setBatchSearchQuery('')}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-xs font-medium"
                >
                  Clear Search Filter
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredBatches.map((b) => {
                const isActive = b.id === activeBatchId;
                const total = b.rows?.length || 0;
                const valids = b.rows?.filter((r) => r.status === 'valid').length || 0;
                const missing = total - valids;
                const pct = total > 0 ? Math.round((valids / total) * 100) : 0;

                return (
                  <div
                    key={b.id}
                    className={`bg-white rounded-xl border p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                      isActive ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 truncate" title={b.name}>
                              {b.name}
                            </h3>
                            {isActive && (
                              <span className="px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded-full font-bold uppercase tracking-wider shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                            <Clock size={11} />
                            {b.createdAt
                              ? new Date(b.createdAt).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Earlier Batch'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              setBatchToRename({ id: b.id, name: b.name });
                              setRenameInput(b.name);
                            }}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Rename Batch"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            onClick={() =>
                              setBatchToDelete({ id: b.id, name: b.name, count: total })
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Batch"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Template Badge */}
                      <div className="mb-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200">
                          <Layers size={11} className="text-slate-400" />
                          Template: {b.templateName || 'Current Design'}
                        </span>
                      </div>

                      {/* Counts breakdown */}
                      <div className="grid grid-cols-3 gap-2 mb-3 text-center">
                        <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                          <div className="text-[10px] text-slate-500 font-medium">Records</div>
                          <div className="text-xs font-bold text-slate-800">{total}</div>
                        </div>
                        <div className="bg-emerald-50/60 p-2 rounded-lg border border-emerald-100">
                          <div className="text-[10px] text-emerald-700 font-medium">Valid</div>
                          <div className="text-xs font-bold text-emerald-600">{valids}</div>
                        </div>
                        <div className="bg-rose-50/60 p-2 rounded-lg border border-rose-100">
                          <div className="text-[10px] text-rose-700 font-medium">Missing</div>
                          <div className="text-xs font-bold text-rose-600">{missing}</div>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="mb-4">
                        <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                          <span>Photo Match Completion</span>
                          <span className="font-bold text-slate-700">{pct}%</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-emerald-500 h-1.5 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          selectBatch(b.id);
                          setViewMode('table');
                          showNotification(`Opened batch: ${b.name}`);
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs ${
                          isActive
                            ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        <FileSpreadsheet size={13} />
                        {isActive ? 'View Table' : 'Open Batch'}
                      </button>

                      <button
                        onClick={() => {
                          exportBatchToExcel(b.rows, b.columns, b.name);
                          showNotification(`Exported "${b.name}" records to Excel!`);
                        }}
                        className="py-2 px-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                        title="Export all records in this batch as Excel spreadsheet"
                      >
                        <Download size={13} /> Export Excel
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden">
          {/* Main Data Table Area */}
          <div className="flex-1 flex flex-col border-r border-slate-200 overflow-hidden bg-slate-50">
            {rows.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 m-8">
                <div
                  className={`w-full max-w-xl flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl transition-colors ${
                    dragActive
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-slate-300 bg-white shadow-sm hover:border-blue-400'
                  }`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                >
                  <div className="p-4 bg-blue-50 text-blue-600 rounded-full mb-4">
                    <UploadCloud size={40} />
                  </div>
                  <h3 className="text-base font-bold text-slate-800 mb-1">
                    Import Student Records Spreadsheet
                  </h3>
                  <p className="text-xs text-slate-500 mb-5 text-center">
                    Drag & drop your Excel (.xlsx, .xls) or CSV file here to start a new batch.
                  </p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-semibold text-xs transition-colors shadow-sm"
                  >
                    Browse Excel File
                  </button>
                </div>

                {batches.length > 0 && (
                  <div className="w-full max-w-xl mt-6 p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        You have {batches.length} saved batches available
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Switch to an existing batch or manage all batches.
                      </div>
                    </div>
                    <button
                      onClick={() => setViewMode('batches')}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition-colors"
                    >
                      <FolderKanban size={13} /> View Batches Dashboard
                    </button>
                  </div>
                )}
              </div>
            ) : (
            <div className="flex flex-col h-full overflow-hidden">
              {/* Search & Filter Toolbar */}
              <div className="p-3 bg-white border-b border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Search Bar */}
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search
                      size={14}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      placeholder="Search Name or ADM NO..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none w-56 focus:bg-white focus:border-blue-500 shadow-xs"
                    />
                  </div>

                  {/* Status Filter */}
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 outline-none hover:border-slate-300 focus:border-blue-500 shadow-xs font-medium"
                  >
                    <option value="all">All Records ({rows.length})</option>
                    <option value="valid">Valid Cards ({validCount})</option>
                    <option value="unprinted">Unprinted Ready ({unprintedCount})</option>
                    <option value="printed">Already Printed ({printedCount})</option>
                    <option value="failed">Missing Photos ({failedCount})</option>
                    <option value="pending">Pending</option>
                  </select>

                  {duplicateAdmNos.size > 0 && (
                    <span
                      className="px-2 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-semibold flex items-center gap-1"
                      title={`Duplicate ADM NOs detected: ${Array.from(duplicateAdmNos).join(', ')}`}
                    >
                      <AlertTriangle size={12} /> {duplicateAdmNos.size} Duplicate ID{duplicateAdmNos.size > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {/* Batch Tools, Crop QA, Exception Report & Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {selectedRowIds.length > 0 && (
                    <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-lg px-2 py-1">
                      <span className="text-[11px] font-bold text-blue-700">
                        {selectedRowIds.length} selected
                      </span>
                      <button
                        onClick={() => {
                          resetRecordsPrintStatus(selectedRowIds);
                          setSelectedRowIds([]);
                          showNotification('Marked selected records as Unprinted');
                        }}
                        className="text-[11px] px-1.5 py-0.5 rounded bg-white border border-blue-200 text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                        title="Reset print count for selected cards"
                      >
                        <RotateCcw size={11} /> Mark Unprinted
                      </button>
                      <button
                        onClick={() => {
                          deleteRows(selectedRowIds);
                          setSelectedRowIds([]);
                          showNotification('Deleted selected records');
                        }}
                        className="text-[11px] px-1.5 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-700 flex items-center gap-1"
                      >
                        <Trash2 size={11} /> Delete
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => setShowCropReview(true)}
                    disabled={validCount === 0}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors font-medium whitespace-nowrap disabled:opacity-40"
                    title="Inspect auto-cropped portraits & studio backdrops across all records"
                  >
                    <Crop size={13} /> Crop QA Grid
                  </button>

                  <button
                    onClick={() => {
                      setSplitColumn(columns.find((c) => /class|form|stream|dept|department|grade/i.test(c)) || columns[0] || '');
                      setShowSplitModal(true);
                    }}
                    disabled={columns.length === 0 || rows.length < 2}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors font-medium whitespace-nowrap disabled:opacity-40"
                    title="Split batch into sub-batches by Class, Form, or Stream"
                  >
                    <Split size={13} /> Split Batch
                  </button>

                  <button
                    disabled={isExportingPngs || validCount === 0}
                    onClick={handleExportAllPngs}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors font-medium whitespace-nowrap disabled:opacity-40"
                    title="Export all valid cards as 600 DPI PNG images"
                  >
                    <Download size={13} /> {isExportingPngs ? 'Exporting PNGs...' : 'Export All PNGs'}
                  </button>

                  <button
                    onClick={() => {
                      const exported = exportExceptionReport(rows, activeBatch?.name || 'Batch');
                      if (!exported) {
                        showNotification('All records are valid — no exceptions to export.');
                      } else {
                        showNotification('Exported exception report (.xlsx)!');
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors font-medium whitespace-nowrap"
                    title="Export failed records as Excel file"
                  >
                    <Download size={13} /> Exception Report (.xlsx)
                  </button>

                  <button
                    onClick={() => addRow({ id: createUniqueId('row'), status: 'pending' })}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium whitespace-nowrap transition-colors border border-slate-200"
                  >
                    <Plus size={13} /> Add Row
                  </button>
                </div>
              </div>

              {/* Data Table */}
              <div className="flex-1 overflow-auto bg-white">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-slate-600 bg-slate-50 sticky top-0 z-10 shadow-xs border-b border-slate-200 uppercase font-semibold tracking-wider">
                    <tr>
                      <th className="px-2 py-2.5 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={filteredRows.length > 0 && filteredRows.every((r) => selectedRowIds.includes(r.id))}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedRowIds(filteredRows.map((r) => r.id));
                            } else {
                              setSelectedRowIds([]);
                            }
                          }}
                          className="accent-blue-600 cursor-pointer"
                          title="Select all visible rows"
                        />
                      </th>
                      <th className="px-3 py-2.5 w-12 text-center">Status</th>
                      <th className="px-3 py-2.5 w-12 text-center">#</th>
                      <th className="px-3 py-2.5 w-32">ADM NO / Photo ID</th>
                      <th className="px-3 py-2.5">Name</th>
                      <th className="px-2.5 py-2.5 w-20 text-center">Printed</th>
                      {columns
                        .filter((c) => {
                          const norm = c.toLowerCase().replace(/[\s_-]+/g, '');
                          return norm !== 'admno' && norm !== 'adm' && norm !== 'admissionno' && norm !== 'photoid' && norm !== 'photoname' && norm !== 'name';
                        })
                        .map((col) => (
                          <th key={col} className="px-3 py-2.5 font-medium truncate max-w-[180px]">
                            {col}
                          </th>
                        ))}
                      <th className="px-3 py-2.5 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.map((row, idx) => {
                      const isFailed = row.status === 'failed';
                      const isValid = row.status === 'valid';
                      const isSelected = activeRecord?.id === row.id;
                      const realIndex = rows.findIndex((r) => r.id === row.id);

                      return (
                        <tr
                          key={row.id}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverRowId !== row.id) setDragOverRowId(row.id);
                          }}
                          onDragLeave={() => {
                            if (dragOverRowId === row.id) setDragOverRowId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setDragOverRowId(null);
                            const file = e.dataTransfer.files?.[0];
                            if (file) handleDropPhotoOnRecord(row.id, file);
                          }}
                          className={`hover:bg-blue-50/50 cursor-pointer transition-colors group ${
                            dragOverRowId === row.id
                              ? 'bg-emerald-50 ring-2 ring-inset ring-emerald-400'
                              : isSelected
                              ? 'bg-blue-50/80 font-medium'
                              : isFailed
                              ? 'bg-rose-50/60 text-rose-800'
                              : 'bg-white'
                          }`}
                          onClick={() => {
                            if (realIndex >= 0) setActiveRowIndex(realIndex);
                          }}
                        >
                          <td
                            className="px-2 py-2.5 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={selectedRowIds.includes(row.id)}
                              onChange={(e) => {
                                setSelectedRowIds((prev) =>
                                  e.target.checked
                                    ? [...prev, row.id]
                                    : prev.filter((id) => id !== row.id)
                                );
                              }}
                              className="accent-blue-600 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {isFailed ? (
                              <XCircle size={15} className="text-rose-500 mx-auto" />
                            ) : isValid ? (
                              <CheckCircle2 size={15} className="text-emerald-500 mx-auto" />
                            ) : (
                              <AlertTriangle size={15} className="text-amber-500 mx-auto" />
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                            <span>{row.admNo || row.photo_id || row.photoid || row.photoId || '-'}</span>
                            {row.admNo && duplicateAdmNos.has(row.admNo.trim().toLowerCase()) && (
                              <span
                                className="ml-1.5 px-1 py-0.5 text-[9px] bg-amber-100 text-amber-800 rounded font-sans font-bold"
                                title="Duplicate Admission Number"
                              >
                                DUP
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-800">{row.name || '-'}</td>
                          <td className="px-2.5 py-2.5 text-center">
                            {(row.printCount || 0) > 0 ? (
                              <span
                                className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold font-mono"
                                title={row.lastPrintedAt ? `Last printed: ${new Date(row.lastPrintedAt).toLocaleString()}` : undefined}
                              >
                                {row.printCount}×
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>
                          {columns
                            .filter((c) => {
                              const norm = c.toLowerCase().replace(/[\s_-]+/g, '');
                              return norm !== 'admno' && norm !== 'adm' && norm !== 'admissionno' && norm !== 'photoid' && norm !== 'photoname' && norm !== 'name';
                            })
                            .map((col) => (
                              <td
                                key={`${row.id}-${col}`}
                                className="px-3 py-2.5 truncate max-w-[180px] text-slate-600"
                              >
                                {row[col] != null ? String(row[col]) : '-'}
                              </td>
                            ))}
                          <td className="px-3 py-2.5 text-center flex items-center justify-center gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (realIndex >= 0) setActiveRowIndex(realIndex);
                                setShowEditRecord(true);
                              }}
                              className="text-slate-400 hover:text-blue-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Edit Record & Photo"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteRow(row.id);
                              }}
                              className="text-slate-400 hover:text-rose-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Delete Row"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right Live Card Preview Sidebar */}
        <div className="w-80 bg-white flex flex-col flex-shrink-0 border-l border-slate-200 shadow-sm">
          <div className="p-3.5 border-b border-slate-200 font-bold text-xs text-slate-800 flex justify-between items-center bg-white">
            <span>Live Card Preview</span>
            {rows.length > 0 && (
              <button
                onClick={() => setShowSinglePreview(true)}
                className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
              >
                <Eye size={12} /> Full Preview
              </button>
            )}
          </div>

          <div className="flex-1 p-4 flex flex-col items-center justify-start overflow-y-auto">
            {rows.length > 0 && activeRecord ? (
              <div className="w-full space-y-4">
                <div className="text-xs text-slate-500 flex justify-between items-center">
                  <span>
                    Record {activeRowIndex + 1} of {rows.length}
                  </span>
                  <span
                    className={`font-bold ${
                      activeRecord.status === 'valid'
                        ? 'text-emerald-600'
                        : activeRecord.status === 'failed'
                        ? 'text-rose-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {activeRecord.status?.toUpperCase() || 'PENDING'}
                  </span>
                </div>

                {/* Rendered Card Box (supports dropping a photo directly onto the preview) */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragOverRowId !== activeRecord.id) setDragOverRowId(activeRecord.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverRowId === activeRecord.id) setDragOverRowId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverRowId(null);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleDropPhotoOnRecord(activeRecord.id, file);
                  }}
                  title="Drop an image file here to attach/replace photo for this record"
                  className={`${
                    effectiveCardHeight > effectiveCardWidth
                      ? 'w-52 aspect-[54/86] mx-auto'
                      : 'w-full aspect-[86/54]'
                  } bg-slate-100 rounded-xl shadow-md border relative overflow-hidden flex items-center justify-center transition-all ${
                    dragOverRowId === activeRecord.id
                      ? 'border-emerald-500 ring-2 ring-emerald-400'
                      : 'border-slate-200'
                  }`}
                >
                  {sidebarPreviewUrl ? (
                    <img
                      src={sidebarPreviewUrl}
                      alt="Card Preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-slate-400 text-xs">Generating preview...</div>
                  )}

                  {activeRecord.status === 'failed' && (
                    <div className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] px-2 py-0.5 rounded-full shadow font-semibold">
                      {activeRecord.failureReason || 'Missing Photo'}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    onClick={() => setShowEditRecord(true)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors border border-slate-200"
                  >
                    <Edit3 size={13} /> Edit Record
                  </button>

                  <button
                    onClick={() => {
                      if (sidebarCanvasRef.current) {
                        const adm = activeRecord.admNo || `card_${activeRowIndex + 1}`;
                        downloadCanvasAsPng(sidebarCanvasRef.current, `${adm}_CR80.png`);
                      }
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors shadow-sm"
                  >
                    <Download size={13} /> Download PNG
                  </button>
                </div>

                {/* Validation Status Summary */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Record Status
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 font-medium">Admission No:</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {activeRecord.admNo || 'Missing'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 font-medium">Photo Matched:</span>
                      {activeRecord.photoSrc ? (
                        <span className="text-emerald-600 font-semibold flex items-center gap-1">
                          <CheckCircle2 size={13} /> Yes
                        </span>
                      ) : (
                        <span className="text-rose-600 font-semibold flex items-center gap-1">
                          <XCircle size={13} /> No
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-slate-400 text-xs text-center mt-12">
                Import spreadsheet data to view live card previews.
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* New Batch Creation Prompt Modal with Column Mapping (FSD §1.2) */}
      {showBatchModal && pendingExcelPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Create New Batch</h3>
            <p className="text-xs text-slate-500 mb-4">
              Found <strong>{pendingExcelPreview.rawRows.length} rows</strong> across{' '}
              <strong>{pendingExcelPreview.columns.length} columns</strong>. Confirm name & column mapping.
            </p>

            <div className="space-y-3 mb-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Batch Name</label>
                <input
                  type="text"
                  value={batchNameInput}
                  onChange={(e) => setBatchNameInput(e.target.value)}
                  placeholder="e.g., Grade 10 - Class of 2026"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Name Column
                  </label>
                  <select
                    value={mapNameCol}
                    onChange={(e) => setMapNameCol(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Auto-detect</option>
                    {pendingExcelPreview.columns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ADM NO / Photo ID Column
                  </label>
                  <select
                    value={mapIdCol}
                    onChange={(e) => setMapIdCol(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Auto-detect</option>
                    {pendingExcelPreview.columns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign Card Template
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Current Design Template</option>
                  {savedTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowBatchModal(false);
                  setPendingExcelPreview(null);
                }}
                className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmBatchCreation}
                className="px-4 py-2 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm"
              >
                Create Batch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Single Preview Modal */}
      {showSinglePreview && (
        <SinglePreviewModal
          isOpen={showSinglePreview}
          onClose={() => setShowSinglePreview(false)}
          rows={filteredRows}
          columns={columns}
          initialIndex={Math.max(0, filteredRows.findIndex((r) => r.id === activeRecord?.id))}
          onUpdateRow={updateRow}
          batchName={activeBatch?.name || 'Batch'}
        />
      )}

      {/* Edit Record Modal */}
      {showEditRecord && activeRecord && (
        <EditRecordModal
          isOpen={showEditRecord}
          onClose={() => setShowEditRecord(false)}
          record={activeRecord}
          columns={columns}
          onSave={(updates) => updateRow(activeRecord.id, updates)}
        />
      )}

      {/* Rename Batch Modal */}
      {batchToRename && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Rename Production Batch</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter a new name for this batch. All student records will be preserved.
            </p>
            <input
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500 mb-5 font-medium"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && renameInput.trim()) {
                  renameBatch(batchToRename.id, renameInput.trim());
                  showNotification(`Batch renamed to "${renameInput.trim()}"`);
                  setBatchToRename(null);
                }
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setBatchToRename(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (renameInput.trim()) {
                    renameBatch(batchToRename.id, renameInput.trim());
                    showNotification(`Batch renamed to "${renameInput.trim()}"`);
                    setBatchToRename(null);
                  }
                }}
                className="px-4 py-1.5 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors shadow-xs"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Batch Confirmation Modal */}
      {batchToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-2 text-rose-600 mb-2">
              <AlertTriangle size={20} />
              <h3 className="text-base font-bold text-slate-900">Delete Production Batch</h3>
            </div>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to delete <strong className="text-slate-900">"{batchToDelete.name}"</strong>? This will permanently delete <strong>{batchToDelete.count} student records</strong> and their photos from IndexedDB storage.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setBatchToDelete(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteBatch(batchToDelete.id);
                  showNotification(`Batch "${batchToDelete.name}" deleted`);
                  setBatchToDelete(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs bg-rose-600 hover:bg-rose-700 text-white font-semibold transition-colors shadow-xs"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Auto-Crop QA Grid Modal */}
      {showCropReview && (
        <CropReviewModal
          isOpen={showCropReview}
          onClose={() => setShowCropReview(false)}
          rows={rows}
          onUpdateAdjustments={updatePhotoAdjustments}
          onReplacePhoto={replacePhoto}
        />
      )}

      {/* Share Batch / .whizbatch / Wi-Fi Link Modal */}
      {showShareModal && activeBatch && (
        <ShareBatchModal
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
          batch={activeBatch}
          assignedTemplate={batchTemplate}
          onNotify={showNotification}
        />
      )}

      {/* Split Batch by Column Modal */}
      {showSplitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              <Split size={17} className="text-blue-600" /> Split Batch by Column
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Automatically group records from <strong>{activeBatch?.name}</strong> into separate sub-batches (e.g., Form 1, Form 2, or Stream).
            </p>
            <select
              value={splitColumn}
              onChange={(e) => setSplitColumn(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500 mb-5 font-medium"
            >
              {columns.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowSplitModal(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const createdCount = splitActiveBatchByColumn(splitColumn);
                  setShowSplitModal(false);
                  if (createdCount > 0) {
                    setViewMode('batches');
                    showNotification(`Created ${createdCount} sub-batches grouped by "${splitColumn}"!`);
                  } else {
                    showNotification(`All rows share the same "${splitColumn}" value — nothing to split.`);
                  }
                }}
                className="px-4 py-1.5 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Split Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Shared URL / Wi-Fi Link Modal */}
      {showLinkImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              <Link2 size={17} className="text-emerald-600" /> Open Shared Link
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Paste a local Wi-Fi link (<code className="font-mono text-slate-700">http://192.168...</code>) or <code className="font-mono text-slate-700">whizid://</code> link for a shared <code className="font-mono text-slate-700">.whizbatch</code> or <code className="font-mono text-slate-700">.wid</code> file.
            </p>
            <input
              type="text"
              value={linkImportInput}
              onChange={(e) => setLinkImportInput(e.target.value)}
              placeholder="http://192.168.1.25:54321/download/... or whizid://..."
              autoFocus
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-500 mb-5"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowLinkImportModal(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                disabled={!linkImportInput.trim() || isImportingLink}
                onClick={handleConfirmLinkImport}
                className="px-4 py-1.5 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold"
              >
                {isImportingLink ? 'Importing...' : 'Download & Open'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
