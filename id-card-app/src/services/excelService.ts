import * as XLSX from 'xlsx';
import type { StudentRecord } from './cardRenderer';
import { extractAdmNo, extractPhotoIdentifier } from './photoMatcher';

export interface ParsedExcelResult {
  columns: string[];
  rows: StudentRecord[];
  sheetName: string;
}

/**
 * Parses an Excel or CSV file buffer into column names and StudentRecord objects
 */
export function parseExcelFile(data: ArrayBuffer | string): ParsedExcelResult {
  const workbook = XLSX.read(data, { type: typeof data === 'string' ? 'binary' : 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rawJson: any[] = XLSX.utils.sheet_to_json(worksheet);

  if (!rawJson || rawJson.length === 0) {
    return { columns: [], rows: [], sheetName: firstSheetName };
  }

  const columns = Object.keys(rawJson[0]);
  const rows: StudentRecord[] = rawJson.map((row, idx) => {
    const photoId = extractPhotoIdentifier(row);
    const admNo = extractAdmNo(row) || photoId;
    // Find name column
    let name = '';
    for (const [k, v] of Object.entries(row)) {
      const norm = k.toLowerCase().replace(/[\s_-]+/g, '');
      if (norm === 'name' || norm === 'fullname' || norm === 'studentname') {
        name = String(v);
        break;
      }
    }
    if (!name && columns.length > 0) {
      name = String(row[columns[0]] || '');
    }

    return {
      id: `row_${Date.now()}_${idx}`,
      name,
      admNo,
      photoId: photoId || admNo,
      status: 'pending',
      photoSrc: null,
      ...row,
    };
  });

  return { columns, rows, sheetName: firstSheetName };
}

/**
 * FSD §4.4: Generates and downloads an Exception Report in Excel format (.xlsx)
 * Content: List of students who failed the process (missing photo or other errors),
 * containing Name, ADM_NO, and Reason.
 */
export function exportExceptionReport(rows: StudentRecord[], batchName: string = 'Batch'): void {
  const failedRows = rows.filter((r) => r.status === 'failed' || (!r.photoSrc && !r.photo_path));

  const reportData = (failedRows.length > 0 ? failedRows : rows).map((r, idx) => {
    const photoId = extractPhotoIdentifier(r);
    const adm = extractAdmNo(r) || photoId || r.admNo || 'N/A';
    const name = r.name || r['NAME'] || r['Name'] || `Student ${idx + 1}`;
    const reason = r.failureReason || (r.photoSrc ? 'Valid' : 'Missing Photo');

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

  // Format header row style width
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 30 },
    { wch: 18 },
    { wch: 28 },
    { wch: 12 },
  ];

  const filename = `${batchName.replace(/[^a-zA-Z0-9_-]/g, '_')}_Exception_Report.xlsx`;
  XLSX.writeFile(workbook, filename);
}
