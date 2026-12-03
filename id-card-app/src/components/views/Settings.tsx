import { useState, useEffect, useCallback, useRef } from 'react';
import { useDesignStore, createUniqueId } from '@/store/useDesignStore';
import { useDataStore } from '@/store/useDataStore';
import { useTrayStore } from '@/store/useTrayStore';
import { useBrandingStore } from '@/store/useBrandingStore';
import { inlineAndCompactImageUrl } from '@/services/packageService';
import { clearStaticImageCache } from '@/services/cardRenderer';
import {
  getCalibratedCardBounds,
  serializeCalibrationFile,
  parseCalibrationFileInput,
  type CalibrationProfile,
} from '@/services/calibrationMath';
import { getAvailablePrinters } from '@/services/printDocumentService';
import { clearAllAppStorage, getStorageDiagnostics } from '@/services/idbStorage';
import { getCustomSymbols } from '@/services/symbolLibrary';
import { CalibrationWizardModal } from '@/components/modals/CalibrationWizardModal';
import { CalibrationPreviewModal } from '@/components/modals/CalibrationPreviewModal';
import type { PrintAuditEntry } from '@/types/electron';
import {
  Settings as SettingsIcon,
  AlertTriangle,
  Database,
  Printer,
  HardDrive,
  RefreshCcw,
  CheckCircle2,
  Plus,
  Trash2,
  RotateCcw,
  Sliders,
  Download,
  Upload,
  Copy,
  Share2,
  Save,
  Building2,
  FolderOpen,
  Sparkles,
  Archive,
  Clock,
  KeyRound,
} from 'lucide-react';
import { LicensePanel } from '@/components/views/LicensePanel';

type SettingsTab = 'branding' | 'data' | 'hardware' | 'storage' | 'license';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function Settings() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('branding');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showFactoryResetModal, setShowFactoryResetModal] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Branding store
  const branding = useBrandingStore();
  const [brandDraft, setBrandDraft] = useState<{
    businessName?: string;
    taglineOrContact?: string;
    logoDataUrl?: string | null;
    showFooterOnProof?: boolean;
    defaultWatermarkEnabled?: boolean;
    defaultWatermarkText?: string;
  }>({});
  const brandNameInput = brandDraft.businessName ?? branding.businessName;
  const brandTaglineInput = brandDraft.taglineOrContact ?? branding.taglineOrContact;
  const brandLogoInput = brandDraft.logoDataUrl !== undefined ? brandDraft.logoDataUrl : branding.logoDataUrl;
  const showFooterInput = brandDraft.showFooterOnProof ?? branding.showFooterOnProof;
  const defaultWmEnabled = brandDraft.defaultWatermarkEnabled ?? branding.defaultWatermarkEnabled;
  const defaultWmText = brandDraft.defaultWatermarkText ?? branding.defaultWatermarkText;
  const setBrandNameInput = (v: string) => setBrandDraft((d) => ({ ...d, businessName: v }));
  const setBrandTaglineInput = (v: string) => setBrandDraft((d) => ({ ...d, taglineOrContact: v }));
  const setBrandLogoInput = (v: string | null) => setBrandDraft((d) => ({ ...d, logoDataUrl: v }));
  const setShowFooterInput = (v: boolean) => setBrandDraft((d) => ({ ...d, showFooterOnProof: v }));
  const setDefaultWmEnabled = (v: boolean) => setBrandDraft((d) => ({ ...d, defaultWatermarkEnabled: v }));
  const setDefaultWmText = (v: string) => setBrandDraft((d) => ({ ...d, defaultWatermarkText: v }));
  const brandLogoFileRef = useRef<HTMLInputElement>(null);

  // Design & Data stores
  const setStageScale = useDesignStore((state) => state.setStageScale);
  const setStagePos = useDesignStore((state) => state.setStagePos);
  const savedTemplates = useDesignStore((state) => state.savedTemplates);
  const batches = useDataStore((state) => state.batches);

  // Hardware profiles store
  const {
    profiles,
    activeProfileId,
    setActiveProfile,
    addProfile,
    updateProfile,
    deleteProfile,
    resetProfile,
    importProfile,
  } = useTrayStore();
  const [newProfileName, setNewProfileName] = useState('');
  const [showWizardModal, setShowWizardModal] = useState(false);
  const [showImportCalModal, setShowImportCalModal] = useState(false);
  const [importCalCode, setImportCalCode] = useState('');
  const [pendingPreviewProfile, setPendingPreviewProfile] = useState<{
    profile: CalibrationProfile;
    filename?: string;
  } | null>(null);
  const [printers, setPrinters] = useState<Array<{ name: string; displayName: string; isDefault: boolean }>>([]);
  const calFileInputRef = useRef<HTMLInputElement>(null);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const activeBounds = getCalibratedCardBounds(activeProfile);

  useEffect(() => {
    if (activeTab !== 'hardware') return;
    let cancelled = false;
    getAvailablePrinters().then((list) => {
      if (!cancelled) setPrinters(list);
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  // Storage diagnostics & Audit logs
  const [storageInfo, setStorageInfo] = useState<{
    rootPath: string;
    defaultPath: string;
    isFallback: boolean;
    fallbackReason?: string;
    writable: boolean;
    indexedDbKeys: { key: string; bytes: number }[];
    photosCount: number;
    photosBytes: number;
    brandingBytes: number;
    recentFilesCount: number;
    localStorageBytes: number;
    totalBytes: number;
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<PrintAuditEntry[]>([]);

  const notify = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const refreshDiagnostics = useCallback(async () => {
    const [diag, logs] = await Promise.all([
      getStorageDiagnostics(),
      window.electronAPI?.auditRead?.(15) ?? Promise.resolve([]),
    ]);
    setStorageInfo(diag);
    setAuditLogs(logs || []);
  }, []);

  useEffect(() => {
    if (activeTab !== 'storage') return;
    let cancelled = false;
    Promise.all([
      getStorageDiagnostics(),
      window.electronAPI?.auditRead?.(15) ?? Promise.resolve([]),
    ]).then(([diag, logs]) => {
      if (!cancelled) {
        setStorageInfo(diag);
        setAuditLogs(logs || []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const handleResetView = () => {
    setStageScale(0);
    setStagePos({ x: 0, y: 0 });
    notify('Canvas zoom & pan view reset to Fit-to-Screen.');
  };

  const handleConfirmFactoryReset = async () => {
    setIsResetting(true);
    await clearAllAppStorage();
    window.location.reload();
  };

  const handleAddProfile = () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    const base = profiles.find((p) => p.id === activeProfileId) || profiles[0];
    addProfile({
      ...base,
      id: createUniqueId('profile'),
      name: trimmed,
    });
    setNewProfileName('');
    notify(`Created hardware profile "${trimmed}".`);
  };

  const handleClearImageCache = () => {
    clearStaticImageCache();
    notify('Cleared in-memory image decoding cache.');
  };

  const handleAdjustOffset = (
    field: 'offsetX' | 'offsetY' | 'slot2YCorrection' | 'scaleX' | 'scaleY',
    value: number
  ) => {
    if (!activeProfile) return;
    updateProfile(activeProfile.id, { [field]: Number(value.toFixed(2)) });
  };

  const handleExportCalibrationFile = async (profile: CalibrationProfile) => {
    const bytes = serializeCalibrationFile(profile);
    const filename = `${profile.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.whizcal`;

    if (typeof window !== 'undefined' && window.electronAPI) {
      const res = await window.electronAPI.showSaveDialog({
        title: 'Export Calibration File (.whizcal)',
        defaultPath: filename,
        filters: [{ name: 'WhizPoint Calibration (*.whizcal)', extensions: ['whizcal'] }],
      });
      if (!res.canceled && res.filePath) {
        if (window.electronAPI.writeFileBase64) {
          let bin = '';
          const chunk = 0x8000;
          for (let i = 0; i < bytes.length; i += chunk) {
            bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
          }
          await window.electronAPI.writeFileBase64(res.filePath, btoa(bin));
        } else {
          await window.electronAPI.writeFile(res.filePath, bytes);
        }
        notify(`Exported ${filename} (double-click to open anytime)!`);
        return;
      }
    }

    const blobBytes = new Uint8Array(bytes.byteLength);
    blobBytes.set(bytes);
    const blob = new Blob([blobBytes], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Downloaded calibration file ${filename}`);
  };

  const handleCopyCalibrationCode = async (profile: CalibrationProfile) => {
    try {
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(profile))));
      await navigator.clipboard.writeText(`WP-CAL:${encoded}`);
      notify(`Copied share code for "${profile.name}" to clipboard!`);
    } catch {
      notify('Failed to copy share code to clipboard.');
    }
  };

  const handlePreviewCalibrationInput = (raw: string | ArrayBuffer, filename?: string) => {
    const parsedProfile = parseCalibrationFileInput(raw);
    if (!parsedProfile) {
      notify('Invalid .whizcal calibration file or share code.');
      return;
    }
    setShowImportCalModal(false);
    setImportCalCode('');
    setPendingPreviewProfile({ profile: parsedProfile, filename });
  };

  const customSymbolsCount = getCustomSymbols().length;
  const totalStudentsCount = batches.reduce((acc, b) => acc + (b.rows?.length || 0), 0);

  return (
    <div className="flex h-full w-full bg-slate-50 text-slate-800 select-none relative">
      {statusMessage && (
        <div className="absolute top-4 right-6 z-50 bg-blue-600 text-white text-xs px-4 py-2 rounded-full shadow-xl font-medium flex items-center gap-2">
          <CheckCircle2 size={14} />
          {statusMessage}
        </div>
      )}

      {/* Sidebar */}
      <div className="w-72 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 z-10 shadow-sm">
        <div className="p-4 border-b border-slate-200 font-bold text-base text-slate-800 flex items-center gap-2">
          <SettingsIcon size={20} className="text-blue-600" /> App Settings
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab('branding')}
            className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
              activeTab === 'branding'
                ? 'bg-blue-50 text-blue-600 border border-blue-100 shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 font-medium'
            }`}
          >
            <Building2 size={15} /> Business Branding & Setup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('data')}
            className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
              activeTab === 'data'
                ? 'bg-blue-50 text-blue-600 border border-blue-100 shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 font-medium'
            }`}
          >
            <Database size={15} /> Data Management
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hardware')}
            className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
              activeTab === 'hardware'
                ? 'bg-blue-50 text-blue-600 border border-blue-100 shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 font-medium'
            }`}
          >
            <Printer size={15} /> Hardware Profiles
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('storage')}
            className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
              activeTab === 'storage'
                ? 'bg-blue-50 text-blue-600 border border-blue-100 shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 font-medium'
            }`}
          >
            <HardDrive size={15} /> Storage & Cache
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('license')}
            className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
              activeTab === 'license'
                ? 'bg-blue-50 text-blue-600 border border-blue-100 shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 font-medium'
            }`}
          >
            <KeyRound size={15} /> License &amp; Activation
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-8 overflow-y-auto bg-slate-50">
        {activeTab === 'branding' && (
          <div className="max-w-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Business Branding & Setup</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Saved permanently to your dedicated disk vault and shown in a single small footer on proof PDFs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => branding.setShowSetupWizard(true)}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-xs"
              >
                <Sparkles size={14} className="text-blue-400" /> Re-run Setup Wizard
              </button>
            </div>

            <input
              ref={brandLogoFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = async (evt) => {
                  const raw = evt.target?.result as string;
                  if (raw) {
                    const compacted = await inlineAndCompactImageUrl(raw);
                    setBrandLogoInput(compacted);
                  }
                };
                reader.readAsDataURL(file);
                e.target.value = '';
              }}
            />

            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Business / Studio Name
                    </label>
                    <input
                      type="text"
                      value={brandNameInput}
                      onChange={(e) => setBrandNameInput(e.target.value)}
                      placeholder="e.g. Apex ID & Print Studio"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Contact / Tagline (Optional)
                    </label>
                    <input
                      type="text"
                      value={brandTaglineInput}
                      onChange={(e) => setBrandTaglineInput(e.target.value)}
                      placeholder="e.g. Tel: +254 700 123 456 • www.yourstudio.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Business Logo</label>
                  <div
                    onClick={() => brandLogoFileRef.current?.click()}
                    className="flex-1 min-h-[104px] border-2 border-dashed border-slate-200 hover:border-blue-500 rounded-xl bg-slate-50 flex flex-col items-center justify-center p-2 cursor-pointer text-center"
                  >
                    {brandLogoInput ? (
                      <img src={brandLogoInput} alt="Logo" className="max-h-16 object-contain" />
                    ) : (
                      <>
                        <Upload size={18} className="text-blue-600 mb-1" />
                        <span className="text-[11px] font-semibold text-slate-600">Upload Logo</span>
                      </>
                    )}
                  </div>
                  {brandLogoInput && (
                    <button
                      type="button"
                      onClick={() => setBrandLogoInput(null)}
                      className="text-[10px] text-rose-600 hover:underline self-end mt-1"
                    >
                      Remove Logo
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showFooterInput}
                    onChange={(e) => setShowFooterInput(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Show single small branding footer + real-time timestamp on Proof PDFs</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={defaultWmEnabled}
                    onChange={(e) => setDefaultWmEnabled(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Enable diagonal watermark by default when downloading PDFs</span>
                </label>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Default Watermark Text
                  </label>
                  <input
                    type="text"
                    value={defaultWmText}
                    onChange={(e) => setDefaultWmText(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await branding.saveBranding({
                      businessName: brandNameInput.trim() || 'WhizPoint Studio',
                      taglineOrContact: brandTaglineInput.trim(),
                      logoDataUrl: brandLogoInput,
                      showFooterOnProof: showFooterInput,
                      defaultWatermarkEnabled: defaultWmEnabled,
                      defaultWatermarkText: defaultWmText.trim() || 'PROOF COPY — NOT FOR PRODUCTION',
                    });
                    notify('Saved business branding permanently!');
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm"
                >
                  <Save size={14} /> Save Branding Permanently
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'data' && (
          <div className="max-w-2xl space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Data Management & Reset</h2>
              <p className="text-xs text-slate-500 mt-1">
                Manage viewport state or perform a complete factory reset across localStorage and IndexedDB.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-5 border-b border-slate-100">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">Reset Canvas View State</h4>
                  <p className="text-xs text-slate-500">
                    Recalculates "Fit to Screen" scaling and centers the CR80 card in Template Studio.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetView}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 border border-slate-200"
                >
                  <RefreshCcw size={14} /> Reset View
                </button>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-rose-50 border border-rose-100 rounded-full text-rose-600 shrink-0">
                  <AlertTriangle size={22} />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-slate-900 mb-1">Danger Zone — Factory Reset</h3>
                  <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                    Permanently deletes all saved templates ({savedTemplates.length}), production batches ({batches.length}), student photos ({totalStudentsCount}), custom symbols ({customSymbolsCount}), and calibration profiles from both IndexedDB and localStorage.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowFactoryResetModal(true)}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white rounded-lg transition-colors shadow-sm"
                  >
                    Factory Reset App Data
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'hardware' && (
          <div className="max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Hardware & Tray Calibration Settings
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Persistently save Epson PVC tray offsets, scaling, and printer bindings, or share profiles across workstations.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={calFileInputRef}
                  type="file"
                  accept=".whizcal,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                      const content = evt.target?.result as ArrayBuffer;
                      if (content) handlePreviewCalibrationInput(content, file.name);
                    };
                    reader.readAsArrayBuffer(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowImportCalModal(true)}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center gap-1.5 shadow-xs"
                >
                  <Upload size={13} /> Import Profile / Code
                </button>
                <button
                  type="button"
                  onClick={() => setShowWizardModal(true)}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-xs"
                >
                  <Sliders size={13} /> Calibration Wizard
                </button>
              </div>
            </div>

            {/* Active Profile Calibration Offsets Editor */}
            {activeProfile && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Active Calibration Profile Name
                    </label>
                    <input
                      type="text"
                      value={activeProfile.name}
                      onChange={(e) => updateProfile(activeProfile.id, { name: e.target.value })}
                      className="w-full max-w-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCalibrationCode(activeProfile)}
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                      title="Copy compact calibration share code to send to another PC"
                    >
                      <Copy size={13} /> Copy Share Code
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportCalibrationFile(activeProfile)}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                      title="Export openable .whizcal calibration file"
                    >
                      <Download size={13} /> Export .whizcal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.setItem('tray-storage', localStorage.getItem('tray-storage') || '');
                        notify(`Saved calibration offsets for "${activeProfile.name}"!`);
                      }}
                      className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
                    >
                      <Save size={13} /> Save Offsets
                    </button>
                  </div>
                </div>

                {/* Fine Offset & Scale Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    {
                      key: 'offsetX' as const,
                      label: 'Horizontal Offset X (mm)',
                      hint: '- Left / + Right',
                      value: activeProfile.offsetX,
                    },
                    {
                      key: 'offsetY' as const,
                      label: 'Vertical Offset Y (mm)',
                      hint: '- Up / + Down',
                      value: activeProfile.offsetY,
                    },
                    {
                      key: 'slot2YCorrection' as const,
                      label: 'Slot 2 Y Correction (mm)',
                      hint: 'Bottom slot adjustment',
                      value: activeProfile.slot2YCorrection,
                    },
                    {
                      key: 'scaleX' as const,
                      label: 'Scale X (mm per 100mm)',
                      hint: 'Width stretch correction',
                      value: activeProfile.scaleX,
                    },
                    {
                      key: 'scaleY' as const,
                      label: 'Scale Y (mm per 100mm)',
                      hint: 'Height stretch correction',
                      value: activeProfile.scaleY,
                    },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] font-bold text-slate-700">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAdjustOffset(item.key, item.value - 0.1)}
                          className="w-7 h-7 bg-white hover:bg-slate-100 border border-slate-200 rounded-md text-xs font-bold text-slate-700"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          step="0.1"
                          value={item.value}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={(e) => handleAdjustOffset(item.key, parseFloat(e.target.value) || 0)}
                          className="flex-1 bg-white border border-slate-200 rounded-md py-1 px-2 text-xs text-center font-mono font-bold text-slate-900 focus:border-blue-500 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAdjustOffset(item.key, item.value + 0.1)}
                          className="w-7 h-7 bg-white hover:bg-slate-100 border border-slate-200 rounded-md text-xs font-bold text-slate-700"
                        >
                          +
                        </button>
                      </div>
                      <div className="text-[10px] text-slate-400">{item.hint}</div>
                    </div>
                  ))}

                  {/* Preferred Printer Binding */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-700">Preferred System Printer</div>
                    {printers.length > 0 ? (
                      <select
                        value={activeProfile.preferredPrinter || ''}
                        onChange={(e) =>
                          updateProfile(activeProfile.id, {
                            preferredPrinter: e.target.value || undefined,
                          })
                        }
                        className="w-full bg-white border border-slate-200 rounded-md py-1.5 px-2 text-xs text-slate-800 font-medium focus:border-blue-500 outline-none"
                      >
                        <option value="">System Default Printer</option>
                        {printers.map((pr) => (
                          <option key={pr.name} value={pr.name}>
                            {pr.displayName || pr.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="e.g., EPSON L8050 Series"
                        value={activeProfile.preferredPrinter || ''}
                        onChange={(e) =>
                          updateProfile(activeProfile.id, {
                            preferredPrinter: e.target.value || undefined,
                          })
                        }
                        className="w-full bg-white border border-slate-200 rounded-md py-1.5 px-2 text-xs text-slate-800 focus:border-blue-500 outline-none"
                      />
                    )}
                    <div className="text-[10px] text-slate-400">
                      Auto-selected in Print Spooler when active
                    </div>
                  </div>
                </div>

                {/* Live Anchor Summary */}
                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Slot 1 Position</span>
                    <span className="font-mono font-bold text-slate-800">
                      ({activeBounds.slot1.x.toFixed(1)}, {activeBounds.slot1.y.toFixed(1)}) mm
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Slot 2 Position</span>
                    <span className="font-mono font-bold text-slate-800">
                      ({activeBounds.slot2.x.toFixed(1)}, {activeBounds.slot2.y.toFixed(1)}) mm
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Scaled Card Size</span>
                    <span className="font-mono font-bold text-slate-800">
                      {activeBounds.slot1.width.toFixed(1)} × {activeBounds.slot1.height.toFixed(1)} mm
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Create new profile */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-center gap-2">
              <input
                type="text"
                placeholder="New profile name (e.g., Epson L8050 Tray B)"
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddProfile();
                }}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-500"
              />
              <button
                type="button"
                disabled={!newProfileName.trim()}
                onClick={handleAddProfile}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
              >
                <Plus size={14} /> Add Profile
              </button>
            </div>

            {/* Profile List */}
            <div className="space-y-2.5">
              {profiles.map((p) => {
                const isActive = p.id === activeProfileId;
                return (
                  <div
                    key={p.id}
                    className={`bg-white border rounded-xl p-4 shadow-xs flex items-center justify-between gap-4 ${
                      isActive ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">{p.name}</span>
                        {isActive && (
                          <span className="px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded-full font-bold uppercase">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1">
                        Offset: ({p.offsetX.toFixed(1)}, {p.offsetY.toFixed(1)}) mm • Slot2 Y:{' '}
                        {p.slot2YCorrection.toFixed(1)} mm • Scale: ({p.scaleX.toFixed(1)}, {p.scaleY.toFixed(1)})
                        {p.preferredPrinter ? ` • Printer: ${p.preferredPrinter}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProfile(p.id);
                            notify(`Activated profile "${p.name}".`);
                          }}
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg border border-blue-200"
                        >
                          Use & Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyCalibrationCode(p)}
                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg border border-slate-200"
                        title="Share Calibration Code"
                      >
                        <Share2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetProfile(p.id);
                          notify(`Reset offsets for "${p.name}".`);
                        }}
                        className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg border border-slate-200"
                        title="Reset Offsets to 0"
                      >
                        <RotateCcw size={14} />
                      </button>
                      {profiles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteProfile(p.id);
                            notify(`Deleted profile "${p.name}".`);
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200"
                          title="Delete Profile"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'storage' && (
          <div className="max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Dedicated Disk Vault & Backup</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Persistent storage outside browser cache — clearing user cache will not delete your templates or photos.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {window.electronAPI?.storageOpenFolder && (
                  <button
                    type="button"
                    onClick={() => void window.electronAPI?.storageOpenFolder?.()}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center gap-1.5 shadow-xs"
                  >
                    <FolderOpen size={13} /> Open Vault Folder
                  </button>
                )}
                <button
                  type="button"
                  onClick={refreshDiagnostics}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center gap-1.5 shadow-xs"
                >
                  <RefreshCcw size={13} /> Refresh
                </button>
              </div>
            </div>

            {storageInfo && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Active Dedicated Storage Path
                  </div>
                  <div className="font-mono text-xs font-bold text-emerald-700 truncate mt-0.5">
                    {storageInfo.rootPath}
                  </div>
                  {storageInfo.isFallback && storageInfo.fallbackReason && (
                    <div className="text-[11px] text-amber-600 mt-0.5">
                      Fallback active ({storageInfo.fallbackReason})
                    </div>
                  )}
                </div>
                {window.electronAPI?.showOpenDialog && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await window.electronAPI?.showOpenDialog({
                        title: 'Choose Dedicated Vault Folder',
                        properties: ['openDirectory', 'createDirectory'],
                      });
                      if (res && !res.canceled && res.filePaths?.[0] && window.electronAPI?.storageSetCustomRoot) {
                        await window.electronAPI.storageSetCustomRoot(res.filePaths[0]);
                        await refreshDiagnostics();
                        notify(`Updated vault folder to ${res.filePaths[0]}`);
                      }
                    }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200"
                  >
                    Change Vault Folder
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-[11px] text-slate-500 font-medium">Saved Templates</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">{savedTemplates.length}</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-[11px] text-slate-500 font-medium">Production Batches</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {batches.length} ({totalStudentsCount} cards)
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <div className="text-[11px] text-slate-500 font-medium">Total Vault Size</div>
                <div className="text-lg font-bold text-blue-600 mt-0.5">
                  {storageInfo ? formatBytes(storageInfo.totalBytes) : '...'}
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Vault Breakdown
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {storageInfo?.indexedDbKeys.map((item) => (
                  <div key={item.key} className="py-2 flex justify-between items-center">
                    <span className="font-mono text-slate-700">database/{item.key}.json</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatBytes(item.bytes)}
                    </span>
                  </div>
                ))}
                <div className="py-2 flex justify-between items-center">
                  <span className="font-mono text-slate-700">
                    photos/ ({storageInfo?.photosCount ?? 0} portrait files)
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {storageInfo ? formatBytes(storageInfo.photosBytes) : '...'}
                  </span>
                </div>
                <div className="py-2 flex justify-between items-center">
                  <span className="font-mono text-slate-700">branding/ (Logo & Business Config)</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {storageInfo ? formatBytes(storageInfo.brandingBytes) : '...'}
                  </span>
                </div>
              </div>

              {window.electronAPI?.backupExport && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Archive size={14} className="text-blue-600" /> Full Vault Backup (.whizbackup)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Export or restore all templates, batches, photos, branding & calibrations in one file.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await window.electronAPI?.backupExport?.();
                        if (res && !res.canceled) {
                          notify(`Exported full backup (${res.filesCount} files)!`);
                        }
                      }}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                    >
                      <Download size={13} /> Export Backup
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await window.electronAPI?.backupImport?.();
                        if (res && !res.canceled) {
                          notify(`Restored ${res.filesRestored} files! Reloading...`);
                          setTimeout(() => window.location.reload(), 900);
                        }
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center gap-1.5"
                    >
                      <Upload size={13} /> Restore Backup
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-800">In-Memory Image Cache</div>
                  <div className="text-[11px] text-slate-500">
                    Frees decoded HTMLImageElement instances held by the card renderer.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearImageCache}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200"
                >
                  Clear Image Cache
                </button>
              </div>
            </div>

            {auditLogs.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2.5">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock size={13} /> Recent Print &amp; PDF Audit Log
                </h3>
                <div className="divide-y divide-slate-100 text-[11px] max-h-48 overflow-y-auto">
                  {auditLogs.map((entry, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800">{entry.batchName}</span>{' '}
                        <span className="text-slate-500">
                          ({entry.cardCount} cards • {entry.action.replace('pdf_', 'PDF ')})
                        </span>
                        {entry.filename && (
                          <div className="font-mono text-[10px] text-slate-400 truncate">{entry.filename}</div>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'license' && <LicensePanel />}
      </div>

      {/* Factory Reset Confirmation Modal */}
      {showFactoryResetModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center gap-2 text-rose-600 mb-2">
              <AlertTriangle size={20} />
              <h3 className="text-base font-bold text-slate-900">Confirm Factory Reset</h3>
            </div>
            <p className="text-xs text-slate-600 mb-5 leading-relaxed">
              This will permanently wipe all IndexedDB batches, student photos, saved templates, custom symbols, and printer calibration profiles. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setShowFactoryResetModal(false)}
                className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={handleConfirmFactoryReset}
                className="px-4 py-2 rounded-lg text-xs bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold shadow-sm"
              >
                {isResetting ? 'Wiping Data...' : 'Yes, Wipe Everything'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calibration Wizard Modal */}
      {showWizardModal && activeProfile && (
        <CalibrationWizardModal
          isOpen={showWizardModal}
          onClose={() => setShowWizardModal(false)}
          activeProfile={activeProfile}
          onSaveProfile={(updated) => {
            updateProfile(activeProfile.id, updated);
            notify(`Calibration wizard offsets saved to "${activeProfile.name}"!`);
          }}
        />
      )}

      {/* Import Calibration Profile / Share Code Modal */}
      {showImportCalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Import Calibration Profile</h3>
              <p className="text-xs text-slate-500 mt-1">
                Paste a shared calibration code (<code className="font-mono">WP-CAL:...</code>) or open a <code className="font-mono">.whizcal</code> file to preview and apply.
              </p>
            </div>
            <textarea
              rows={4}
              value={importCalCode}
              onChange={(e) => setImportCalCode(e.target.value)}
              placeholder="Paste WP-CAL:... share code here or browse a .whizcal file"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg p-3 text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-500"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => calFileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold border border-slate-200 flex items-center gap-1.5"
              >
                <Upload size={13} /> Open .whizcal File...
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportCalModal(false)}
                  className="px-3.5 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!importCalCode.trim()}
                  onClick={() => handlePreviewCalibrationInput(importCalCode)}
                  className="px-4 py-2 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold"
                >
                  Preview & Import
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visual Tray Preview Modal for Opened .whizcal / Code */}
      <CalibrationPreviewModal
        isOpen={Boolean(pendingPreviewProfile)}
        profile={pendingPreviewProfile?.profile || null}
        filename={pendingPreviewProfile?.filename}
        onClose={() => setPendingPreviewProfile(null)}
        onImport={(prof) => {
          const added = importProfile(prof);
          setPendingPreviewProfile(null);
          notify(`Imported & activated calibration profile "${added.name}"!`);
        }}
      />
    </div>
  );
}
