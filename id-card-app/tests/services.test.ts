import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';

import {
  TRAY_ANCHORS,
  DEFAULT_CALIBRATION_PROFILE,
  getCalibratedCardBounds,
  calculateCalibrationFromWizard,
  serializeCalibrationFile,
  parseCalibrationFileInput,
} from '@/services/calibrationMath';
import {
  normalizeIdentifier,
  getBaseFilename,
  extractPhotoIdentifier,
  extractAdmNo,
} from '@/services/photoMatcher';
import {
  detectDefaultColumns,
  buildStudentRecordsFromExcel,
  parseExcelFile,
  exportExceptionReport,
} from '@/services/excelService';
import {
  encodeCode128B,
  resolveBarcodeValue,
} from '@/services/barcodeService';
import {
  normalizeKey,
  findRecordValue,
  interpolateText,
} from '@/services/cardRenderer';
import {
  buildPortableWidPayload,
  serializePortableWid,
  parseWidInput,
  exportWhizBatchArchive,
  importWhizBatchArchive,
  generateSchoolVerificationHtml,
} from '@/services/packageService';
import {
  buildUniquePdfFilename,
  formatRealTimeTimestamp,
} from '@/services/printDocumentService';

test('calibrationMath: default Epson tray anchors match production margins and offsets apply accurately', () => {
  assert.equal(TRAY_ANCHORS.slot1BaseX, 31.0);
  assert.equal(TRAY_ANCHORS.slot1BaseY, 9.0);
  assert.equal(TRAY_ANCHORS.interCardGapMm, 9.0);
  assert.equal(TRAY_ANCHORS.slot2BaseY, 72.0);

  const defaultBounds = getCalibratedCardBounds(DEFAULT_CALIBRATION_PROFILE);
  assert.equal(defaultBounds.slot1.x, 31.0);
  assert.equal(defaultBounds.slot1.y, 9.0);
  assert.equal(Number((defaultBounds.slot2.y - (defaultBounds.slot1.y + defaultBounds.slot1.height)).toFixed(2)), 9.0);

  const profile = {
    ...DEFAULT_CALIBRATION_PROFILE,
    offsetX: 1.5,
    offsetY: -0.5,
    slot2YCorrection: 0.75,
    scaleX: 0.4,
    scaleY: -0.2,
  };

  const bounds = getCalibratedCardBounds(profile);
  assert.equal(bounds.slot1.x, TRAY_ANCHORS.slot1BaseX + 1.5);
  assert.equal(bounds.slot1.y, TRAY_ANCHORS.slot1BaseY - 0.5);
  assert.equal(bounds.slot2.x, TRAY_ANCHORS.slot2BaseX + 1.5);
  assert.equal(bounds.slot2.y, TRAY_ANCHORS.slot2BaseY - 0.5 + 0.75);
  assert.ok(bounds.slot1.width > TRAY_ANCHORS.cardWidthMm);
  assert.ok(bounds.slot1.height < TRAY_ANCHORS.cardHeightMm);
});

test('calibrationMath: calculateCalibrationFromWizard computes inverse drift corrections', () => {
  const result = calculateCalibrationFromWizard(
    {
      measuredSlot1X: TRAY_ANCHORS.slot1BaseX + 2.0,
      measuredSlot1Y: TRAY_ANCHORS.slot1BaseY - 1.0,
      measuredWidth100: 99.5,
      measuredHeight100: 100.3,
      measuredSlot2Y: TRAY_ANCHORS.slot2BaseY + 1.0 + 0.5, // expectedSlot2WithDeltaY = base + 1.0
    },
    { id: 'test-prof', name: 'Tray A', preferredPrinter: 'Epson L8050' }
  );

  assert.equal(result.id, 'test-prof');
  assert.equal(result.preferredPrinter, 'Epson L8050');
  assert.equal(result.offsetX, -2);
  assert.equal(result.offsetY, 1);
  assert.equal(result.scaleX, 0.5);
  assert.equal(result.scaleY, -0.3);
  assert.equal(result.slot2YCorrection, -0.5);
});

test('photoMatcher: normalizes identifiers and extracts path basenames across Windows/POSIX', () => {
  assert.equal(normalizeIdentifier(' "ADM-101.JPG" '), 'adm-101');
  assert.equal(normalizeIdentifier('  0045.png '), '0045');
  assert.equal(getBaseFilename('C:\\Photos\\Students\\Jane_102.webp'), 'jane_102');
  assert.equal(getBaseFilename('/mnt/photos/103.png'), '103');

  const row = { 'Student Name': 'Jane Doe', 'Photo ID': 'P-778.jpg', 'ADM_NO': 'A-12' };
  assert.equal(extractPhotoIdentifier(row), 'p-778');
  assert.equal(extractAdmNo(row), 'A-12');
});

test('excelService: detects columns, builds mapped records safely, and handles empty exception export', () => {
  const cols = ['Student Name', 'Admission Number', 'Stream'];
  const detected = detectDefaultColumns(cols);
  assert.equal(detected.detectedNameCol, 'Student Name');
  assert.equal(detected.detectedIdCol, 'Admission Number');

  const rawRows = [
    { 'Student Name': 'Alice Kamau', 'Admission Number': 202601, Stream: 'East' },
    { 'Student Name': 'Bob Ochieng', 'Admission Number': '202602', Stream: 'West' },
  ];
  const records = buildStudentRecordsFromExcel(rawRows, cols, {
    nameColumn: 'Student Name',
    idColumn: 'Admission Number',
  });

  assert.equal(records.length, 2);
  assert.equal(records[0].name, 'Alice Kamau');
  assert.equal(records[0].admNo, '202601');
  assert.equal(records[0].Stream, 'East');
  assert.equal(records[0].status, 'pending');

  // Ensure workbook round-trip via parseExcelFile works cleanly
  const ws = XLSX.utils.json_to_sheet(rawRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const parsed = parseExcelFile(buf);
  assert.equal(parsed.sheetName, 'Students');
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[1].name, 'Bob Ochieng');

  // Should return false when all records are valid with photos
  const allValid = records.map((r) => ({ ...r, status: 'valid' as const, photoSrc: 'data:image/png;base64,abc' }));
  assert.equal(exportExceptionReport(allValid, 'Sample'), false);
});

test('barcodeService: encodes Code 128 Set B with Start B, Stop, and variable interpolation', () => {
  const modules = encodeCode128B('ADM-101');
  assert.ok(modules.length > 40);
  // Start B pattern 104: [2, 1, 1, 2, 1, 4] -> 2 bars, 1 space, 1 bar, 2 spaces, 1 bar, 4 spaces
  assert.deepEqual(modules.slice(0, 11), [
    true, true, false, true, false, false, true, false, false, false, false,
  ]);
  // Stop pattern 106: [2, 3, 3, 1, 1, 1, 2] (13 modules ending with 2 bars)
  assert.deepEqual(modules.slice(-13), [
    true, true, false, false, false, true, true, true, false, true, false, true, true,
  ]);

  const resolved = resolveBarcodeValue('ID:{{ADM_NO}}', { id: '1', admNo: 'WP-900' });
  assert.equal(resolved.displayValue, 'ID:WP-900');
  assert.equal(resolved.hasUnmatched, false);
});

test('cardRenderer: normalizes keys and interpolates dynamic template tokens', () => {
  assert.equal(normalizeKey('Full Name'), 'fullname');
  assert.equal(normalizeKey('adm_no'), 'admno');

  const record = { id: 'r1', name: 'Grace Wanjiru', 'Admission No': 'ADM-42', Class: 'Form 4B' };
  assert.deepEqual(findRecordValue(record, 'NAME'), { found: true, value: 'Grace Wanjiru' });
  assert.deepEqual(findRecordValue(record, 'ADM_NO'), { found: true, value: 'ADM-42' });

  const ok = interpolateText('{{NAME}} - {{CLASS}}', record);
  assert.equal(ok.interpolated, 'Grace Wanjiru - Form 4B');
  assert.equal(ok.hasUnmatched, false);

  const missing = interpolateText('{{NAME}} ({{HOUSE}})', record);
  assert.equal(missing.interpolated, 'Grace Wanjiru ({{HOUSE}})');
  assert.equal(missing.hasUnmatched, true);

  // School card aliases (D.O.B, STUD NAME, STUDENT ADM NO, ASSMENT NO)
  const schoolRecord = {
    id: 's1',
    'STUD NAME': 'NATALIA WANJIRU',
    'STUDENT ADM NO': '7656',
    'ASSMENT NO': 'A000593594',
    'D.O.B': '08/11/2011',
  };
  assert.equal(interpolateText('{{NAME}} | {{ADM_NO}} | {{ASSESSMENT_NO}} | {{DOB}}', schoolRecord).interpolated, 'NATALIA WANJIRU | 7656 | A000593594 | 08/11/2011');
  const pbDetected = detectDefaultColumns(['PARENT NAME', 'STUDENT ADM NO', 'ASSMENT NO', 'STUD NAME', 'PARENT CONTACT']);
  assert.equal(pbDetected.detectedNameCol, 'STUD NAME');
  assert.equal(pbDetected.detectedIdCol, 'STUDENT ADM NO');
});

test('packageService: deduplicates assets in .wid, compresses large payloads, and round-trips .whizbatch', async () => {
  const dummyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const repeatedPayload = await buildPortableWidPayload({
    templateName: 'Test School',
    cardWidth: 86,
    cardHeight: 54,
    frontBackground: { type: 'solid', color: '#ffffff' },
    backBackground: { type: 'solid', color: '#ffffff' },
    nodes: [
      { id: 'img1', type: 'image', x: 0, y: 0, width: 20, height: 20, rotation: 0, fit: 'contain', src: dummyPng },
      { id: 'img2', type: 'image', x: 30, y: 0, width: 40, height: 40, rotation: 0, fit: 'contain', src: dummyPng },
    ],
    backNodes: [],
  });

  // Same image stored once in _assets
  assert.equal(Object.keys(repeatedPayload._assets || {}).length, 1);
  assert.equal((repeatedPayload.nodes[0] as any).src, '__asset__:asset_1');
  assert.equal((repeatedPayload.nodes[1] as any).src, '__asset__:asset_1');

  const gz = serializePortableWid(repeatedPayload, true);
  assert.equal(gz.bytes[0], 0x1f);
  assert.equal(gz.bytes[1], 0x8b);
  const parsedGz = parseWidInput(gz.bytes);
  assert.ok(parsedGz);
  assert.equal((parsedGz.nodes[0] as any).src, dummyPng);
  assert.equal((parsedGz.nodes[1] as any).src, dummyPng);

  // Batch packaging + round-trip unpack
  const batch = {
    id: 'b_test',
    name: 'Test Class',
    createdAt: '2026-11-29T00:00:00.000Z',
    photoDirectory: null,
    columns: ['Name', 'ADM NO'],
    rows: [
      { id: 'r1', name: 'Jane Doe', admNo: '101', status: 'valid' as const, photoSrc: dummyPng, printCount: 2 },
      { id: 'r2', name: 'John Doe', admNo: '102', status: 'failed' as const, photoSrc: null },
    ],
  };

  const packed = await exportWhizBatchArchive(batch, {
    id: 't1',
    name: 'Test School',
    cardWidth: 86,
    cardHeight: 54,
    updatedAt: '2026-11-29T00:00:00.000Z',
    frontBackground: { type: 'solid', color: '#ffffff' },
    backBackground: { type: 'solid', color: '#ffffff' },
    nodes: repeatedPayload.nodes,
    backNodes: [],
  });
  assert.equal(packed.filename, 'Test_Class.whizbatch');
  assert.equal(packed.photoCount, 1);

  const unpacked = importWhizBatchArchive(packed.bytes);
  assert.equal(unpacked.batchName, 'Test Class');
  assert.equal(unpacked.rows.length, 2);
  assert.equal(unpacked.rows[0].printCount, 2);
  assert.ok(unpacked.rows[0].photoSrc?.startsWith('data:image/'));
  assert.equal(unpacked.rows[1].photoSrc, null);
  assert.equal(unpacked.template?.templateName, 'Test School');

  const html = generateSchoolVerificationHtml(batch);
  assert.ok(html.includes('Jane Doe'));
  assert.ok(html.includes('MISSING PHOTO'));

  // .whizcal calibration binary round-trip
  const calProf = {
    ...DEFAULT_CALIBRATION_PROFILE,
    id: 'epson_shop',
    name: 'Epson L8050 Main',
    offsetX: -1.4,
    offsetY: 0.8,
    slot2YCorrection: 0.3,
    scaleX: 0.2,
    scaleY: -0.1,
    preferredPrinter: 'EPSON L8050 Series',
  };
  const calBytes = serializeCalibrationFile(calProf);
  assert.equal(calBytes[0], 0x1f);
  assert.equal(calBytes[1], 0x8b);
  const parsedCal = parseCalibrationFileInput(calBytes);
  assert.deepEqual(parsedCal, calProf);
});

test('printDocumentService & branding: unique PDF filenames, real-time timestamps, and single tenant footer', () => {
  const fixedDate = new Date('2026-11-30T14:05:09');
  const ts = formatRealTimeTimestamp(fixedDate);
  assert.ok(ts.includes('14:05:09'));
  assert.ok(ts.includes('2026'));

  const name1 = buildUniquePdfFilename('Form 4 East', 'A4_Proof_Sheet', fixedDate);
  const name2 = buildUniquePdfFilename('Form 4 East', 'A4_Proof_Sheet', fixedDate);
  assert.ok(name1.startsWith('Form_4_East_A4_Proof_Sheet_20261130_140509_'));
  assert.ok(name1.endsWith('.pdf'));
  assert.notEqual(name1, name2);

  const html = generateSchoolVerificationHtml(
    {
      id: 'b_brand',
      name: 'Brand Test',
      createdAt: '2026-11-30T00:00:00.000Z',
      photoDirectory: null,
      columns: ['Name'],
      rows: [{ id: '1', name: 'Alice', admNo: '001', status: 'valid', photoSrc: null }],
    },
    { businessName: 'Apex Print Ltd', taglineOrContact: '+254 700 111 222' }
  );
  assert.ok(html.includes('Apex Print Ltd'));
  assert.ok(html.includes('+254 700 111 222'));
  assert.ok(!html.includes('WhizPoint ID — Verification Sheet'));
});
