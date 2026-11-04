import { useState, useRef, useEffect } from 'react';
import { useDataStore, type StatusFilter } from '@/store/useDataStore';
import { useDesignStore } from '@/store/useDesignStore';
import { parseExcelFile, exportExceptionReport } from '@/services/excelService';
import { matchPhotosToRecords, matchBrowserPhotosToRecords } from '@/services/photoMatcher';
import { renderCardToCanvas, downloadCanvasAsPng } from '@/services/cardRenderer';
import { SinglePreviewModal } from '@/components/modals/SinglePreviewModal';
import { EditRecordModal } from '@/components/modals/EditRecordModal';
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
    setPhotoDirectory,
    activeRowIndex,
    setActiveRowIndex,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    setRows,
  } = useDataStore();

  const { nodes, savedTemplates, templateName } = useDesignStore();

  const [viewMode, setViewMode] = useState<'table' | 'batches'>('batches');
  const [batchSearchQuery, setBatchSearchQuery] = useState('');
  const [batchToRename, setBatchToRename] = useState<{ id: string; name: string } | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [batchToDelete, setBatchToDelete] = useState<{ id: string; name: string; count: number } | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [pendingFileData, setPendingFileData] = useState<ArrayBuffer | string | null>(null);
  const [batchNameInput, setBatchNameInput] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [showSinglePreview, setShowSinglePreview] = useState(false);
  const [showEditRecord, setShowEditRecord] = useState(false);
  const [sidebarPreviewUrl, setSidebarPreviewUrl] = useState<string | null>(null);
  const [isMatchingPhotos, setIsMatchingPhotos] = useState(false);
  const [statusNotification, setStatusNotification] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const sidebarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeBatch = batches.find((b) => b.id === activeBatchId) || batches[0];
  const activeRecord = rows[activeRowIndex] || rows[0];

  // Resolve nodes to render: if batch has an assigned template, use that template's nodes
  const batchTemplate = activeBatch?.templateId
    ? savedTemplates.find((t) => t.id === activeBatch.templateId)
    : null;
  const effectiveNodes = batchTemplate?.nodes?.length ? batchTemplate.nodes : nodes;

  const showNotification = (msg: string) => {
    setStatusNotification(msg);
    setTimeout(() => setStatusNotification(null), 4000);
  };

  // Render sidebar card preview whenever active record or design changes
  useEffect(() => {
    let isCancelled = false;
    if (activeRecord && rows.length > 0) {
      renderCardToCanvas(effectiveNodes, activeRecord, {
        widthPx: 508,
        heightPx: 319,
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
      setSidebarPreviewUrl(null);
    }
    return () => {
      isCancelled = true;
    };
  }, [activeRecord, activeRowIndex, effectiveNodes, rows]);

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
        setPendingFileData(data as ArrayBuffer);
        // Default batch name derived from file name
        const defaultName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
        setBatchNameInput(defaultName);
        setShowBatchModal(true);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // FSD §1.2: Modal prompts user to enter Batch Name
  const handleConfirmBatchCreation = () => {
    if (!pendingFileData) return;
    try {
      const parsed = parseExcelFile(pendingFileData);
      const chosenTemplate = savedTemplates.find((t) => t.id === selectedTemplateId);
      const newBatch = createBatch(
        batchNameInput || 'New Batch',
        parsed.columns,
        parsed.rows,
        chosenTemplate?.id,
        chosenTemplate?.name || templateName
      );
      setShowBatchModal(false);
      setPendingFileData(null);
      showNotification(`Batch "${newBatch.name}" created with ${parsed.rows.length} records!`);
    } catch (err) {
      console.error('Failed to parse Excel file', err);
      alert('Error parsing Excel file. Please ensure it is a valid .xlsx, .xls, or .csv document.');
    }
  };

  // Match Photos (FSD §1.2 & §2.2)
  const handleMatchPhotos = async () => {
    if (rows.length === 0) {
      alert('Please import student records before matching photos.');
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
        <div className="absolute top-2 right-6 z-50 bg-blue-600 text-white text-xs px-4 py-2 rounded-full shadow-2xl font-medium animate-fade-in flex items-center gap-2">
          <CheckCircle2 size={14} />
          {statusNotification}
        </div>
      )}

      {/* Top Header & Batch Bar */}
      <div className="h-16 bg-white border-b border-slate-200 shadow-sm flex items-center justify-between px-6 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg border border-blue-100">
            <FileSpreadsheet size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-800">Batch & Data Manager</h2>
              {viewMode === 'table' && (
                <button
                  onClick={() => setViewMode('batches')}
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold border border-blue-200 transition-colors"
                >
                  <ArrowLeft size={12} /> All Batches
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span>Active Batch:</span>
              <select
                value={activeBatchId || ''}
                onChange={(e) => {
                  selectBatch(e.target.value);
                  setViewMode('table');
                }}
                className="bg-slate-50 border border-slate-200 rounded-md px-2 py-0.5 text-xs text-slate-800 font-medium outline-none hover:border-slate-300 focus:border-blue-500 shadow-xs"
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
                <span className="flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[10px] font-semibold border border-emerald-200">
                  <CheckCircle2 size={11} /> Auto-Saved
                </span>
              )}
            </div>
          </div>

          {/* View Mode Switcher Pill */}
          <div className="ml-2 flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode('batches')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === 'batches'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid size={13} /> Batches Dashboard
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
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
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table size={13} /> Records Table
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          {/* Template Assignment */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
            <Layers size={14} className="text-slate-400" />
            <span>Template:</span>
            <select
              value={activeBatch?.templateId || ''}
              onChange={(e) => {
                const tpl = savedTemplates.find((t) => t.id === e.target.value);
                if (activeBatch) {
                  assignTemplateToBatch(activeBatch.id, e.target.value, tpl?.name || templateName);
                }
              }}
              className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-800 outline-none max-w-[160px] hover:border-slate-300 focus:border-blue-500 shadow-xs"
            >
              <option value="">Current Design</option>
              {savedTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Match Photos Button */}
          <button
            onClick={handleMatchPhotos}
            disabled={isMatchingPhotos}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-sm disabled:opacity-50"
          >
            <Folder size={14} />
            {isMatchingPhotos ? 'Matching...' : 'Match Photos'}
          </button>

          {/* Import Excel */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border border-slate-200"
          >
            <UploadCloud size={14} /> Import Excel
          </button>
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
                          exportExceptionReport(b.rows, b.name);
                        }}
                        className="py-2 px-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                        title="Export this batch as Excel spreadsheet"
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
                    <option value="failed">Failed / Missing Photos ({failedCount})</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>

                {/* Exception Report & Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => exportExceptionReport(rows, activeBatch?.name || 'Batch')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors font-medium"
                    title="Export failed records as Excel file"
                  >
                    <Download size={13} /> Exception Report (.xlsx)
                  </button>

                  <button
                    onClick={() => addRow({ id: `row_${Date.now()}`, status: 'pending' })}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors border border-slate-200"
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
                      <th className="px-3 py-2.5 w-12 text-center">Status</th>
                      <th className="px-3 py-2.5 w-12 text-center">#</th>
                      <th className="px-3 py-2.5 w-32">ADM NO / Photo ID</th>
                      <th className="px-3 py-2.5">Name</th>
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

                      return (
                        <tr
                          key={row.id}
                          className={`hover:bg-blue-50/50 cursor-pointer transition-colors group ${
                            activeRowIndex === idx
                              ? 'bg-blue-50/80 font-medium'
                              : isFailed
                              ? 'bg-rose-50/60 text-rose-800'
                              : 'bg-white'
                          }`}
                          onClick={() => setActiveRowIndex(idx)}
                        >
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
                            {row.admNo || row.photo_id || row.photoid || row.photoId || '-'}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-800">{row.name || '-'}</td>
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
                                setActiveRowIndex(idx);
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

                {/* Rendered Card Box */}
                <div className="w-full aspect-[86/54] bg-slate-100 rounded-xl shadow-md border border-slate-200 relative overflow-hidden flex items-center justify-center">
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

      {/* New Batch Creation Prompt Modal (FSD §1.2) */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">Create New Batch</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter a name for this production batch to organize your student cards.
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
                  setPendingFileData(null);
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
          initialIndex={activeRowIndex}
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
    </div>
  );
}
