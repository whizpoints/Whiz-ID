import * as XLSX from 'xlsx';
import type { StudentRecord } from './cardRenderer';
import { extractAdmNo, extractPhotoIdentifier, normalizeIdentifier } from './photoMatcher';
import { createUniqueId } from '@/store/useDesignStore';

export interface ParsedExcelResult {
  columns: string[];
  rows: StudentRecord[];
  sheetName: string;
}

export interface ExcelPreviewResult {
  columns: string[];
  rawRows: Record<string, any>[];
  sheetName: string;
  detectedNameCol: string;
  detectedIdCol: string;
}

export function detectDefaultColumns(columns: string[]): {
  detectedNameCol: string;
  detectedIdCol: string;
} {
  let detectedNameCol = '';
  let detectedIdCol = '';

  for (const col of columns) {
    const norm = col.toLowerCase().replace(/[\s_.-]+/g, '');
    if (
      !detectedNameCol &&
      (norm === 'name' || norm === 'fullname' || norm === 'studentname' || norm === 'studname')
    ) {
      detectedNameCol = col;
    }
    if (
      !detectedIdCol &&
      (norm === 'photoid' ||
        norm === 'photoname' ||
        norm === 'admno' ||
        norm === 'adm' ||
        norm === 'studentadmno' ||
        norm === 'admissionno' ||
        norm === 'admissionnumber' ||
        norm === 'studentid' ||
        norm === 'idno' ||
        norm === 'id')
    ) {
      detectedIdCol = col;
    }
  }

  if (!detectedNameCol) {
    detectedNameCol =
      columns.find((c) => {
        const n = c.toLowerCase().replace(/[\s_.-]+/g, '');
        return n.includes('name') && !n.includes('parent') && !n.includes('guardian');
      }) ||
      columns.find((c) => c.toLowerCase().includes('name')) ||
      '';
  }

  if (!detectedNameCol && columns.length > 0) detectedNameCol = columns[0];
  return { detectedNameCol, detectedIdCol };
}

export function parseExcelPreview(data: ArrayBuffer | string): ExcelPreviewResult {
  const workbook = XLSX.read(data, { type: typeof data === 'string' ? 'binary' : 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet);

  if (!rawRows || rawRows.length === 0) {
    return {
      columns: [],
      rawRows: [],
      sheetName: firstSheetName,
      detectedNameCol: '',
      detectedIdCol: '',
    };
  }

  const columns = Object.keys(rawRows[0]);
  const { detectedNameCol, detectedIdCol } = detectDefaultColumns(columns);
  return { columns, rawRows, sheetName: firstSheetName, detectedNameCol, detectedIdCol };
}

export function buildStudentRecordsFromExcel(
  rawRows: Record<string, any>[],
  columns: string[],
  mapping?: { nameColumn?: string; idColumn?: string }
): StudentRecord[] {
  return rawRows.map((row) => {
    const mappedIdVal = mapping?.idColumn ? normalizeIdentifier(row[mapping.idColumn]) : '';
    const photoId = mappedIdVal || extractPhotoIdentifier(row);
    const admNo = (mapping?.idColumn && row[mapping.idColumn] != null
      ? String(row[mapping.idColumn]).trim()
      : '') || extractAdmNo(row) || photoId;

    let name = '';
    if (mapping?.nameColumn && row[mapping.nameColumn] != null) {
      name = String(row[mapping.nameColumn]).trim();
    } else {
      for (const [k, v] of Object.entries(row)) {
        const norm = k.toLowerCase().replace(/[\s_-]+/g, '');
        if (norm === 'name' || norm === 'fullname' || norm === 'studentname') {
          name = String(v ?? '').trim();
          break;
        }
      }
      if (!name && columns.length > 0) {
        name = String(row[columns[0]] ?? '').trim();
      }
    }

    return {
      ...row,
      id: createUniqueId('row'),
      name,
      admNo,
      photoId: photoId || admNo,
      status: 'pending',
      photoSrc: null,
    };
  });
}

/**
 * Parses an Excel or CSV file buffer into column names and StudentRecord objects
 */
export function parseExcelFile(data: ArrayBuffer | string): ParsedExcelResult {
  const preview = parseExcelPreview(data);
  if (preview.rawRows.length === 0) {
    return { columns: [], rows: [], sheetName: preview.sheetName };
  }
  const rows = buildStudentRecordsFromExcel(preview.rawRows, preview.columns, {
    nameColumn: preview.detectedNameCol,
    idColumn: preview.detectedIdCol,
  });
  return { columns: preview.columns, rows, sheetName: preview.sheetName };
}

/**
 * Exports all records of a production batch as an Excel (.xlsx) spreadsheet,
 * preserving the batch's columns alongside photo verification status.
 */
export function exportBatchToExcel(
  rows: StudentRecord[],
  columns: string[],
  batchName: string = 'Batch'
): void {
  const exportRows = rows.map((r, idx) => {
    const recordObj: Record<string, any> = {
      '#': idx + 1,
      'Name': r.name || '',
      'ADM_NO / Photo ID': r.admNo || extractPhotoIdentifier(r) || '',
    };

    for (const col of columns) {
      const norm = col.toLowerCase().replace(/[\s_-]+/g, '');
      if (norm === 'name' || norm === 'admno' || norm === 'adm' || norm === 'admissionno' || norm === 'photoid') {
        continue;
      }
      recordObj[col] = r[col] != null ? r[col] : '';
    }

    recordObj['Photo Status'] = r.status === 'valid' ? 'Matched' : r.status === 'failed' ? 'Missing Photo' : 'Pending';
    if (r.failureReason) {
      recordObj['Notes'] = r.failureReason;
    }
    return recordObj;
  });

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Batch Records');
  const filename = `${batchName.replace(/[^a-zA-Z0-9_-]/g, '_')}_Records.xlsx`;
  XLSX.writeFile(workbook, filename);
}

/**
 * FSD §4.4: Generates and downloads an Exception Report in Excel format (.xlsx)
 * Content: List of students who failed the process (missing photo or other errors),
 * containing Name, ADM_NO, and Reason.
 * Returns true if an exception report was exported, false if no failed records exist.
 */
export function exportExceptionReport(rows: StudentRecord[], batchName: string = 'Batch'): boolean {
  const failedRows = rows.filter((r) => r.status === 'failed' || (!r.photoSrc && !r.photo_path));
  if (failedRows.length === 0) {
    return false;
  }

  const reportData = failedRows.map((r, idx) => {
    const photoId = extractPhotoIdentifier(r);
    const adm = extractAdmNo(r) || photoId || r.admNo || 'N/A';
    const name = r.name || r['NAME'] || r['Name'] || `Student ${idx + 1}`;
    const reason = r.failureReason || (r.photoSrc ? 'Unknown Error' : 'Missing Photo');

    return {
      '#': idx + 1,
      'Name': name,
      'ADM_NO / Photo ID': adm,
      'Reason': reason,
      'Status': 'Failed',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(reportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Exceptions');

  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 30 },
    { wch: 18 },
    { wch: 28 },
    { wch: 12 },
  ];

  const filename = `${batchName.replace(/[^a-zA-Z0-9_-]/g, '_')}_Exception_Report.xlsx`;
  XLSX.writeFile(workbook, filename);
  return true;
}
