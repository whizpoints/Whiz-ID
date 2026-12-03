import { useEffect, useState } from 'react';
import { FramelessBar } from './components/layout/FramelessBar';
import { AppLayout } from './components/layout/AppLayout';
import { SetupWizardModal } from './components/modals/SetupWizardModal';
import { LicenseGate } from './components/LicenseGate';
import { useBrandingStore } from './store/useBrandingStore';
import { useDesignStore } from './store/useDesignStore';
import { useLicenseStore } from './store/useLicenseStore';
import { hydrateCustomSymbolsFromDisk } from './services/symbolLibrary';
import { saveDesignInteractive } from './services/fileActions';
import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';

export type Viewport = 'studio' | 'data' | 'spooler' | 'settings';

function App() {
  const [activeViewport, setActiveViewport] = useState<Viewport>('studio');
  const [showClosePrompt, setShowClosePrompt] = useState(false);
  const [recoveryWid, setRecoveryWid] = useState<string | null>(null);

  const showSetupWizard = useBrandingStore((s) => s.showSetupWizard);
  const setShowSetupWizard = useBrandingStore((s) => s.setShowSetupWizard);
  const setupCompleted = useBrandingStore((s) => s.setupCompleted);
  const loadFromDisk = useBrandingStore((s) => s.loadFromDisk);

  const licenseStatus = useLicenseStore((s) => s.status);
  const licenseChecking = useLicenseStore((s) => s.checking);
  const setLicenseStatus = useLicenseStore((s) => s.setStatus);
  const setLicenseChecking = useLicenseStore((s) => s.setChecking);

  // Verify the license on launch. An active local lease lets the app open
  // immediately while the signed lease is refreshed online in the background.
  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.licenseGetStatus) {
      // Browser preview builds have no licensing bridge.
      setLicenseChecking(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const local = await api.licenseGetStatus!();
        if (cancelled) return;

        if (local.status === 'active') {
          setLicenseStatus(local);
          void api
            .licenseRefresh?.()
            .then((next) => {
              if (!cancelled && next) setLicenseStatus(next);
            })
            .catch(() => {});
        } else {
          const next = (await api.licenseRefresh?.().catch(() => local)) || local;
          if (!cancelled) setLicenseStatus(next);
        }
      } catch {
        if (!cancelled) {
          setLicenseStatus({
            status: 'blocked',
            reason: 'LICENSE_CHECK_FAILED',
            message:
              'The local license could not be checked. Restart the app, or reconnect and try again.',
            machineId: '',
            machineName: '',
            online: false,
            canRetry: true,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [setLicenseStatus, setLicenseChecking]);

  // Revalidate periodically and when the window regains focus, so a revoked
  // seat is picked up without waiting for a restart.
  useEffect(() => {
    if (licenseStatus?.status !== 'active') return;
    const api = window.electronAPI;
    if (!api?.licenseRefresh) return;

    const run = () => {
      const state = useLicenseStore.getState();
      if (Date.now() - (state.lastCheckedAt || 0) < 15 * 60 * 1000) return;
      void api
        .licenseRefresh!()
        .then((next) => {
          if (next) {
            state.setStatus(next);
            state.markChecked();
          }
        })
        .catch(() => {});
    };

    const timer = window.setInterval(run, 4 * 60 * 60 * 1000);
    window.addEventListener('focus', run);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', run);
    };
  }, [licenseStatus?.status]);

  useEffect(() => {
    void loadFromDisk();
    void hydrateCustomSymbolsFromDisk();

    window.electronAPI?.recoveryLoad?.().then((snap) => {
      if (snap && snap.trim()) {
        setRecoveryWid(snap);
      }
    }).catch(() => {});

    const unsubClose = window.electronAPI?.onConfirmClose?.(() => {
      setShowClosePrompt(true);
    });

    // Auto-save recovery snapshot every 45s while unsaved changes exist
    const autoTimer = window.setInterval(() => {
      const ds = useDesignStore.getState();
      if (ds.isDirty && ds.nodes.length > 0 && window.electronAPI?.recoverySave) {
        void window.electronAPI.recoverySave(ds.exportToWidJson());
      }
    }, 45000);

    return () => {
      unsubClose?.();
      window.clearInterval(autoTimer);
    };
  }, [loadFromDisk]);

  const handleSaveAndClose = async () => {
    try {
      const res = await saveDesignInteractive(false);
      if (res.saved) {
        setShowClosePrompt(false);
        window.electronAPI?.windowForceClose?.();
      }
    } catch {
      // Keep prompt open if save failed
    }
  };

  const handleDiscardAndClose = async () => {
    await window.electronAPI?.recoveryClear?.();
    setShowClosePrompt(false);
    window.electronAPI?.windowForceClose?.();
  };

  // Checking the local license lease before the workspace is shown.
  if (licenseChecking) {
    return (
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 antialiased font-sans select-none">
        <FramelessBar />
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <Loader2 size={26} className="animate-spin text-blue-400" />
          <p className="text-xs font-medium text-slate-400">
            Checking your WhizPoint ID license…
          </p>
        </div>
      </div>
    );
  }

  // A blocked, expired or missing license locks the workspace.
  if (licenseStatus && licenseStatus.status !== 'active') {
    return (
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 antialiased font-sans select-none">
        <FramelessBar />
        <LicenseGate
          status={licenseStatus}
          onStatusChange={setLicenseStatus}
        />
      </div>
    );
  }

  // Dedicated Full-Window Installation & Provisioning Wizard on Initial Install / Setup
  if (showSetupWizard && !setupCompleted) {
    return (
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 antialiased font-sans select-none">
        <FramelessBar />
        <div className="flex-1 overflow-hidden relative">
          <SetupWizardModal
            isOpen={true}
            isStandaloneInstallWizard={true}
            allowSkipOrClose={false}
            onCompleted={() => setShowSetupWizard(false)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-50 text-slate-800 antialiased font-sans select-none">
      <FramelessBar />
      <AppLayout activeViewport={activeViewport} setActiveViewport={setActiveViewport} />

      {/* Interactive Setup & Branding Wizard Modal (re-configurable from Settings) */}
      {showSetupWizard && setupCompleted && (
        <SetupWizardModal
          isOpen={showSetupWizard}
          isStandaloneInstallWizard={false}
          allowSkipOrClose={true}
          onCompleted={() => setShowSetupWizard(false)}
          onClose={() => setShowSetupWizard(false)}
        />
      )}

      {/* Crash Recovery Prompt */}
      {recoveryWid && !showSetupWizard && (
        <div className="fixed bottom-4 right-4 z-50 bg-white border border-amber-300 rounded-2xl shadow-2xl p-4 w-80 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-700 font-bold text-xs">
            <RotateCcw size={15} /> Unsaved Design Recovery Found
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            A recent unsaved layout snapshot was recovered from your persistent vault. Restore it?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRecoveryWid(null);
                void window.electronAPI?.recoveryClear?.();
              }}
              className="px-3 py-1.5 rounded-lg text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => {
                useDesignStore.getState().loadFromWid(recoveryWid, null);
                setRecoveryWid(null);
                void window.electronAPI?.recoveryClear?.();
              }}
              className="px-3 py-1.5 rounded-lg text-[11px] bg-amber-600 hover:bg-amber-700 text-white font-semibold"
            >
              Restore Design
            </button>
          </div>
        </div>
      )}

      {/* Unsaved Changes Close Guard */}
      {showClosePrompt && (
        <div className="fixed inset-0 z-[90] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-600 mb-2">
              <AlertTriangle size={20} />
              <h3 className="text-base font-bold text-slate-900">Save Changes Before Closing?</h3>
            </div>
            <p className="text-xs text-slate-600 mb-5 leading-relaxed">
              Your current ID card layout has unsaved modifications. Save your <code>.wid</code> file before exiting?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClosePrompt(false)}
                className="px-3.5 py-2 rounded-xl text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDiscardAndClose()}
                className="px-3.5 py-2 rounded-xl text-xs bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200"
              >
                Don&apos;t Save
              </button>
              <button
                type="button"
                onClick={() => void handleSaveAndClose()}
                className="px-4 py-2 rounded-xl text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm"
              >
                Save & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
