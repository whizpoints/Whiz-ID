import { useDesignStore } from '@/store/useDesignStore';
import { Settings as SettingsIcon, AlertTriangle, Database, Printer, HardDrive, RefreshCcw } from 'lucide-react';

export function Settings() {
  const setStageScale = useDesignStore(state => state.setStageScale);
  const setStagePos = useDesignStore(state => state.setStagePos);

  const resetDesign = () => {
    setStageScale(0);
    setStagePos({ x: 0, y: 0 });
    // clear nodes could also be added here if desired
  };

  return (
    <div className="flex h-full w-full bg-slate-50 text-slate-800 select-none">
      <div className="w-80 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 z-10 shadow-sm">
        <div className="p-4 border-b border-slate-200 font-bold text-base text-slate-800 flex items-center gap-2">
          <SettingsIcon size={20} className="text-blue-600" /> App Settings
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="p-3 space-y-1">
            <button className="w-full text-left px-3.5 py-2.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-semibold flex items-center gap-2 border border-blue-100 shadow-xs">
              <Database size={15} /> Data Management
            </button>
            <button className="w-full text-left px-3.5 py-2.5 hover:bg-slate-100 rounded-lg text-xs text-slate-600 font-medium flex items-center gap-2 transition-colors">
              <Printer size={15} /> Hardware Profiles
            </button>
            <button className="w-full text-left px-3.5 py-2.5 hover:bg-slate-100 rounded-lg text-xs text-slate-600 font-medium flex items-center gap-2 transition-colors">
              <HardDrive size={15} /> Storage & Cache
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 p-8 overflow-y-auto bg-slate-50">
        <h2 className="text-xl font-bold text-slate-900 mb-6">Data Management & Reset</h2>

        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-full text-rose-600">
              <AlertTriangle size={24} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-1">Danger Zone</h3>
              <p className="text-xs text-slate-500">
                These actions will permanently delete configurations and local cached data from your disk. Make sure you have exported your PDFs.
              </p>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-800">Reset Canvas View State</h4>
                <p className="text-xs text-slate-500">Recalculates the "Fit to Screen" scaling.</p>
              </div>
              <button
                onClick={resetDesign}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 border border-slate-200"
              >
                <RefreshCcw size={14} /> Reset View
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-rose-600">Clear All Settings</h4>
                <p className="text-xs text-slate-500">Wipes local storage databases completely.</p>
              </div>
              <button
                onClick={() => {
                  localStorage.clear();
                  window.location.reload();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white rounded-lg transition-colors shadow-sm"
              >
                Factory Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
