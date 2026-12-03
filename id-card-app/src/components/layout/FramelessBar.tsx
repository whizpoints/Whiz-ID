import { Maximize, Minus, X } from 'lucide-react';
import brandLogo from '@/assets/logo.png';
import brandFavicon from '@/assets/favicon.ico';
import { useDesignStore } from '@/store/useDesignStore';
import { useBrandingStore } from '@/store/useBrandingStore';

const triggerIpc = (channel: 'window-minimize' | 'window-maximize' | 'window-close') => {
  if (typeof window !== 'undefined' && window.electronAPI) {
    if (channel === 'window-minimize') window.electronAPI.windowMinimize();
    else if (channel === 'window-maximize') window.electronAPI.windowMaximize();
    else if (channel === 'window-close') window.electronAPI.windowClose();
  }
};

export function FramelessBar() {
  const currentFilePath = useDesignStore((s) => s.currentFilePath);
  const templateName = useDesignStore((s) => s.templateName);
  const isDirty = useDesignStore((s) => s.isDirty);
  const businessName = useBrandingStore((s) => s.businessName);
  const logoDataUrl = useBrandingStore((s) => s.logoDataUrl);

  const activeFileLabel = currentFilePath
    ? currentFilePath.split(/[\\/]/).pop()
    : templateName;

  return (
    <div className="h-8 bg-slate-100/90 border-b border-slate-200/80 backdrop-blur flex items-center justify-between px-3 text-slate-700 drag-region select-none w-full z-50 relative">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 min-w-0">
        <img
          src={logoDataUrl || brandLogo}
          alt={businessName || 'WhizPoint ID'}
          className="w-4 h-4 object-contain rounded-xs shrink-0"
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src !== brandFavicon) {
              target.src = brandFavicon;
            }
          }}
        />
        <span className="tracking-tight font-bold text-slate-900 truncate">
          {businessName || 'WhizPoint ID'}
        </span>
        <span className="text-[10px] bg-blue-100 text-blue-700 font-medium px-1.5 py-0.2 rounded-full border border-blue-200/60 shrink-0">
          v1.4.7
        </span>
        <span className="text-slate-300 mx-0.5">—</span>
        <span
          className="text-[11px] font-medium text-slate-500 truncate max-w-[320px]"
          title={currentFilePath || templateName}
        >
          {activeFileLabel}
          {isDirty ? ' *' : ''}
        </span>
      </div>

      <div className="flex no-drag-region h-full absolute right-0 top-0 items-center">
        <button
          onClick={() => triggerIpc('window-minimize')}
          className="h-full px-3.5 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors flex items-center justify-center"
          title="Minimize"
        >
          <Minus size={13} strokeWidth={2.5} />
        </button>
        <button
          onClick={() => triggerIpc('window-maximize')}
          className="h-full px-3.5 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors flex items-center justify-center"
          title="Maximize"
        >
          <Maximize size={13} strokeWidth={2.2} />
        </button>
        <button
          onClick={() => triggerIpc('window-close')}
          className="h-full px-4 hover:bg-rose-500 hover:text-white text-slate-600 transition-colors flex items-center justify-center"
          title="Close"
        >
          <X size={14} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
