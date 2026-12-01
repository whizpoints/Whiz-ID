import type { StudentRecord } from './cardRenderer';

export interface PhotoMatchResult {
  matchedCount: number;
  unmatchedCount: number;
  totalRecords: number;
  updatedRows: StudentRecord[];
}

/**
 * Normalizes an identifier string for robust matching:
 * trims, lowercases, removes surrounding quotes and trailing file extensions
 */
export function normalizeIdentifier(val: any): string {
  if (val == null) return '';
  let str = String(val).trim().toLowerCase();
  // Strip common leading/trailing quotes or whitespace
  str = str.replace(/^["']+|["']+$/g, '').trim();
  // If user entered a filename like "101.jpg" or "101.png", strip the extension for base matching
  const lastDot = str.lastIndexOf('.');
  if (lastDot > 0 && /\.(jpe?g|png|webp|bmp|gif|svg)$/i.test(str)) {
    return str.substring(0, lastDot).trim();
  }
  return str;
}

/**
 * Strips directory path and file extension from a filename, lowercased & trimmed
 */
export function getBaseFilename(filename: string): string {
  const withoutPath = filename.replace(/^.*[\\/]/, '');
  const lastDotIndex = withoutPath.lastIndexOf('.');
  if (lastDotIndex === -1) return withoutPath.trim().toLowerCase();
  return withoutPath.substring(0, lastDotIndex).trim().toLowerCase();
}

/**
 * Priority ranking for file extensions: PNG takes precedence over JPG/JPEG/WEBP
 */
function getExtensionPriority(filename: string): number {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (ext === 'png') return 10;
  if (ext === 'jpeg' || ext === 'jpg') return 5;
  if (ext === 'webp') return 4;
  if (ext === 'bmp') return 3;
  return 1;
}

/**
 * Extracts the photo identifier from a student/staff record.
 * Prioritizes explicit Photo ID columns first:
 * 1. photo_id, photoid, photo id, photo_name, photoname, image, picture, photo
 * 2. adm_no, admno, adm no, admission_no, admissionno, admission number, adm
 * 3. id_no, idno, student_id, studentid, reg_no, regno, code, id
 */
export function extractPhotoIdentifier(row: Record<string, any>): string {
  if (!row || typeof row !== 'object') return '';

  // 1. High priority: Explicit Photo ID columns
  const photoKeys = [
    'photo_id',
    'photoid',
    'photo id',
    'photo_name',
    'photoname',
    'photo',
    'image',
    'image_id',
    'imageid',
    'picture',
    'picture_id',
    'pic',
  ];

  for (const targetKey of photoKeys) {
    const cleanTarget = targetKey.replace(/[\s_-]+/g, '');
    for (const [k, v] of Object.entries(row)) {
      if (k.toLowerCase().replace(/[\s_-]+/g, '') === cleanTarget) {
        const norm = normalizeIdentifier(v);
        if (norm) return norm;
      }
    }
  }

  // 2. Next priority: Admission Number columns
  const admKeys = [
    'adm_no',
    'admno',
    'adm no',
    'student_adm_no',
    'studentadmno',
    'student adm no',
    'admission_no',
    'admissionno',
    'admission number',
    'adm',
  ];

  for (const targetKey of admKeys) {
    const cleanTarget = targetKey.replace(/[\s_-]+/g, '');
    for (const [k, v] of Object.entries(row)) {
      if (k.toLowerCase().replace(/[\s_-]+/g, '') === cleanTarget) {
        const norm = normalizeIdentifier(v);
        if (norm) return norm;
      }
    }
  }

  // 3. Fallback priority: General ID / Reg / Student columns
  const idKeys = [
    'student_id',
    'studentid',
    'id_no',
    'idno',
    'id number',
    'reg_no',
    'regno',
    'registration_no',
    'staff_id',
    'staffid',
    'roll_no',
    'rollno',
    'code',
    'id',
  ];

  for (const targetKey of idKeys) {
    const cleanTarget = targetKey.replace(/[\s_-]+/g, '');
    for (const [k, v] of Object.entries(row)) {
      if (k.toLowerCase().replace(/[\s_-]+/g, '') === cleanTarget) {
        const norm = normalizeIdentifier(v);
        if (norm) return norm;
      }
    }
  }

  return '';
}

/**
 * Finds the Admission Number from a student record (preserves existing admNo lookup)
 */
export function extractAdmNo(row: Record<string, any>): string {
  if (row.admNo) return String(row.admNo).trim();
  if (row.ADM_NO) return String(row.ADM_NO).trim();
  if (row['ADM NO']) return String(row['ADM NO']).trim();
  if (row.adm_no) return String(row.adm_no).trim();
  if (row['Admission No']) return String(row['Admission No']).trim();
  if (row['ADMISSION NUMBER']) return String(row['ADMISSION NUMBER']).trim();

  for (const [k, v] of Object.entries(row)) {
    const norm = k.toLowerCase().replace(/[\s_-]+/g, '');
    if (norm === 'admno' || norm === 'adm' || norm === 'admissionno' || norm === 'admissionnumber') {
      if (v != null) return String(v).trim();
    }
  }

  return '';
}

/**
 * Registers multiple index keys for a photo filename (e.g., base, no-zeros, stripped-prefix)
 * with strict extension priority (PNG > JPG/JPEG > WEBP).
 */
function registerKeysInMap<T extends { priority: number }>(
  map: Map<string, T>,
  baseFilename: string,
  entry: T
) {
  const base = baseFilename.trim().toLowerCase();
  if (!base) return;

  const keys = new Set<string>();
  keys.add(base);

  // Without leading zeros (e.g. "001" -> "1")
  const noZeros = base.replace(/^0+/, '');
  if (noZeros) keys.add(noZeros);

  // Without spaces, underscores, dashes (e.g. "photo_001" -> "photo001")
  const clean = base.replace(/[\s_-]+/g, '');
  if (clean) {
    keys.add(clean);
    const cleanNoZeros = clean.replace(/^0+/, '');
    if (cleanNoZeros) keys.add(cleanNoZeros);
  }

  // Without common photo/id prefixes (e.g. "photo_101" -> "101", "std-001" -> "001")
  const strippedPrefix = base.replace(/^(photo|student|std|img|pic|image)[\s_-]*/i, '');
  if (strippedPrefix && strippedPrefix !== base) {
    keys.add(strippedPrefix);
    const strippedNoZeros = strippedPrefix.replace(/^0+/, '');
    if (strippedNoZeros) keys.add(strippedNoZeros);
  }

  for (const k of keys) {
    const existing = map.get(k);
    if (!existing || entry.priority > existing.priority) {
      map.set(k, entry);
    }
  }
}

/**
 * Generates an exhaustive list of lookup candidates for a student record
 */
function generateLookupCandidates(photoId: string, adm: string): string[] {
  const candidates = new Set<string>();

  const addVariants = (val: string) => {
    if (!val) return;
    const v = val.trim().toLowerCase();
    if (!v) return;

    candidates.add(v);

    const noZeros = v.replace(/^0+/, '');
    if (noZeros) candidates.add(noZeros);

    const clean = v.replace(/[\s_-]+/g, '');
    if (clean) {
      candidates.add(clean);
      const cleanNoZeros = clean.replace(/^0+/, '');
      if (cleanNoZeros) candidates.add(cleanNoZeros);
    }

    const stripped = v.replace(/^(photo|student|std|img|pic|image)[\s_-]*/i, '');
    if (stripped && stripped !== v) {
      candidates.add(stripped);
      const strippedNoZeros = stripped.replace(/^0+/, '');
      if (strippedNoZeros) candidates.add(strippedNoZeros);
    }

    // Number zero-padding variants up to 6 digits (e.g. "1" -> "01", "001", "0001")
    const numBase = noZeros || v;
    if (/^\d+$/.test(numBase)) {
      candidates.add(numBase.padStart(2, '0'));
      candidates.add(numBase.padStart(3, '0'));
      candidates.add(numBase.padStart(4, '0'));
      candidates.add(numBase.padStart(5, '0'));
      candidates.add(numBase.padStart(6, '0'));
    }
  };

  addVariants(photoId);
  addVariants(adm);

  return Array.from(candidates);
}

/**
 * Matches photos in a directory against student records using photo_id, photoid, or ADM_NO.
 * Automatically prioritizes PNG files over JPG/JPEG files when duplicate filenames exist.
 */
export async function matchPhotosToRecords(
  directoryPath: string,
  rows: StudentRecord[]
): Promise<PhotoMatchResult> {
  let matchedCount = 0;
  let unmatchedCount = 0;

  // 1. Try using Electron API if available
  if (typeof window !== 'undefined' && window.electronAPI) {
    try {
      const files = await window.electronAPI.readDir(directoryPath);
      const imageFiles = files.filter((f) => /\.(jpe?g|png|webp|bmp)$/i.test(f));

      // Build a lookup map of baseFilename -> full file path with PNG priority
      const fileMap = new Map<string, { path: string; priority: number }>();

      const normalizedDir = directoryPath.replace(/\\/g, '/').replace(/\/+$/, '');

      for (const file of imageFiles) {
        const base = getBaseFilename(file);
        const fullPath = `${normalizedDir}/${file}`;
        const priority = getExtensionPriority(file);

        registerKeysInMap(fileMap, base, { path: fullPath, priority });
      }

      // Process rows
      const updatedRows = await Promise.all(
        rows.map(async (row) => {
          // Identify matching key: photo_id -> adm_no -> other ID
          const photoId = extractPhotoIdentifier(row);
          const adm = extractAdmNo(row) || photoId;

          if (!photoId && !adm) {
            unmatchedCount++;
            return {
              ...row,
              admNo: row.admNo || '',
              status: 'failed' as const,
              failureReason: 'Missing Photo ID or Admission Number',
            };
          }

          // Search all variation candidates
          const candidates = generateLookupCandidates(photoId, adm);

          let matchedEntry: { path: string; priority: number } | undefined;
          for (const cand of candidates) {
            if (cand && fileMap.has(cand)) {
              matchedEntry = fileMap.get(cand);
              break;
            }
          }

          if (matchedEntry) {
            matchedCount++;
            const matchedFilePath = matchedEntry.path;
            let dataUrl = matchedFilePath;
            try {
              const base64 = await window.electronAPI!.readFileBase64(matchedFilePath);
              const ext = matchedFilePath.split('.').pop()?.toLowerCase() || 'jpeg';
              const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
              dataUrl = `data:${mime};base64,${base64}`;
            } catch (err) {
              console.warn('Failed to convert photo file to base64, using path URL', err);
            }

            return {
              ...row,
              admNo: adm || row.admNo || photoId,
              photoSrc: dataUrl,
              status: 'valid' as const,
              failureReason: undefined,
            };
          } else {
            unmatchedCount++;
            return {
              ...row,
              admNo: adm || row.admNo || photoId,
              status: 'failed' as const,
              failureReason: 'Missing Photo',
            };
          }
        })
      );

      return {
        matchedCount,
        unmatchedCount,
        totalRecords: rows.length,
        updatedRows,
      };
    } catch (e) {
      console.error('Failed reading directory via Electron API:', e);
    }
  }

  // Fallback if not in Electron or reading directory failed
  const updatedRows = rows.map((row) => {
    const photoId = extractPhotoIdentifier(row);
    const adm = extractAdmNo(row) || photoId;

    if (!row.photoSrc) {
      unmatchedCount++;
      return {
        ...row,
        admNo: adm || row.admNo || photoId,
        status: 'failed' as const,
        failureReason: 'Missing Photo',
      };
    }
    matchedCount++;
    return {
      ...row,
      admNo: adm || row.admNo || photoId,
      status: 'valid' as const,
      failureReason: undefined,
    };
  });

  return {
    matchedCount,
    unmatchedCount,
    totalRecords: rows.length,
    updatedRows,
  };
}

/**
 * Matches photos from browser FileList (for Web browser environments or drag-drop photo folders)
 * Automatically prioritizes PNG files over JPG/JPEG files when duplicate filenames exist.
 */
export async function matchBrowserPhotosToRecords(
  files: File[],
  rows: StudentRecord[]
): Promise<PhotoMatchResult> {
  const fileMap = new Map<string, { file: File; priority: number }>();

  for (const f of files) {
    if (/\.(jpe?g|png|webp|bmp)$/i.test(f.name)) {
      const base = getBaseFilename(f.name);
      const priority = getExtensionPriority(f.name);

      registerKeysInMap(fileMap, base, { file: f, priority });
    }
  }

  let matchedCount = 0;
  let unmatchedCount = 0;

  const updatedRows = await Promise.all(
    rows.map(async (row) => {
      const photoId = extractPhotoIdentifier(row);
      const adm = extractAdmNo(row) || photoId;

      if (!photoId && !adm) {
        unmatchedCount++;
        return {
          ...row,
          admNo: row.admNo || '',
          status: 'failed' as const,
          failureReason: 'Missing Photo ID or Admission Number',
        };
      }

      const candidates = generateLookupCandidates(photoId, adm);

      let matchedEntry: { file: File; priority: number } | undefined;
      for (const cand of candidates) {
        if (cand && fileMap.has(cand)) {
          matchedEntry = fileMap.get(cand);
          break;
        }
      }

      if (matchedEntry) {
        matchedCount++;
        const file = matchedEntry.file;
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.readAsDataURL(file);
        });

        return {
          ...row,
          admNo: adm || row.admNo || photoId,
          photoSrc: dataUrl,
          status: 'valid' as const,
          failureReason: undefined,
        };
      } else {
        unmatchedCount++;
        return {
          ...row,
          admNo: adm || row.admNo || photoId,
          status: 'failed' as const,
          failureReason: 'Missing Photo',
        };
      }
    })
  );

  return {
    matchedCount,
    unmatchedCount,
    totalRecords: rows.length,
    updatedRows,
  };
}
