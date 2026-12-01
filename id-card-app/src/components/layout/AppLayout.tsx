import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { Viewport } from '@/App';
import { Monitor, TableProperties, Printer, Settings, CheckCircle2, AlertTriangle } from 'lucide-react';
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import brandLogo from '@/assets/logo.png';
import brandFavicon from '@/assets/favicon.ico';
import { TemplateStudio } from '../views/TemplateStudio';
import { useDesignStore } from '@/store/useDesignStore';
import { useDataStore } from '@/store/useDataStore';
import { useTrayStore } from '@/store/useTrayStore';
import { useBrandingStore } from '@/store/useBrandingStore';
import { importWhizBatchArchive } from '@/services/packageService';
import { parseCalibrationFileInput, type CalibrationProfile } from '@/services/calibrationMath';
import { CalibrationPreviewModal } from '../modals/CalibrationPreviewModal';

const DataManager = lazy(() => import('../views/DataManager').then((m) => ({ default: m.DataManager })));
const PrintSpooler = lazy(() => import('../views/PrintSpooler').then((m) => ({ default: m.PrintSpooler })));
const SettingsView = lazy(() => import('../views/Settings').then((m) => ({ default: m.Settings })));

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AppLayoutProps {
  activeViewport: Viewport;
  setActiveViewport: (v: Viewport) => void;
}

export function AppLayout({ activeViewport, setActiveViewport }: AppLayoutProps) {
  const [extToast, setExtToast] = useState<{ msg: string; type: 'info' | 'error' } | null>(null);
  const [pendingCalPreview, setPendingCalPreview] = useState<{
    profile: CalibrationProfile;
    filename: string;
  } | null>(null);

  const notifyExt = useCallback((msg: string, type: 'info' | 'error' = 'info') => {
    setExtToast({ msg, type });
    setTimeout(() => setExtToast(null), 4500);
  }, []);

  const handleExternalItem = useCallback(
    async (item: { kind: 'file' | 'url'; target: string }) => {
      const api = window.electronAPI;
      if (!api) return;

      const decodeBase64 = (b64: string): Uint8Array => {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
      };

      try {
        let filename = item.target;
        let bytes: Uint8Array;

        if (item.kind === 'url') {
          const parsed = new URL(item.target);
          const remoteUrl = parsed.searchParams.get('url') || '';
          if (!remoteUrl || !api.fetchRemotePackage) {
            throw new Error('Invalid whizid:// share link');
          }
          notifyExt('Downloading shared package...');
          const fetched = await api.fetchRemotePackage(remoteUrl);
          filename = fetched.filename;
          bytes = decodeBase64(fetched.base64);
        } else {
          const b64 = await api.readFileBase64(item.target);
          bytes = decodeBase64(b64);
        }

        const lower = filename.toLowerCase();
        if (lower.endsWith('.whizcal')) {
          const parsedProfile = parseCalibrationFileInput(bytes);
          if (parsedProfile) {
            setPendingCalPreview({ profile: parsedProfile, filename });
          } else {
            notifyExt('Unsupported or corrupted .whizcal calibration file.', 'error');
          }
        } else if (lower.endsWith('.whizbatch')) {
          const imported = importWhizBatchArchive(bytes);
          let assignedTplId: string | undefined;
          let assignedTplName: string | undefined;
          if (imported.template) {
            const ds = useDesignStore.getState();
            ds.loadFromWid(imported.template);
            const saved = ds.saveTemplate(imported.template.templateName);
            assignedTplId = saved.id;
            assignedTplName = saved.name;
          }
          useDataStore
            .getState()
            .createBatch(imported.batchName, imported.columns, imported.rows, assignedTplId, assignedTplName);
          if (item.kind === 'file') {
            await useBrandingStore.getState().addRecentFile({
              filePath: item.target,
              fileName: item.target.split(/[\\/]/).pop() || item.target,
              templateName: imported.batchName,
              kind: 'whizbatch',
              lastOpenedAt: new Date().toISOString(),
            });
          }
          setActiveViewport('data');
          notifyExt(`Opened batch "${imported.batchName}" (${imported.rows.length} records)`);
        } else {
          const filePathArg = item.kind === 'file' ? item.target : null;
          const loaded = useDesignStore.getState().loadFromWid(bytes, filePathArg);
          if (loaded) {
            if (filePathArg) {
              const ds = useDesignStore.getState();
              await useBrandingStore.getState().addRecentFile({
                filePath: filePathArg,
                fileName: filePathArg.split(/[\\/]/).pop() || filePathArg,
                templateName: ds.templateName,
                kind: 'wid',
                lastOpenedAt: new Date().toISOString(),
                cardSize: `${ds.cardWidth}×${ds.cardHeight}mm`,
              });
            }
            setActiveViewport('studio');
            notifyExt(`Opened template "${useDesignStore.getState().templateName}"`);
          } else {
            notifyExt('Unsupported or corrupted .wid file.', 'error');
          }
        }
      } catch (err) {
        console.error('Failed to open external item:', err);
        notifyExt('Could not open shared WhizPoint ID package.', 'error');
      }
    },
    [notifyExt, setActiveViewport]
  );

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;
    api.consumePendingOpens?.().then((items) => {
      items.forEach((item) => {
        void handleExternalItem(item);
      });
    });
    const unsubscribe = api.onExternalOpen?.((item) => {
      void handleExternalItem(item);
    });
    return () => {
      unsubscribe?.();
    };
  }, [handleExternalItem]);

  return (
    <div className="flex h-full w-full overflow-hidden bg-slate-50 relative">
      {extToast && (
        <div
          className={`fixed top-10 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-xs font-semibold text-white shadow-xl flex items-center gap-2 ${
            extToast.type === 'error' ? 'bg-rose-600' : 'bg-blue-600'
          }`}
        >
          {extToast.type === 'error' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
          {extToast.msg}
        </div>
      )}
      {/* Sidebar Navigation */}
      <div className="w-16 h-full bg-white border-r border-slate-200 shadow-sm flex flex-col items-center py-3 gap-3 flex-shrink-0 z-20">
        <div
          className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center p-1.5 shadow-xs mb-1 group cursor-default"
          title="WhizPoint ID"
        >
          <img
            src={brandLogo}
            alt="WhizPoint ID"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform"
            onError={(e) => {
              const target = e.currentTarget;
              if (target.src !== brandFavicon) {
                target.src = brandFavicon;
              }
            }}
          />
        </div>
        <NavButton
          icon={<Monitor size={22} />}
          active={activeViewport === 'studio'}
          onClick={() => setActiveViewport('studio')}
          title="Template Studio"
        />
        <NavButton
          icon={<TableProperties size={22} />}
          active={activeViewport === 'data'}
          onClick={() => setActiveViewport('data')}
          title="Data & Media"
        />
        <NavButton
          icon={<Printer size={22} />}
          active={activeViewport === 'spooler'}
          onClick={() => setActiveViewport('spooler')}
          title="Print Spooler"
        />
        <div className="flex-1" />
        <NavButton
          icon={<Settings size={22} />}
          active={activeViewport === 'settings'}
          onClick={() => setActiveViewport('settings')}
          title="Settings"
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 h-full relative overflow-hidden bg-slate-50">
        {activeViewport === 'studio' && (
          <div className="absolute inset-0 z-10"><TemplateStudio /></div>
        )}
        <Suspense
          fallback={
            <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
              Loading workspace...
            </div>
          }
        >
          {activeViewport === 'data' && (
            <div className="absolute inset-0 z-10"><DataManager /></div>
          )}
          {activeViewport === 'spooler' && (
            <div className="absolute inset-0 z-10"><PrintSpooler /></div>
          )}
          {activeViewport === 'settings' && (
            <div className="absolute inset-0 z-10"><SettingsView /></div>
          )}
        </Suspense>
      </div>

      {/* Double-clicked .whizcal Calibration File Preview & Import Modal */}
      <CalibrationPreviewModal
        isOpen={Boolean(pendingCalPreview)}
        profile={pendingCalPreview?.profile || null}
        filename={pendingCalPreview?.filename}
        onClose={() => setPendingCalPreview(null)}
        onImport={(prof) => {
          const imported = useTrayStore.getState().importProfile(prof);
          setPendingCalPreview(null);
          setActiveViewport('settings');
          notifyExt(`Imported & activated calibration "${imported.name}"`);
        }}
      />
    </div>
  );
}

interface NavButtonProps {
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  title: string;
}

function NavButton({ icon, active, onClick, title }: NavButtonProps) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={cn(
        "p-2.5 rounded-xl transition-all duration-200 relative group flex items-center justify-center",
        active
          ? "bg-blue-50 text-blue-600 shadow-sm border border-blue-100"
          : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
      )}
    >
      {active && (
        <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-blue-600 rounded-r-md" />
      )}
      {icon}
    </button>
  );
}
