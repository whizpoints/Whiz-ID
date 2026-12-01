import { zipSync, unzipSync, gzipSync, gunzipSync, strToU8, strFromU8 } from 'fflate';
import * as XLSX from 'xlsx';
import type {
  DesignNode,
  ImageNode,
  CardBackground,
  SavedTemplate,
} from '@/store/useDesignStore';
import type { Batch } from '@/store/useDataStore';
import type { StudentRecord } from './cardRenderer';

export interface PortableWidPayload {
  app: 'WhizPoint ID';
  version: string;
  type: 'layout';
  templateName: string;
  cardWidth: number;
  cardHeight: number;
  frontBackground: CardBackground;
  backBackground: CardBackground;
  nodes: DesignNode[];
  backNodes: DesignNode[];
  _assets?: Record<string, string>;
  exportedAt?: string;
}

export interface WhizBatchManifest {
  app: 'WhizPoint ID';
  version: '2.0';
  type: 'batch';
  exportedAt: string;
  batch: {
    id: string;
    name: string;
    templateId?: string;
    templateName?: string;
    createdAt: string;
    columns: string[];
    rows: Array<
      Omit<StudentRecord, 'photoSrc'> & {
        photoFile?: string;
      }
    >;
  };
  template?: PortableWidPayload;
}

export interface PackedWhizBatchResult {
  bytes: Uint8Array;
  filename: string;
  photoCount: number;
  rawPhotoBytes: number;
  packedBytes: number;
}

export interface ImportedWhizBatchResult {
  batchName: string;
  columns: string[];
  rows: StudentRecord[];
  template?: PortableWidPayload;
}

function uint8ToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function dataUrlToUint8(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    return { bytes: new Uint8Array(0), mime: 'image/jpeg' };
  }
  const mime = match[1];
  const bin = atob(match[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { bytes, mime };
}

/**
 * Resolves any non-data URL (Vite asset path, blob URL, relative URL) into an embedded base64 data URL.
 * Also downsizes overly large raster images (>1400px) so .wid templates stay lightweight & email-friendly.
 */
export async function inlineAndCompactImageUrl(src: string): Promise<string> {
  if (!src) return src;
  if (typeof document === 'undefined') return src;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = src;
    });

    const maxDim = 1400;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    const needsResize = w > maxDim || h > maxDim;

    if (!needsResize && src.startsWith('data:image/')) {
      return src;
    }

    if (needsResize) {
      const ratio = Math.min(maxDim / w, maxDim / h);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return src;
    ctx.drawImage(img, 0, 0, w, h);

    // Preserve lossless PNG for crisp small logos/crests/badges (<150 KB output),
    // otherwise use compact PNG/WebP
    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= 200_000) {
      return pngUrl;
    }
    const webpUrl = canvas.toDataURL('image/webp', 0.88);
    return webpUrl.startsWith('data:image/webp') && webpUrl.length < pngUrl.length ? webpUrl : pngUrl;
  } catch {
    return src;
  }
}

/**
 * Downsizes & JPEG-compresses portrait photos inside .whizbatch packages so 500 students fit cleanly in ~15-25 MB.
 */
export async function optimizePortraitForPackage(
  dataUrl: string,
  maxSide = 760,
  quality = 0.85
): Promise<{ bytes: Uint8Array; ext: string; mime: string }> {
  if (typeof document === 'undefined') {
    const raw = dataUrlToUint8(dataUrl);
    return { bytes: raw.bytes, ext: raw.mime.includes('png') ? 'png' : 'jpg', mime: raw.mime };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = dataUrl;
    });

    let w = img.naturalWidth || img.width || 400;
    let h = img.naturalHeight || img.height || 500;
    if (w > maxSide || h > maxSide) {
      const scale = Math.min(maxSide / w, maxSide / h);
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const raw = dataUrlToUint8(dataUrl);
      return { bytes: raw.bytes, ext: 'jpg', mime: 'image/jpeg' };
    }
    // White backdrop guarantees clean JPEG encoding even if source PNG had alpha corners
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const jpgDataUrl = canvas.toDataURL('image/jpeg', quality);
    const { bytes } = dataUrlToUint8(jpgDataUrl);
    return { bytes, ext: 'jpg', mime: 'image/jpeg' };
  } catch {
    const raw = dataUrlToUint8(dataUrl);
    return { bytes: raw.bytes, ext: raw.mime.includes('png') ? 'png' : 'jpg', mime: raw.mime };
  }
}

/**
 * Builds a deduplicated, 100% self-contained .wid JSON payload where repeated crests/watermarks are stored only once.
 */
export async function buildPortableWidPayload(input: {
  templateName: string;
  cardWidth: number;
  cardHeight: number;
  frontBackground: CardBackground;
  backBackground: CardBackground;
  nodes: DesignNode[];
  backNodes: DesignNode[];
}): Promise<PortableWidPayload> {
  const assetValueToId = new Map<string, string>();
  const assets: Record<string, string> = {};
  let assetSeq = 0;

  const deduplicateNodes = async (list: DesignNode[]): Promise<DesignNode[]> => {
    const cloned: DesignNode[] = JSON.parse(JSON.stringify(list || []));
    for (const node of cloned) {
      if (node.type === 'image') {
        const imgNode = node as ImageNode;
        if (imgNode.src && !imgNode.src.startsWith('__asset__:')) {
          const inlined = await inlineAndCompactImageUrl(imgNode.src);
          let assetId = assetValueToId.get(inlined);
          if (!assetId) {
            assetSeq += 1;
            assetId = `asset_${assetSeq}`;
            assetValueToId.set(inlined, assetId);
            assets[assetId] = inlined;
          }
          imgNode.src = `__asset__:${assetId}`;
        }
      }
    }
    return cloned;
  };

  const front = await deduplicateNodes(input.nodes);
  const back = await deduplicateNodes(input.backNodes);

  return {
    app: 'WhizPoint ID',
    version: '2.0',
    type: 'layout',
    templateName: input.templateName || 'Untitled Template',
    cardWidth: input.cardWidth || 86,
    cardHeight: input.cardHeight || 54,
    frontBackground: input.frontBackground,
    backBackground: input.backBackground,
    nodes: front,
    backNodes: back,
    _assets: Object.keys(assets).length > 0 ? assets : undefined,
    exportedAt: new Date().toISOString(),
  };
}

/**
 * Rehydrates deduplicated __asset__:<id> references inside a parsed .wid object.
 */
export function resolveWidAssets<T extends { nodes: DesignNode[]; backNodes?: DesignNode[]; _assets?: Record<string, string> }>(
  payload: T
): T {
  const assets = payload._assets;
  if (!assets) return payload;

  const hydrateList = (list: DesignNode[] = []): DesignNode[] =>
    list.map((node) => {
      if (node.type === 'image') {
        const imgNode = node as ImageNode;
        if (typeof imgNode.src === 'string' && imgNode.src.startsWith('__asset__:')) {
          const id = imgNode.src.slice('__asset__:'.length);
          if (assets[id]) {
            return { ...imgNode, src: assets[id] };
          }
        }
      }
      return node;
    });

  return {
    ...payload,
    nodes: hydrateList(payload.nodes),
    backNodes: Array.isArray(payload.backNodes) ? hydrateList(payload.backNodes) : undefined,
  };
}

/**
 * Parses either a plain JSON .wid string OR a gzip-compressed .wid binary (0x1F 0x8B magic bytes).
 */
export function parseWidInput(raw: string | Uint8Array | ArrayBuffer): PortableWidPayload | null {
  try {
    let text: string;
    if (typeof raw === 'string') {
      text = raw;
    } else {
      const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
      const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
      text = strFromU8(isGzip ? gunzipSync(bytes) : bytes);
    }
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.nodes)) return null;
    return resolveWidAssets(parsed);
  } catch (err) {
    console.warn('Failed to parse .wid template:', err);
    return null;
  }
}

/**
 * Serializes a .wid template compactly: uses gzip when JSON > 48 KB so shared files stay tiny,
 * while remaining plain JSON for small vector-only templates. Both open seamlessly in parseWidInput().
 */
export function serializePortableWid(payload: PortableWidPayload, forceGzip?: boolean): {
  bytes: Uint8Array;
  isCompressed: boolean;
} {
  const json = JSON.stringify(payload);
  const rawBytes = strToU8(json);
  const shouldCompress = forceGzip ?? rawBytes.length > 48 * 1024;
  if (!shouldCompress) {
    return { bytes: rawBytes, isCompressed: false };
  }
  const gz = gzipSync(rawBytes, { level: 6 });
  if (gz.length < rawBytes.length) {
    return { bytes: gz, isCompressed: true };
  }
  return { bytes: rawBytes, isCompressed: false };
}

/**
 * Packs a full production Batch + matched photos (JPEG-optimized) + Excel sheet + assigned Template into a single compressed .whizbatch ZIP archive.
 */
export async function exportWhizBatchArchive(
  batch: Batch,
  assignedTemplate?: SavedTemplate | null
): Promise<PackedWhizBatchResult> {
  const files: Record<string, Uint8Array> = {};
  let photoCount = 0;
  let rawPhotoBytes = 0;

  const packedRows: WhizBatchManifest['batch']['rows'] = [];

  for (let i = 0; i < batch.rows.length; i++) {
    const row = batch.rows[i];
    const { photoSrc, ...rest } = row;
    let photoFile: string | undefined;

    if (photoSrc && photoSrc.startsWith('data:')) {
      rawPhotoBytes += dataUrlToUint8(photoSrc).bytes.length;
      const optimized = await optimizePortraitForPackage(photoSrc, 760, 0.85);
      const safeId = (row.admNo || row.id || `row_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      photoFile = `photos/${safeId}_${i + 1}.${optimized.ext}`;
      files[photoFile] = optimized.bytes;
      photoCount++;
    }

    packedRows.push({
      ...rest,
      photoFile,
    });
  }

  let portableTemplate: PortableWidPayload | undefined;
  if (assignedTemplate) {
    portableTemplate = await buildPortableWidPayload({
      templateName: assignedTemplate.name,
      cardWidth: assignedTemplate.cardWidth,
      cardHeight: assignedTemplate.cardHeight,
      frontBackground: assignedTemplate.frontBackground || { type: 'solid', color: '#ffffff' },
      backBackground: assignedTemplate.backBackground || { type: 'solid', color: '#ffffff' },
      nodes: assignedTemplate.nodes,
      backNodes: assignedTemplate.backNodes || [],
    });
    files['template.wid'] = strToU8(JSON.stringify(portableTemplate));
  }

  const manifest: WhizBatchManifest = {
    app: 'WhizPoint ID',
    version: '2.0',
    type: 'batch',
    exportedAt: new Date().toISOString(),
    batch: {
      id: batch.id,
      name: batch.name,
      templateId: batch.templateId,
      templateName: batch.templateName,
      createdAt: batch.createdAt,
      columns: batch.columns,
      rows: packedRows,
    },
    template: portableTemplate,
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest));

  // Include human-readable Excel backup inside the package
  const excelRows = batch.rows.map((r, idx) => {
    const obj: Record<string, unknown> = {
      '#': idx + 1,
      Name: r.name || '',
      ADM_NO: r.admNo || '',
    };
    for (const col of batch.columns) {
      if (!(col in obj)) obj[col] = r[col] ?? '';
    }
    obj['Photo Status'] = r.status === 'valid' ? 'Ready' : r.status === 'failed' ? 'Missing Photo' : 'Pending';
    obj['Print Count'] = r.printCount || 0;
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(excelRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Records');
  const xlsxArray = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  files['records.xlsx'] = new Uint8Array(xlsxArray);

  const bytes = zipSync(files, { level: 6 });
  const safeName = batch.name.replace(/[^a-zA-Z0-9_-]/g, '_');

  return {
    bytes,
    filename: `${safeName}.whizbatch`,
    photoCount,
    rawPhotoBytes,
    packedBytes: bytes.length,
  };
}

/**
 * Unpacks a .whizbatch ZIP archive back into Batch rows (rehydrating JPEG/PNG photo files as data URLs) and optional .wid template.
 */
export function importWhizBatchArchive(raw: Uint8Array | ArrayBuffer): ImportedWhizBatchResult {
  const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
  const entries = unzipSync(bytes);
  const manifestBytes = entries['manifest.json'];
  if (!manifestBytes) {
    throw new Error('Invalid .whizbatch package: missing manifest.json');
  }

  const manifest = JSON.parse(strFromU8(manifestBytes)) as WhizBatchManifest;
  if (!manifest?.batch || !Array.isArray(manifest.batch.rows)) {
    throw new Error('Invalid .whizbatch manifest structure');
  }

  let template: PortableWidPayload | undefined;
  if (entries['template.wid']) {
    template = parseWidInput(entries['template.wid']) || undefined;
  } else if (manifest.template) {
    template = resolveWidAssets(manifest.template);
  }

  const rows: StudentRecord[] = manifest.batch.rows.map((item) => {
    const { photoFile, ...rest } = item;
    let photoSrc: string | null = null;
    if (photoFile && entries[photoFile]) {
      const lower = photoFile.toLowerCase();
      const mime = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
      photoSrc = uint8ToDataUrl(entries[photoFile], mime);
    }
    return {
      ...rest,
      photoSrc,
    } as StudentRecord;
  });

  return {
    batchName: manifest.batch.name || 'Imported Batch',
    columns: manifest.batch.columns || [],
    rows,
    template,
  };
}

/**
 * Generates an offline, mobile-friendly self-contained HTML verification proof gallery
 * with a clean single tenant branding footer and real-time timestamp.
 */
export function generateSchoolVerificationHtml(
  batch: Batch,
  branding?: { businessName?: string; taglineOrContact?: string; logoDataUrl?: string | null }
): string {
  const escapeHtml = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const validCount = batch.rows.filter((r) => r.status === 'valid').length;
  const failedCount = batch.rows.filter((r) => r.status === 'failed' || !r.photoSrc).length;
  const nowStr = new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const brandLabel = branding?.businessName?.trim() || 'ID Studio';
  const brandSub = branding?.taglineOrContact?.trim() || '';

  const cardsHtml = batch.rows
    .map((r, idx) => {
      const ok = r.status === 'valid' && Boolean(r.photoSrc);
      const extraCols = batch.columns
        .filter((c) => {
          const n = c.toLowerCase().replace(/[\s_.-]+/g, '');
          return n !== 'name' && n !== 'studname' && n !== 'admno' && n !== 'studentadmno';
        })
        .slice(0, 4)
        .map((c) => `<div><span>${escapeHtml(c)}:</span> <strong>${escapeHtml(r[c])}</strong></div>`)
        .join('');

      return `
      <div class="card ${ok ? 'ok' : 'missing'}" data-search="${escapeHtml(`${r.name || ''} ${r.admNo || ''}`.toLowerCase())}">
        <div class="photo">
          ${r.photoSrc ? `<img src="${r.photoSrc}" alt="${escapeHtml(r.name || 'Student')}" />` : '<div class="no-photo">NO PHOTO</div>'}
        </div>
        <div class="meta">
          <div class="row-top">
            <span class="idx">#${idx + 1}</span>
            <span class="badge ${ok ? 'badge-ok' : 'badge-err'}">${ok ? 'READY' : 'MISSING PHOTO'}</span>
          </div>
          <h3>${escapeHtml(r.name || 'Unnamed Record')}</h3>
          <div class="adm">ADM NO: <strong>${escapeHtml(r.admNo || 'N/A')}</strong></div>
          <div class="extras">${extraCols}</div>
        </div>
      </div>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Proof Verification — ${escapeHtml(batch.name)}</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, Arial, sans-serif; margin: 0; background: #f1f5f9; color: #0f172a; min-height: 100vh; display: flex; flex-direction: column; }
  header { background: #0f172a; color: #fff; padding: 16px 20px; position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
  header h1 { margin: 0; font-size: 16px; }
  header p { margin: 2px 0 0; font-size: 12px; color: #94a3b8; }
  input { padding: 8px 12px; border-radius: 8px; border: 1px solid #334155; background: #1e293b; color: #fff; font-size: 13px; min-width: 240px; }
  main { padding: 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 12px; max-width: 1400px; margin: 0 auto; width: 100%; flex: 1; }
  .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px; display: flex; gap: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
  .card.missing { border-color: #fda4af; background: #fff1f2; }
  .photo { width: 76px; height: 96px; border-radius: 8px; overflow: hidden; border: 1px solid #cbd5e1; flex-shrink: 0; background: #e2e8f0; display: flex; align-items: center; justify-content: center; }
  .photo img { width: 100%; height: 100%; object-fit: cover; }
  .no-photo { font-size: 10px; font-weight: 700; color: #be123c; text-align: center; padding: 4px; }
  .meta { flex: 1; min-width: 0; }
  .row-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
  .idx { font-size: 11px; color: #64748b; font-weight: 600; }
  .badge { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 99px; }
  .badge-ok { background: #d1fae5; color: #065f46; }
  .badge-err { background: #ffe4e6; color: #be123c; }
  h3 { margin: 0 0 2px; font-size: 13px; word-break: break-word; }
  .adm { font-size: 11px; color: #334155; margin-bottom: 4px; }
  .extras { font-size: 11px; color: #475569; line-height: 1.4; }
  .extras span { color: #64748b; }
  footer { max-width: 1400px; width: 100%; margin: 8px auto 16px; padding: 10px 16px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #64748b; }
  footer .brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; color: #334155; }
  footer img { width: 18px; height: 18px; object-fit: contain; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>Verification Sheet — ${escapeHtml(batch.name)}</h1>
      <p>Total: ${batch.rows.length} | Ready: ${validCount} | Missing Photo: ${failedCount}</p>
    </div>
    <input type="search" placeholder="Filter by Name or ADM NO..." oninput="filterCards(this.value)" />
  </header>
  <main>${cardsHtml}</main>
  <footer>
    <span class="brand">
      ${branding?.logoDataUrl ? `<img src="${branding.logoDataUrl}" alt="Logo" />` : ''}
      <span>${escapeHtml(brandLabel)}${brandSub ? ` • ${escapeHtml(brandSub)}` : ''}</span>
    </span>
    <span>Generated: ${escapeHtml(nowStr)}</span>
  </footer>
  <script>
    function filterCards(q) {
      var term = (q || '').trim().toLowerCase();
      document.querySelectorAll('.card').forEach(function(el) {
        el.style.display = !term || el.dataset.search.indexOf(term) !== -1 ? 'flex' : 'none';
      });
    }
  </script>
</body>
</html>`;
}
