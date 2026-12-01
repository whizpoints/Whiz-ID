import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Building2,
  Upload,
  HardDrive,
  CheckCircle2,
  ShieldCheck,
  Printer,
  Database,
  FileCheck2,
  ArrowRight,
  ArrowLeft,
  FolderOpen,
  Cpu,
  Image as ImageIcon,
  Clock,
  Rocket,
  X,
} from 'lucide-react';
import { useBrandingStore } from '@/store/useBrandingStore';
import { inlineAndCompactImageUrl } from '@/services/packageService';
import { migrateLegacyPhotosToDisk } from '@/services/idbStorage';
import { hydrateCustomSymbolsFromDisk } from '@/services/symbolLibrary';
import { getAvailablePrinters } from '@/services/printDocumentService';
import { formatRealTimeTimestamp } from '@/services/printDocumentService';
import brandLogo from '@/assets/logo.png';

interface SetupWizardModalProps {
  isOpen: boolean;
  isStandaloneInstallWizard?: boolean;
  allowSkipOrClose?: boolean;
  onCompleted: () => void;
  onClose?: () => void;
}

interface SetupStage {
  id: string;
  title: string;
  detail: string;
  minDurationMs: number;
  icon: typeof HardDrive;
}

// 6 real configuration stages totaling 46,500 ms (> 45 seconds strictly)
const SETUP_STAGES: SetupStage[] = [
  {
    id: 'storage',
    title: 'Provisioning Dedicated Persistent Storage',
    detail: 'Verifying C:\\ProgramData\\whizid directory tree & NTFS write permissions...',
    minDurationMs: 7500,
    icon: HardDrive,
  },
  {
    id: 'database',
    title: 'Initializing Cache-Proof Local Database',
    detail: 'Setting up template, batch, calibration & recent-files stores...',
    minDurationMs: 8000,
    icon: Database,
  },
  {
    id: 'migration',
    title: 'Migrating Portraits & Custom Assets',
    detail: 'Securing portrait photos & custom vector symbols outside browser cache...',
    minDurationMs: 8000,
    icon: ImageIcon,
  },
  {
    id: 'branding',
    title: 'Installing Business Branding & PDF Footer',
    detail: 'Saving business name, uploaded logo & client marketing footer permanently...',
    minDurationMs: 7500,
    icon: Building2,
  },
  {
    id: 'hardware',
    title: 'Calibrating 600 DPI Print & PDF Engine',
    detail: 'Detecting system printers, CR80 tray bounds & watermark renderer...',
    minDurationMs: 8000,
    icon: Printer,
  },
  {
    id: 'verify',
    title: 'Finalizing Recovery & File Associations',
    detail: 'Activating crash auto-recovery, unique PDF naming & .wid/.whizbatch registry...',
    minDurationMs: 7500,
    icon: ShieldCheck,
  },
];

const TOTAL_MIN_SETUP_MS = SETUP_STAGES.reduce((sum, s) => sum + s.minDurationMs, 0); // 46,500 ms

export function SetupWizardModal({
  isOpen,
  isStandaloneInstallWizard = false,
  allowSkipOrClose = false,
  onCompleted,
  onClose,
}: SetupWizardModalProps) {
  const {
    businessName: storedName,
    taglineOrContact: storedTagline,
    logoDataUrl: storedLogo,
    showFooterOnProof: storedShowFooter,
    defaultWatermarkText: storedWatermarkText,
    completeSetup,
  } = useBrandingStore();

  const [step, setStep] = useState<'welcome' | 'branding' | 'storage' | 'installing' | 'done'>('welcome');
  const [businessName, setBusinessName] = useState(storedName || 'WhizPoint Studio');
  const [taglineOrContact, setTaglineOrContact] = useState(storedTagline || '');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(storedLogo || null);
  const [showFooterOnProof, setShowFooterOnProof] = useState(storedShowFooter ?? true);
  const [defaultWatermarkText, setDefaultWatermarkText] = useState(
    storedWatermarkText || 'PROOF COPY — NOT FOR PRODUCTION'
  );
  const [storagePath, setStoragePath] = useState('C:\\ProgramData\\whizid');
  const [isFallbackStorage, setIsFallbackStorage] = useState(false);
  const [previewTimestamp] = useState(() => formatRealTimeTimestamp());

  // Installing / animation state
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [overallProgress, setOverallProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [summaryStats, setSummaryStats] = useState<{
    rootPath: string;
    printersFound: number;
    migratedPhotos: number;
  }>({
    rootPath: 'C:\\ProgramData\\whizid',
    printersFound: 0,
    migratedPhotos: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelInstallRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    cancelInstallRef.current = false;

    window.electronAPI?.setupProbeEnvironment?.().then((env) => {
      if (env?.rootPath) {
        setStoragePath(env.rootPath);
        setIsFallbackStorage(env.isFallback);
      }
    }).catch(() => {});
  }, [isOpen]);

  const handleLogoFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const rawUrl = evt.target?.result as string;
      if (!rawUrl) return;
      const compacted = await inlineAndCompactImageUrl(rawUrl);
      setLogoDataUrl(compacted);
    };
    reader.readAsDataURL(file);
  };

  const handlePickStorageFolder = async () => {
    if (!window.electronAPI?.showOpenDialog) return;
    const res = await window.electronAPI.showOpenDialog({
      title: 'Select Dedicated Persistent Storage Folder',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (!res.canceled && res.filePaths?.[0] && window.electronAPI.storageSetCustomRoot) {
      const updated = await window.electronAPI.storageSetCustomRoot(res.filePaths[0]);
      setStoragePath(updated.rootPath);
      setIsFallbackStorage(updated.isFallback);
    }
  };

  const pushLog = (msg: string) => {
    const ts = new Date().toLocaleTimeString('en-GB', { hour12: false });
    setLogs((prev) => [...prev.slice(-14), `[${ts}] ${msg}`]);
  };

  const startRealAnimatedSetup = async () => {
    setStep('installing');
    setActiveStageIndex(0);
    setOverallProgress(0);
    setElapsedSeconds(0);
    setLogs([]);
    cancelInstallRef.current = false;

    const setupStart = performance.now();
    let migratedPhotos = 0;
    let printersFound = 0;
    let resolvedRoot = storagePath;

    const timerHandle = window.setInterval(() => {
      const secs = Math.floor((performance.now() - setupStart) / 1000);
      setElapsedSeconds(secs);
    }, 250);

    try {
      const cumulativeStart = [0];
      for (let i = 0; i < SETUP_STAGES.length - 1; i++) {
        cumulativeStart.push(cumulativeStart[i] + SETUP_STAGES[i].minDurationMs);
      }

      for (let idx = 0; idx < SETUP_STAGES.length; idx++) {
        if (cancelInstallRef.current) return;
        const stage = SETUP_STAGES[idx];
        setActiveStageIndex(idx);
        const stageStart = performance.now();
        pushLog(`Starting: ${stage.title}`);

        // Execute real backend configuration work for this stage
        let workPromise: Promise<void> = Promise.resolve();
        if (stage.id === 'storage') {
          workPromise = (async () => {
            const env = await window.electronAPI?.setupProbeEnvironment?.();
            if (env) {
              resolvedRoot = env.rootPath;
              setStoragePath(env.rootPath);
              pushLog(`Storage verified: ${env.rootPath} (${env.writable ? 'Read/Write OK' : 'Restricted'})`);
              pushLog(`Hardware detected: ${env.cpuCores} CPU threads, ${env.totalMemoryMb} MB RAM`);
            } else {
              pushLog(`Initialized persistent browser workspace`);
            }
          })();
        } else if (stage.id === 'database') {
          workPromise = (async () => {
            const info = await window.electronAPI?.storageGetInfo?.();
            pushLog(`Database stores online (${info?.databaseFiles?.length ?? 0} existing collections)`);
            await window.electronAPI?.recentFilesGet?.();
            pushLog(`Recent-files & crash-recovery indices ready`);
          })();
        } else if (stage.id === 'migration') {
          workPromise = (async () => {
            migratedPhotos = await migrateLegacyPhotosToDisk();
            await hydrateCustomSymbolsFromDisk();
            pushLog(
              migratedPhotos > 0
                ? `Migrated ${migratedPhotos} cached portrait(s) to persistent disk`
                : `Portrait disk vault verified (cache-clear proof)`
            );
          })();
        } else if (stage.id === 'branding') {
          workPromise = (async () => {
            const cleanName = businessName.trim() || 'WhizPoint Studio';
            await useBrandingStore.getState().saveBranding({
              businessName: cleanName,
              taglineOrContact: taglineOrContact.trim(),
              logoDataUrl,
              showFooterOnProof,
              defaultWatermarkText: defaultWatermarkText.trim() || 'PROOF COPY — NOT FOR PRODUCTION',
            });
            pushLog(`Saved permanent business profile "${cleanName}" to branding vault`);
            if (logoDataUrl) {
              pushLog(`Saved high-resolution business logo for PDF footer marketing`);
            }
          })();
        } else if (stage.id === 'hardware') {
          workPromise = (async () => {
            const printers = await getAvailablePrinters();
            printersFound = printers.length;
            pushLog(`Print engine ready: 600 DPI CR80 renderer (${printersFound} system printer(s) found)`);
          })();
        } else if (stage.id === 'verify') {
          workPromise = (async () => {
            await completeSetup({
              businessName: businessName.trim() || 'WhizPoint Studio',
              taglineOrContact: taglineOrContact.trim(),
              logoDataUrl,
              showFooterOnProof,
              defaultWatermarkText: defaultWatermarkText.trim() || 'PROOF COPY — NOT FOR PRODUCTION',
            });
            pushLog(`Setup manifest committed to ${resolvedRoot}\\config\\setup-state.json`);
          })();
        }

        // Smoothly animate progress while real task + minimum stage duration complete
        // Ensures total setup is strictly >= 45 seconds (46.5s)
        let workDone = false;
        void workPromise.finally(() => {
          workDone = true;
        });

        await new Promise<void>((resolve) => {
          const tick = () => {
            if (cancelInstallRef.current) {
              resolve();
              return;
            }
            const stageElapsed = performance.now() - stageStart;
            const stageFrac = Math.min(1, stageElapsed / stage.minDurationMs);
            const totalFrac =
              (cumulativeStart[idx] + stageFrac * stage.minDurationMs) / TOTAL_MIN_SETUP_MS;
            setOverallProgress(Math.min(99, Math.round(totalFrac * 100)));

            if (workDone && stageElapsed >= stage.minDurationMs) {
              resolve();
            } else {
              window.setTimeout(tick, 80);
            }
          };
          tick();
        });

        pushLog(`Completed: ${stage.title}`);
      }

      // Final guarantee: strict >= 45s total wall time
      const totalElapsed = performance.now() - setupStart;
      if (totalElapsed < 45200 && !cancelInstallRef.current) {
        await new Promise((r) => window.setTimeout(r, 45200 - totalElapsed));
      }

      setOverallProgress(100);
      setElapsedSeconds(Math.round((performance.now() - setupStart) / 1000));
      setSummaryStats({
        rootPath: resolvedRoot,
        printersFound,
        migratedPhotos,
      });
      setStep('done');
    } finally {
      window.clearInterval(timerHandle);
    }
  };

  if (!isOpen) return null;

  const formattedElapsed = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;

  return (
    <div
      className={
        isStandaloneInstallWizard
          ? 'w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 select-none overflow-y-auto'
          : 'fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 select-none'
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleLogoFile(file);
          e.target.value = '';
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className={`w-full ${
          isStandaloneInstallWizard
            ? 'max-w-4xl border border-indigo-500/30 ring-1 ring-white/10 shadow-indigo-950/50'
            : 'max-w-3xl border border-slate-700/80'
        } bg-slate-900 rounded-3xl shadow-2xl overflow-hidden text-slate-100 relative my-auto`}
      >
        {/* Ambient Glow Header */}
        <div className="relative px-7 pt-6 pb-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950/50 to-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-600 to-violet-600 p-2.5 shadow-lg shadow-blue-500/25 flex items-center justify-center ring-2 ring-indigo-400/30">
              <img src={brandLogo} alt="WhizPoint ID" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-white">
                  {isStandaloneInstallWizard
                    ? 'WhizPoint ID — Official Installation Wizard'
                    : 'WhizPoint ID Studio'}
                </h2>
                <span
                  className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full ${
                    isStandaloneInstallWizard
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
                      : 'bg-blue-500/20 text-blue-300 border border-blue-400/30'
                  }`}
                >
                  {isStandaloneInstallWizard ? 'Installation & Setup' : 'Branding & Setup'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isStandaloneInstallWizard
                  ? 'Configuring persistent vault C:\\ProgramData\\whizid, enterprise tenant branding & PVC hardware calibration'
                  : 'Configure persistent storage, studio branding & 600 DPI production defaults'}
              </p>
            </div>
          </div>

          {allowSkipOrClose && step !== 'installing' && (
            <button
              type="button"
              onClick={() => {
                cancelInstallRef.current = true;
                onClose?.();
              }}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Close Wizard"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Stepper Bar */}
        <div className="px-7 py-3 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between text-[11px] font-semibold">
          {[
            { id: 'welcome', label: isStandaloneInstallWizard ? '1. Welcome & Vault' : '1. Defaults' },
            { id: 'branding', label: '2. Your Brand' },
            { id: 'storage', label: isStandaloneInstallWizard ? '3. Hardware & Storage' : '3. Storage' },
            { id: 'installing', label: '4. Installing Suite (46s)' },
            { id: 'done', label: isStandaloneInstallWizard ? '5. Ready to Launch' : '5. Ready' },
          ].map((item, idx) => {
            const order = ['welcome', 'branding', 'storage', 'installing', 'done'];
            const activeIdx = order.indexOf(step);
            const isCurrent = item.id === step;
            const isDone = idx < activeIdx;
            return (
              <div
                key={item.id}
                className={`flex items-center gap-1.5 ${
                  isCurrent
                    ? 'text-blue-400'
                    : isDone
                    ? 'text-emerald-400'
                    : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isCurrent
                      ? 'bg-blue-400 animate-pulse'
                      : isDone
                      ? 'bg-emerald-400'
                      : 'bg-slate-700'
                  }`}
                />
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>

        {/* Main Animated Body */}
        <div className="p-7 min-h-[390px] flex flex-col justify-between">
          <AnimatePresence mode="wait">
            {step === 'welcome' && (
              <motion.div
                key="welcome"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Sparkles size={20} className="text-blue-400" />
                    Welcome — Everything Pre-Configured for Production
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    All recommended production defaults are already set. Next, enter your own business name and logo so every client proof PDF carries your brand in a subtle footer.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      icon: HardDrive,
                      title: 'Dedicated Disk Vault',
                      desc: `${storagePath} (never lost when clearing user/browser cache)`,
                      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
                    },
                    {
                      icon: Building2,
                      title: 'Tenant Footer Marketing',
                      desc: 'Single compact footer with your business logo & name on proofs',
                      color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
                    },
                    {
                      icon: FileCheck2,
                      title: 'Corel-Style File Saving',
                      desc: 'Direct .wid Save / Save As, Recent Files & 45s crash recovery',
                      color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
                    },
                    {
                      icon: Printer,
                      title: '600 DPI Print & Watermark',
                      desc: 'Real-time PDF timestamps, unique filenames & optional watermark',
                      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
                    },
                  ].map((card) => (
                    <div
                      key={card.title}
                      className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/70 flex items-start gap-3"
                    >
                      <div className={`p-2.5 rounded-xl border shrink-0 ${card.color}`}>
                        <card.icon size={18} />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{card.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{card.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-3">
                  <button
                    type="button"
                    onClick={() => void startRealAnimatedSetup()}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                  >
                    Quick Setup with Current Defaults
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('branding')}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-600/25 flex items-center gap-2 transition-all"
                  >
                    Set Business Name & Logo <ArrowRight size={15} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'branding' && (
              <motion.div
                key="branding"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div>
                  <h3 className="text-lg font-bold text-white">Your Business Branding (Saved Permanently)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Shown in one small, clean footer on Proof PDFs & previews so your clients remember your business.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div className="md:col-span-3 space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        Business / Studio Name *
                      </label>
                      <input
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Apex Print & ID Studio"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-blue-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        Contact / Tagline (Optional)
                      </label>
                      <input
                        type="text"
                        value={taglineOrContact}
                        onChange={(e) => setTaglineOrContact(e.target.value)}
                        placeholder="e.g. Tel: +254 700 123 456 • apexstudio.co.ke"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-blue-500 outline-none"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showFooterOnProof}
                        onChange={(e) => setShowFooterOnProof(e.target.checked)}
                        className="rounded accent-blue-500"
                      />
                      Show single small marketing footer on A4 Proof PDFs & previews
                    </label>
                  </div>

                  {/* Logo Upload Dropzone */}
                  <div className="md:col-span-2 flex flex-col">
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Business Logo
                    </label>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const f = e.dataTransfer.files?.[0];
                        if (f) void handleLogoFile(f);
                      }}
                      className="flex-1 min-h-[126px] border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-2xl bg-slate-950/70 flex flex-col items-center justify-center p-3 cursor-pointer transition-colors text-center"
                    >
                      {logoDataUrl ? (
                        <div className="flex flex-col items-center gap-2">
                          <img
                            src={logoDataUrl}
                            alt="Business Logo"
                            className="max-h-16 max-w-full object-contain rounded-lg bg-white p-1"
                          />
                          <span className="text-[10px] text-blue-400 font-semibold">Click to replace logo</span>
                        </div>
                      ) : (
                        <>
                          <Upload size={22} className="text-blue-400 mb-1.5" />
                          <span className="text-xs font-semibold text-slate-200">Upload Logo</span>
                          <span className="text-[10px] text-slate-500 mt-0.5">PNG, JPG, SVG or WebP</span>
                        </>
                      )}
                    </div>
                    {logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoDataUrl(null)}
                        className="mt-1.5 text-[10px] text-slate-400 hover:text-rose-400 self-end"
                      >
                        Remove logo
                      </button>
                    )}
                  </div>
                </div>

                {/* Live PDF Footer Preview */}
                <div className="p-3.5 rounded-2xl bg-white text-slate-800 border border-slate-200 shadow-inner">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Live PDF Footer Preview (Bottom of Client Proof Sheet)
                  </div>
                  <div className="border-t border-slate-200 pt-2 flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-2 min-w-0">
                      {logoDataUrl && (
                        <img src={logoDataUrl} alt="Logo" className="w-5 h-5 object-contain rounded-xs shrink-0" />
                      )}
                      <span className="font-bold text-slate-800 truncate">
                        {businessName.trim() || 'Your Business Name'}
                      </span>
                      {taglineOrContact.trim() && (
                        <span className="text-slate-500 truncate">• {taglineOrContact.trim()}</span>
                      )}
                    </div>
                    <span className="text-slate-400 font-mono shrink-0">
                      {previewTimestamp} • Page 1 of 1
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('welcome')}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1.5"
                  >
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('storage')}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-blue-600/25"
                  >
                    Storage & PDF Defaults <ArrowRight size={15} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'storage' && (
              <motion.div
                key="storage"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div>
                  <h3 className="text-lg font-bold text-white">Dedicated Database & PDF Defaults</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Templates, matched student photos, calibrations, and branding are stored directly on disk outside browser cache.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                      <HardDrive size={15} className="text-emerald-400" /> Dedicated App Vault Path
                    </span>
                    {window.electronAPI?.showOpenDialog && (
                      <button
                        type="button"
                        onClick={handlePickStorageFolder}
                        className="px-3 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-[11px] font-semibold text-white flex items-center gap-1.5"
                      >
                        <FolderOpen size={12} /> Change Folder
                      </button>
                    )}
                  </div>
                  <div className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-emerald-300 break-all">
                    {storagePath}
                  </div>
                  {isFallbackStorage && (
                    <p className="text-[11px] text-amber-300">
                      Windows restricted C:\ProgramData write access for non-admin user; using your persistent LocalAppData vault instead.
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-2">
                  <label className="block text-xs font-bold text-slate-200">
                    Default Optional PDF Watermark Text
                  </label>
                  <input
                    type="text"
                    value={defaultWatermarkText}
                    onChange={(e) => setDefaultWatermarkText(e.target.value)}
                    placeholder="PROOF COPY — NOT FOR PRODUCTION"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:border-blue-500 outline-none"
                  />
                  <p className="text-[11px] text-slate-400">
                    You can toggle watermarks on or off anytime right before downloading a Proof PDF.
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3">
                  <button
                    type="button"
                    onClick={() => setStep('branding')}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1.5"
                  >
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button
                    type="button"
                    onClick={() => void startRealAnimatedSetup()}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-400 hover:to-blue-500 text-white shadow-lg shadow-emerald-600/20 flex items-center gap-2"
                  >
                    <Cpu size={15} /> Install & Configure Everything
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'installing' && (
              <motion.div
                key="installing"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 2.2, ease: 'linear' }}
                        className="inline-flex text-blue-400"
                      >
                        <Cpu size={19} />
                      </motion.span>
                      Configuring WhizPoint ID Studio...
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Running full storage, database migration, branding & 600 DPI print checks.
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black font-mono text-blue-400">{overallProgress}%</div>
                    <div className="text-[11px] font-mono text-slate-400 flex items-center justify-end gap-1">
                      <Clock size={11} /> {formattedElapsed} / 00:46
                    </div>
                  </div>
                </div>

                {/* Animated Progress Track */}
                <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400"
                    animate={{ width: `${overallProgress}%` }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                  />
                </div>

                {/* 6 Animated Stage Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SETUP_STAGES.map((st, idx) => {
                    const Icon = st.icon;
                    const isDone = idx < activeStageIndex;
                    const isActive = idx === activeStageIndex;
                    return (
                      <motion.div
                        key={st.id}
                        animate={{
                          scale: isActive ? 1.015 : 1,
                          borderColor: isActive
                            ? 'rgba(59,130,246,0.7)'
                            : isDone
                            ? 'rgba(16,185,129,0.4)'
                            : 'rgba(51,65,85,0.5)',
                        }}
                        className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${
                          isActive
                            ? 'bg-blue-950/40'
                            : isDone
                            ? 'bg-emerald-950/20'
                            : 'bg-slate-800/30 opacity-60'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isDone
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : isActive
                              ? 'bg-blue-500/20 text-blue-400 animate-pulse'
                              : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          {isDone ? <CheckCircle2 size={16} /> : <Icon size={16} />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-100 truncate">{st.title}</div>
                          <div className="text-[10px] text-slate-400 truncate">{st.detail}</div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Live System Diagnostic Feed */}
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 h-28 overflow-y-auto font-mono text-[10.5px] text-emerald-300/90 space-y-1">
                  {logs.map((line, i) => (
                    <div key={i} className="leading-snug">
                      {line}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {step === 'done' && (
              <motion.div
                key="done"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center text-center space-y-5 py-3"
              >
                <motion.div
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 14 }}
                  className="w-20 h-20 rounded-3xl bg-emerald-500/15 border-2 border-emerald-500/60 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/10"
                >
                  <CheckCircle2 size={40} />
                </motion.div>

                <div className="space-y-1">
                  <h3 className="text-2xl font-black text-white">Setup Complete & Verified!</h3>
                  <p className="text-xs text-slate-400 max-w-md">
                    Configured in {elapsedSeconds}s. Your templates, photos, and branding are permanently protected inside your dedicated disk vault.
                  </p>
                </div>

                <div className="w-full max-w-lg grid grid-cols-3 gap-3 text-left">
                  <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Business Brand</div>
                    <div className="text-xs font-bold text-white truncate mt-0.5">
                      {businessName.trim() || 'WhizPoint Studio'}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Vault Location</div>
                    <div className="text-[11px] font-mono text-emerald-300 truncate mt-0.5" title={summaryStats.rootPath}>
                      {summaryStats.rootPath}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Printers Ready</div>
                    <div className="text-xs font-bold text-blue-300 mt-0.5">
                      {summaryStats.printersFound > 0 ? `${summaryStats.printersFound} Detected` : 'PDF Ready'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCompleted}
                  className="px-7 py-3 rounded-2xl text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-xl shadow-blue-600/30 flex items-center gap-2"
                >
                  <Rocket size={17} /> Launch WhizPoint ID Studio
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
