import { CheckCircle2, FileText, ExternalLink, X, RefreshCw, Printer, Download } from 'lucide-react';
import brandLogo from '@/assets/logo.png';
import brandFavicon from '@/assets/favicon.ico';
import { useBrandingStore } from '@/store/useBrandingStore';

export interface PrintingProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  statusMessage: string;
  currentStep?: number;
  totalSteps?: number;
  timeRemaining?: string;
  isCompleted?: boolean;
  savedFilename?: string;
  onOpenDocument?: () => void;
  onSaveDocument?: () => void;
  onPrintDirect?: () => void;
}

export function PrintingProgressModal({
  isOpen,
  onClose,
  title = 'Generating Print Document',
  subtitle = '600 DPI Production Engine',
  statusMessage,
  currentStep = 0,
  totalSteps = 0,
  timeRemaining,
  isCompleted = false,
  savedFilename,
  onOpenDocument,
  onSaveDocument,
  onPrintDirect,
}: PrintingProgressModalProps) {
  const businessName = useBrandingStore((s) => s.businessName);
  const logoDataUrl = useBrandingStore((s) => s.logoDataUrl);

  if (!isOpen) return null;

  const percentage =
    totalSteps > 0 ? Math.min(100, Math.round((currentStep / totalSteps) * 100)) : isCompleted ? 100 : 50;
  const activeLogo = logoDataUrl || brandLogo;
  const activeName = businessName?.trim() || 'Print Engine';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 select-none">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-800 transition-all duration-200 animate-in fade-in zoom-in-95">
        {/* Top Header Strip */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src={activeLogo}
              alt={activeName}
              className="w-4 h-4 object-contain"
              onError={(e) => {
                const target = e.currentTarget;
                if (target.src !== brandFavicon) {
                  target.src = brandFavicon;
                }
              }}
            />
            <span className="font-bold text-xs tracking-tight text-slate-900">{activeName}</span>
            <span className="text-[10px] bg-blue-100 text-blue-700 font-semibold px-2 py-0.5 rounded-full border border-blue-200">
              PDF & Print
            </span>
          </div>

          {isCompleted && (
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-1 rounded-lg transition-colors"
              title="Close"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 flex flex-col items-center text-center space-y-4">
          {/* Animated Brand Emblem */}
          <div className="relative flex items-center justify-center my-1">
            <div
              className={`w-16 h-16 rounded-2xl p-2.5 flex items-center justify-center transition-all duration-300 ${
                isCompleted
                  ? 'bg-emerald-50 border-2 border-emerald-500 shadow-lg shadow-emerald-500/10'
                  : 'bg-blue-50/80 border-2 border-blue-500 shadow-lg shadow-blue-500/15'
              }`}
            >
              <img
                src={activeLogo}
                alt={activeName}
                className={`w-full h-full object-contain ${!isCompleted ? 'animate-pulse' : ''}`}
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.src !== brandFavicon) {
                    target.src = brandFavicon;
                  }
                }}
              />
            </div>

            {!isCompleted ? (
              <div className="absolute -inset-1.5 rounded-2xl border-2 border-transparent border-t-blue-600 border-r-blue-400 animate-spin pointer-events-none" />
            ) : (
              <div className="absolute -bottom-1 -right-1 bg-emerald-600 text-white rounded-full p-1 shadow-md">
                <CheckCircle2 size={15} />
              </div>
            )}
          </div>

          {/* Titles */}
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              {isCompleted ? 'Document Ready!' : title}
            </h3>
            <p className="text-xs text-slate-500 font-medium">{subtitle}</p>
          </div>

          {/* Dynamic Status Display */}
          <div className="w-full bg-slate-50 border border-slate-200/90 rounded-xl p-3.5 text-xs space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span className="flex items-center gap-1.5 text-blue-700">
                {!isCompleted ? (
                  <>
                    <RefreshCw size={12} className="animate-spin text-blue-600" />
                    <span>Processing</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={13} className="text-emerald-600" />
                    <span className="text-emerald-700 font-bold">Complete</span>
                  </>
                )}
              </span>
              <div className="flex items-center gap-2">
                {!isCompleted && timeRemaining && (
                  <span className="text-blue-700 font-mono text-[10.5px] font-bold bg-blue-100/70 border border-blue-200/80 px-2 py-0.5 rounded-md">
                    {timeRemaining}
                  </span>
                )}
                <span className="font-mono text-slate-700">
                  {totalSteps > 0 ? `${currentStep} / ${totalSteps} (${percentage}%)` : `${percentage}%`}
                </span>
              </div>
            </div>

            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden shadow-inner">
              <div
                className={`h-full transition-all duration-300 rounded-full ${
                  isCompleted ? 'bg-emerald-600' : 'bg-gradient-to-r from-blue-600 to-indigo-600'
                }`}
                style={{ width: `${percentage}%` }}
              />
            </div>

            <p className="text-[11px] text-slate-600 font-medium leading-relaxed break-words">
              {statusMessage}
            </p>
          </div>

          {/* Saved Document Info */}
          {savedFilename && (
            <div className="w-full bg-blue-50/60 border border-blue-200/80 rounded-xl p-3 flex items-center gap-2.5 text-left text-xs">
              <div className="p-2 bg-blue-600 text-white rounded-lg flex-shrink-0">
                <FileText size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-slate-900 truncate" title={savedFilename}>{savedFilename}</div>
                <div className="text-[10px] text-slate-500">Unique Print-Ready PDF</div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="w-full pt-2 flex flex-wrap items-center justify-end gap-2">
            {isCompleted ? (
              <>
                {onSaveDocument && (
                  <button
                    onClick={onSaveDocument}
                    className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors"
                    title="Save PDF file to a folder on your PC"
                  >
                    <Download size={14} /> Save PDF As
                  </button>
                )}
                {onOpenDocument && (
                  <button
                    onClick={onOpenDocument}
                    className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors"
                  >
                    <ExternalLink size={14} /> Open PDF
                  </button>
                )}
                {onPrintDirect && (
                  <button
                    onClick={onPrintDirect}
                    className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 px-3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors"
                    title="Send directly to printer"
                  >
                    <Printer size={14} /> Print Now
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors border border-slate-200"
                >
                  Done
                </button>
              </>
            ) : (
              <div className="w-full text-center text-[11px] text-slate-400 font-medium py-1">
                Compiling high-resolution production document...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
