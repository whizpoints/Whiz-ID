import { useState, useEffect, useRef } from 'react';
import type { StudentRecord } from '@/services/cardRenderer';
import { useDesignStore } from '@/store/useDesignStore';
import { useDataStore } from '@/store/useDataStore';
import {
  renderCardToCanvas,
  downloadCanvasAsPng,
  CR80_WIDTH_600DPI,
  CR80_HEIGHT_600DPI,
} from '@/services/cardRenderer';
import { ChevronLeft, ChevronRight, Edit3, Download, X, AlertCircle } from 'lucide-react';
import { EditRecordModal } from './EditRecordModal';
import { useBrandingStore } from '@/store/useBrandingStore';

interface SinglePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  rows: StudentRecord[];
  columns: string[];
  initialIndex?: number;
  onUpdateRow: (id: string, updates: Partial<StudentRecord>) => void;
  batchName?: string;
}

export function SinglePreviewModal({
  isOpen,
  onClose,
  rows,
  columns,
  initialIndex = 0,
  onUpdateRow,
  batchName = 'Batch',
}: SinglePreviewModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [renderedDataUrl, setRenderedDataUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);

  const nodes = useDesignStore((state) => state.nodes);
  const frontBackground = useDesignStore((state) => state.frontBackground);
  const cardWidth = useDesignStore((state) => state.cardWidth);
  const cardHeight = useDesignStore((state) => state.cardHeight);
  const savedTemplates = useDesignStore((state) => state.savedTemplates);
  const batches = useDataStore((state) => state.batches);
  const activeBatchId = useDataStore((state) => state.activeBatchId);
  const businessName = useBrandingStore((s) => s.businessName);
  const taglineOrContact = useBrandingStore((s) => s.taglineOrContact);
  const logoDataUrl = useBrandingStore((s) => s.logoDataUrl);
  const activeBatch = batches.find((b) => b.id === activeBatchId);
  const matchedTemplate = activeBatch?.templateId
    ? savedTemplates.find((t) => t.id === activeBatch.templateId)
    : undefined;
  const effectiveNodes =
    matchedTemplate?.nodes?.length
      ? matchedTemplate.nodes
      : nodes;
  const effectiveCardWidth = matchedTemplate?.cardWidth || cardWidth;
  const effectiveCardHeight = matchedTemplate?.cardHeight || cardHeight;
  const effectiveCardBackground = matchedTemplate?.frontBackground || frontBackground;

  useEffect(() => {
    Promise.resolve().then(() => {
      setCurrentIndex(initialIndex);
    });
  }, [initialIndex, isOpen]);

  const activeRecord = rows[currentIndex] || rows[0];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen || rows.length === 0 || !activeRecord) return;
    let isCancelled = false;
    const renderCurrentCard = async () => {
      setIsRendering(true);
      try {
        const canvas = await renderCardToCanvas(effectiveNodes, activeRecord, {
          widthPx: CR80_WIDTH_600DPI,
          heightPx: CR80_HEIGHT_600DPI,
          cardWidthMm: effectiveCardWidth,
          cardHeightMm: effectiveCardHeight,
          cardBackground: effectiveCardBackground,
          hideGuides: true,
          highlightUnmatched: true,
        });
        if (!isCancelled) {
          canvasRef.current = canvas;
          setRenderedDataUrl(canvas.toDataURL('image/png'));
        }
      } catch (err) {
        console.error('Failed to render preview card:', err);
      } finally {
        if (!isCancelled) {
          setIsRendering(false);
        }
      }
    };

    renderCurrentCard();
    return () => {
      isCancelled = true;
    };
  }, [currentIndex, activeRecord, effectiveNodes, effectiveCardWidth, effectiveCardHeight, effectiveCardBackground, isOpen, rows.length]);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : rows.length - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev < rows.length - 1 ? prev + 1 : 0));
  };

  const handleDownloadPng = () => {
    if (canvasRef.current) {
      const adm = activeRecord.admNo || activeRecord.id || `student_${currentIndex + 1}`;
      downloadCanvasAsPng(canvasRef.current, `${batchName}_${adm}_CR80.png`);
    }
  };

  const handleSaveEdit = (updates: Partial<StudentRecord>) => {
    if (activeRecord) {
      onUpdateRow(activeRecord.id, updates);
    }
  };

  if (!isOpen || rows.length === 0 || !activeRecord) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-slate-800">
        {/* Header (clean, minimal) */}
        <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Card Preview — {batchName}
            </h3>
            <p className="text-xs text-slate-500">
              High-resolution 600 DPI preview. Cycle through records or fine-tune framing.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg">
            <X size={18} />
          </button>
        </div>

        {/* Main Stage */}
        <div className="flex-1 p-6 flex flex-col items-center justify-center bg-slate-100 relative overflow-hidden">
          {/* Card Image Stage */}
          <div className="w-full max-w-xl aspect-[86/54] bg-white rounded-xl shadow-xl border border-slate-200 relative overflow-hidden flex items-center justify-center">
            {isRendering ? (
              <div className="flex flex-col items-center gap-2 text-slate-400 text-xs">
                <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <span>Rendering card artwork...</span>
              </div>
            ) : renderedDataUrl ? (
              <img
                src={renderedDataUrl}
                alt="CR80 Card Preview"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-slate-400 text-xs">Failed to render card preview</div>
            )}

            {/* Missing Photo Warning Badge */}
            {activeRecord?.status === 'failed' && (
              <div className="absolute top-3 right-3 bg-rose-600 text-white text-[11px] px-2.5 py-1 rounded-full shadow font-semibold flex items-center gap-1">
                <AlertCircle size={12} /> Missing Photo
              </div>
            )}
          </div>

          {/* Record Details Bar */}
          <div className="mt-4 flex items-center gap-6 text-xs text-slate-500 font-medium">
            <span>
              Name: <strong className="text-slate-800">{activeRecord?.name || 'N/A'}</strong>
            </span>
            <span>
              ADM NO: <strong className="text-slate-800">{activeRecord?.admNo || 'N/A'}</strong>
            </span>
            <span>
              Status:{' '}
              <span
                className={`font-bold ${
                  activeRecord?.status === 'valid'
                    ? 'text-emerald-600'
                    : activeRecord?.status === 'failed'
                    ? 'text-rose-600'
                    : 'text-amber-600'
                }`}
              >
                {activeRecord?.status?.toUpperCase() || 'PENDING'}
              </span>
            </span>
          </div>
        </div>

        {/* Footer Navigation Toolbar */}
        <div className="p-4 border-t border-slate-200 flex justify-between items-center bg-slate-50">
          {/* Pagination Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-xs"
              title="Previous Card"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-xs text-slate-700 font-semibold px-2 font-mono">
              Record {currentIndex + 1} of {rows.length}
            </span>
            <button
              onClick={handleNext}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-xs"
              title="Next Card"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            {businessName && (
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 pr-2 border-r border-slate-200">
                {logoDataUrl && (
                  <img src={logoDataUrl} alt={businessName} className="w-4 h-4 object-contain rounded-xs" />
                )}
                <span className="font-semibold text-slate-700">{businessName}</span>
                {taglineOrContact && <span className="text-slate-400">• {taglineOrContact}</span>}
              </div>
            )}
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-white hover:bg-slate-100 text-slate-700 font-semibold transition-colors border border-slate-200 shadow-xs"
            >
              <Edit3 size={14} /> Edit Record
            </button>
            <button
              onClick={handleDownloadPng}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors shadow-sm"
            >
              <Download size={14} /> Download PNG
            </button>
          </div>
        </div>
      </div>

      {/* Edit Record Modal */}
      {isEditModalOpen && (
        <EditRecordModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          record={activeRecord}
          columns={columns}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  );
}
