import { useEffect, useMemo, useRef, useState } from 'react';
import type { Batch } from '@/store/useDataStore';
import type { SavedTemplate } from '@/store/useDesignStore';
import {
  exportWhizBatchArchive,
  generateSchoolVerificationHtml,
  type PackedWhizBatchResult,
} from '@/services/packageService';
import { useBrandingStore } from '@/store/useBrandingStore';
import { drawBarcodeOrQrOnContext } from '@/services/barcodeService';
import { X, Package, Wifi, FileCheck2, Copy, Check, Download, Link2 } from 'lucide-react';

interface ShareBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: Batch;
  assignedTemplate?: SavedTemplate | null;
  onNotify: (msg: string, type?: 'info' | 'error') => void;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ShareBatchModal({
  isOpen,
  onClose,
  batch,
  assignedTemplate,
  onNotify,
}: ShareBatchModalProps) {
  const [packed, setPacked] = useState<PackedWhizBatchResult | null>(null);
  const [isPacking, setIsPacking] = useState(false);
  const [lanInfo, setLanInfo] = useState<{
    url: string;
    deepLink: string;
    landingUrl: string;
    ip: string;
    port: number;
  } | null>(null);
  const [isStartingLan, setIsStartingLan] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'url' | 'deep' | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI?.startLanShare);

  const validPhotoCount = useMemo(
    () => batch.rows.filter((r) => Boolean(r.photoSrc)).length,
    [batch.rows]
  );

  // Stop LAN server automatically when modal closes
  useEffect(() => {
    if (!isOpen && lanInfo && window.electronAPI?.stopLanShare) {
      void window.electronAPI.stopLanShare();
      Promise.resolve().then(() => setLanInfo(null));
    }
  }, [isOpen, lanInfo]);

  useEffect(() => {
    if (!lanInfo || !qrCanvasRef.current) return;
    const ctx = qrCanvasRef.current.getContext('2d');
    if (!ctx) return;
    drawBarcodeOrQrOnContext(ctx, 152, 152, {
      format: 'qr',
      value: lanInfo.landingUrl,
      fill: '#0f172a',
      backgroundColor: '#ffffff',
      showText: false,
      padding: 6,
    });
  }, [lanInfo]);

  const ensurePacked = async (): Promise<PackedWhizBatchResult> => {
    if (packed) return packed;
    setIsPacking(true);
    try {
      const res = await exportWhizBatchArchive(batch, assignedTemplate);
      setPacked(res);
      return res;
    } finally {
      setIsPacking(false);
    }
  };

  const handleSaveWhizBatch = async () => {
    try {
      const res = await ensurePacked();
      if (window.electronAPI) {
        const dialogRes = await window.electronAPI.showSaveDialog({
          title: 'Save Portable Batch Package (.whizbatch)',
          defaultPath: res.filename,
          filters: [{ name: 'WhizPoint ID Batch (*.whizbatch)', extensions: ['whizbatch'] }],
        });
        if (!dialogRes.canceled && dialogRes.filePath) {
          if (window.electronAPI.writeFileBase64) {
            await window.electronAPI.writeFileBase64(dialogRes.filePath, uint8ToBase64(res.bytes));
          } else {
            await window.electronAPI.writeFile(dialogRes.filePath, res.bytes);
          }
          onNotify(`Saved ${res.filename} (${formatSize(res.packedBytes)})`);
          return;
        }
      }

      const blobBytes = new Uint8Array(res.bytes.byteLength);
      blobBytes.set(res.bytes);
      const blob = new Blob([blobBytes], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
      onNotify(`Downloaded ${res.filename} (${formatSize(res.packedBytes)})`);
    } catch (err) {
      console.error('Failed to export .whizbatch:', err);
      onNotify('Failed to build .whizbatch archive.', 'error');
    }
  };

  const handleStartLanShare = async () => {
    if (!window.electronAPI?.startLanShare) return;
    setIsStartingLan(true);
    try {
      const res = await ensurePacked();
      const base64 = uint8ToBase64(res.bytes);
      const info = await window.electronAPI.startLanShare(base64, res.filename);
      setLanInfo(info);
    } catch (err) {
      console.error('LAN share failed:', err);
      onNotify('Failed to start local Wi-Fi share server.', 'error');
    } finally {
      setIsStartingLan(false);
    }
  };

  const handleStopLanShare = async () => {
    if (window.electronAPI?.stopLanShare) {
      await window.electronAPI.stopLanShare();
    }
    setLanInfo(null);
  };

  const handleExportVerificationHtml = async () => {
    const b = useBrandingStore.getState();
    const html = generateSchoolVerificationHtml(batch, {
      businessName: b.businessName,
      taglineOrContact: b.taglineOrContact,
      logoDataUrl: b.logoDataUrl,
    });
    const safeName = batch.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safeName}_Verification_Proof.html`;

    if (window.electronAPI) {
      const dialogRes = await window.electronAPI.showSaveDialog({
        title: 'Export Offline School Verification Sheet (.html)',
        defaultPath: filename,
        filters: [{ name: 'HTML Verification Sheet (*.html)', extensions: ['html'] }],
      });
      if (!dialogRes.canceled && dialogRes.filePath) {
        await window.electronAPI.writeFile(dialogRes.filePath, html);
        onNotify(`Exported school verification HTML to ${dialogRes.filePath}`);
        return;
      }
    }

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${filename}`);
  };

  const copyText = async (text: string, key: 'url' | 'deep') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onNotify('Clipboard copy failed', 'error');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Share & Export Batch: {batch.name}
            </h3>
            <p className="text-[11px] text-slate-500">
              {batch.rows.length} records • {validPhotoCount} matched photos • Auto-compressed for fast transfer
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void handleStopLanShare();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Option 1: Portable .whizbatch Single File */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-lg bg-blue-100 text-blue-700 mt-0.5">
                  <Package size={16} />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    1. Portable Batch File (.whizbatch)
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Single compressed archive bundling Excel + resized JPG photos + assigned `.wid` template. Double-click on any PC with WhizPoint ID to open.
                  </p>
                  {packed && (
                    <div className="mt-1.5 text-[11px] font-mono text-emerald-700 font-semibold">
                      Packed size: {formatSize(packed.packedBytes)}
                      {packed.rawPhotoBytes > 0 && ` (Raw photos ${formatSize(packed.rawPhotoBytes)} compressed)`}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={isPacking}
                onClick={handleSaveWhizBatch}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <Download size={13} />
                {isPacking ? 'Packing...' : 'Save .whizbatch'}
              </button>
            </div>
          </div>

          {/* Option 2: Instant Local Wi-Fi Link + QR Code */}
          {isElectron && (
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 mt-0.5">
                    <Wifi size={16} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      2. Instant Local Wi-Fi Share Link & QR Code
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Transfer directly to another print station or phone on your shop/school Wi-Fi — zero internet or flash drives required.
                    </p>
                  </div>
                </div>
                {!lanInfo ? (
                  <button
                    type="button"
                    disabled={isStartingLan || isPacking}
                    onClick={handleStartLanShare}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 disabled:opacity-50"
                  >
                    {isStartingLan ? 'Starting...' : 'Create Link'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopLanShare}
                    className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-semibold shrink-0"
                  >
                    Stop Server
                  </button>
                )}
              </div>

              {lanInfo && (
                <div className="bg-white border border-emerald-200 rounded-xl p-3 flex flex-col sm:flex-row items-center gap-3">
                  <canvas
                    ref={qrCanvasRef}
                    width={152}
                    height={152}
                    className="w-28 h-28 border border-slate-200 rounded-lg shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2 w-full">
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase">Browser / Phone Page</div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <input
                          readOnly
                          value={lanInfo.landingUrl}
                          className="flex-1 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() => copyText(lanInfo.landingUrl, 'url')}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded text-slate-700"
                          title="Copy HTTP Link"
                        >
                          {copiedKey === 'url' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                        <Link2 size={10} /> Direct WhizPoint ID App Link (Paste in Open Link)
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <input
                          readOnly
                          value={lanInfo.url}
                          className="flex-1 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() => copyText(lanInfo.url, 'deep')}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded text-slate-700"
                          title="Copy Package URL"
                        >
                          {copiedKey === 'deep' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Option 3: School Verification Proof Sheet (.html) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-lg bg-amber-100 text-amber-700 mt-0.5">
                <FileCheck2 size={16} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  3. School Verification Proof (.html)
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Send one lightweight HTML page via WhatsApp so school admins can search and confirm names/photos before PVC printing.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportVerificationHtml}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold shrink-0"
            >
              Export Proof
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
