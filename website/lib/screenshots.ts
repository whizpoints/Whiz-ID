export interface ScreenshotSpec {
  key: string;
  title: string;
  shortTitle: string;
  filename: string;
  resolution: string;
  step: string;
  caption: string;
  instructions: string;
  bullets: string[];
}

export const SCREENSHOTS: ScreenshotSpec[] = [
  {
    key: "first-run-setup",
    title: "First-Run Setup & Tenant Branding",
    shortTitle: "First-run setup",
    filename: "01-first-run-setup.png",
    resolution: "1440 × 900 PNG",
    step: "Provisioning",
    caption:
      "The ~46.5-second first-run wizard captures the bureau or school identity that appears in the single proof-PDF footer.",
    instructions:
      "Launch a clean install, complete the six provisioning screens, and stop on the branding review step with a real logo, business name and support line filled in.",
    bullets: [
      "Show the business name, tagline and contact fields.",
      "Keep one uploaded logo visible in the preview.",
      "Do not show customer data or a real phone number that should not be published.",
    ],
  },
  {
    key: "template-studio",
    title: "Template Studio — Front & Back CR80 Canvas",
    shortTitle: "Template studio",
    filename: "02-template-studio-front-back.png",
    resolution: "1440 × 900 PNG",
    step: "01 · Design",
    caption:
      "A 600 DPI, 86 × 54 mm CR80 canvas with millimetre rulers, page tabs and the properties inspector. Example template: Kijabe Girls High School Student ID.",
    instructions:
      "Open the Kijabe Girls High School Student ID template, select a text layer on the front page, and keep the back-page tab visible. Do not obscure the ruler or the right properties panel.",
    bullets: [
      "Front and back page tabs must both be readable.",
      "Show a selected layer with its X/Y, font and colour properties.",
      "Use the real bundled template, not a mocked card.",
    ],
  },
  {
    key: "data-manager",
    title: "Excel Import & Batch Photo Auto-Match",
    shortTitle: "Data & photo match",
    filename: "03-data-manager-excel-match.png",
    resolution: "1440 × 900 PNG",
    step: "02 · Data",
    caption:
      "Direct .xlsx, .xls and .csv parsing with automatic Name/ID detection, {{Token}} interpolation and portrait folder matching.",
    instructions:
      "Import a de-identified roster of at least 12 rows, let matching finish, and capture the table with matched, unmatched and missing-photo states visible.",
    bullets: [
      "Replace real learner names with neutral identifiers before capture.",
      "Show at least one matched portrait and one unmatched row.",
      "Keep the column-mapping summary visible.",
    ],
  },
  {
    key: "crop-review",
    title: "SmartCrop Review & Portrait Framing",
    shortTitle: "Crop review",
    filename: "04-smartcrop-review.png",
    resolution: "1440 × 900 PNG",
    step: "02 · Data",
    caption:
      "SmartCrop proposes a face-safe frame; the operator can accept, nudge or manually crop before batch production.",
    instructions:
      "Open the crop review modal on a portrait with visible headroom. Capture the crop handles, source thumbnail and the accept/apply controls.",
    bullets: [
      "Use a consented stock or synthetic portrait.",
      "Show the crop boundary clearly against the card aspect ratio.",
      "Include the batch position indicator (e.g. 4 of 12).",
    ],
  },
  {
    key: "proof-pdf",
    title: "Proof Sheet PDF, Watermark & Tenant Footer",
    shortTitle: "Proof PDF",
    filename: "05-proof-sheet-watermark.png",
    resolution: "1440 × 900 PNG",
    step: "03 · Proof",
    caption:
      "A watermarked A4 proof sheet with generation timestamp, collision-proof filename and one compact tenant-branded footer.",
    instructions:
      "Generate a proof for a small batch, enable the diagonal watermark, and capture the PDF preview or exported PDF at fit-to-page zoom.",
    bullets: [
      "Show the timestamp format DD MMM YYYY, HH:MM:SS.",
      "Show exactly one footer with the uploaded bureau logo.",
      "Confirm no unwanted app watermark is printed on the PVC artwork.",
    ],
  },
  {
    key: "calibration",
    title: "Epson PVC Tray Calibration Wizard",
    shortTitle: "Tray calibration",
    filename: "06-epson-tray-calibration.png",
    resolution: "1440 × 900 PNG",
    step: "04 · Print",
    caption:
      "Independent Slot 1 and Slot 2 X/Y offsets, scale compensation and the visual calibration target for Epson L805, L8050 and L1800 A4 PVC trays.",
    instructions:
      "Open the calibration wizard with the Epson L805 profile selected and both slot offsets populated. Capture the target preview and the 0.1 mm controls.",
    bullets: [
      "Show the printer model and selected A4 PVC tray.",
      "Show Slot 2 vertical drift correction separately from Slot 1.",
      "Include the export .whizcal / WP-CAL share-code action.",
    ],
  },
  {
    key: "document-workflow",
    title: "Recent Files, Silent Save & Crash Recovery",
    shortTitle: "Document workflow",
    filename: "07-recent-files-silent-save.png",
    resolution: "1440 × 900 PNG",
    step: "Workflow",
    caption:
      "Recent Files lists the exact PC path, last-opened timestamp and missing-file state. Ctrl+S overwrites an open .wid silently; the titlebar shows a dirty flag.",
    instructions:
      "Open the Recent Files panel with two real local template paths and one deliberately missing filename. Keep the titlebar visible.",
    bullets: [
      "Blur or replace Windows usernames in file paths if needed.",
      "Show the missing-file indicator and 'Show in Folder' action.",
      "Show the unsaved (*) titlebar state in a second capture if possible.",
    ],
  },
  {
    key: "batch-export",
    title: "Batch Export & Missing-Photo Exceptions",
    shortTitle: "Batch export",
    filename: "08-batch-export-missing-photos.png",
    resolution: "1440 × 900 PNG",
    step: "02 · Data",
    caption:
      "The exception sheet identifies unmatched learners and missing portrait filenames so the bureau can resolve them before printing.",
    instructions:
      "Run a batch with at least two missing portraits and export the exception sheet. Capture the completion summary and the export path.",
    bullets: [
      "Use de-identified roster data.",
      "Show the missing-photo count and the exported .csv/.xlsx filename.",
      "Keep the production batch name visible.",
    ],
  },
];

export const HERO_SCREENSHOT_KEYS = [
  "template-studio",
  "data-manager",
  "proof-pdf",
  "calibration",
];

export function getScreenshot(key: string): ScreenshotSpec {
  return SCREENSHOTS.find((shot) => shot.key === key) || SCREENSHOTS[0];
}
