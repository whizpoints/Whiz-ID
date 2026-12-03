export type DocBlock =
  | { type: "p"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "steps"; items: Array<{ title: string; text: string }> }
  | { type: "code"; label?: string; code: string }
  | {
      type: "note";
      tone?: "info" | "warn" | "ok";
      title: string;
      text: string;
    }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "shortcuts"; items: Array<{ keys: string; action: string }> };

export interface DocSection {
  id: string;
  title: string;
  blocks: DocBlock[];
}

export interface DocPage {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  readingTime: string;
  updated: string;
  sections: DocSection[];
}

export const DOCS: DocPage[] = [
  {
    slug: "getting-started",
    title: "Getting started & interface tour",
    shortTitle: "Getting started",
    description:
      "Install context, the five working regions of the desktop interface, and the shortest safe path from a blank template to a printed CR80 card.",
    readingTime: "8 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "before-you-begin",
        title: "Before you begin",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID is a Windows desktop application. Card design, roster processing, proof generation and PVC printing all run locally. No internet connection is required after installation, and no learner photograph or roster leaves the PC.",
          },
          {
            type: "p",
            text: "You need Windows 10 or Windows 11 on a 64-bit x64 machine, at least 4 GB of RAM (8 GB recommended), 350 MB for the application, and additional space in the vault for portraits and generated files. A 1280 Ã— 720 display is the minimum; 1920 Ã— 1080 is recommended for the full ribbon and properties panel.",
          },
          {
            type: "note",
            tone: "info",
            title: "Licensing and downloads",
            text: "The installer is downloaded through a unique link bound to your verified WhizPoint account. Keep the installer filename and SHA-256 checksum together; both are published on the Specifications page.",
          },
          {
            type: "shortcuts",
            items: [
              { keys: "Ctrl+O", action: "Open a .wid template or recent document" },
              { keys: "Ctrl+S", action: "Silently overwrite the open .wid" },
              { keys: "Ctrl+Shift+S", action: "Save As with a new path or filename" },
              { keys: "Ctrl+N", action: "Create a new front/back document" },
              { keys: "Ctrl+Z / Ctrl+Y", action: "Undo / redo the last canvas change" },
            ],
          },
        ],
      },
      {
        id: "interface-tour",
        title: "The five working regions",
        blocks: [
          {
            type: "p",
            text: "The interface follows the discipline of a production design tool rather than a web form. Every region has one job, and the card canvas stays at the centre.",
          },
          {
            type: "table",
            headers: ["Region", "What it controls", "Typical use"],
            rows: [
              [
                "Ribbon",
                "Document commands, batch import, proof generation, print and calibration",
                "Start a batch, save, export or send a job to the printer",
              ],
              [
                "Left toolbox",
                "Text, shape, line, image, barcode, QR and symbol tools",
                "Add a layer to the selected card page",
              ],
              [
                "Centre canvas",
                "600 DPI front/back CR80 artboard with millimetre rulers and snapping",
                "Position layers with print-safe precision",
              ],
              [
                "Right properties",
                "Position, size, rotation, font, colour, token binding, layer order",
                "Fine-tune the selected layer numerically",
              ],
              [
                "Bottom palette",
                "Recent colours, symbols, page tabs and zoom controls",
                "Reuse tenant colours and switch between front and back",
              ],
            ],
          },
          {
            type: "p",
            text: "The titlebar shows the current filename and a dirty flag (`*`) when there are unsaved changes. That flag is not cosmetic: it drives the close guard that prevents an accidental loss of work.",
          },
        ],
      },
      {
        id: "first-run",
        title: "First-run provisioning",
        blocks: [
          {
            type: "p",
            text: "On first launch, the setup wizard takes roughly 46.5 seconds. It collects the bureau or school identity that appears in proof PDFs, creates the persistent vault, and records your default printer and tray profile.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Confirm the vault location",
                text: "The installer targets C:\\ProgramData\\whizid and applies NTFS Modify permissions to local Users. If a system policy blocks ProgramData, WhizPoint ID falls back to %LOCALAPPDATA%\\whizid.",
              },
              {
                title: "Enter the tenant identity",
                text: "Business or school name, optional tagline, phone, email and website. These fields feed the single compact footer on proof PDFs.",
              },
              {
                title: "Upload the tenant logo",
                text: "Use a transparent PNG or SVG with adequate resolution. The logo is stored in the vault branding folder and is never sent to WhizPoint servers.",
              },
              {
                title: "Select the printer and tray",
                text: "Choose the Epson model and A4 PVC tray profile, or keep a generic A4 proof printer. Calibration can be refined later without changing the design.",
              },
              {
                title: "Finish and create a test card",
                text: "The wizard can open a starter template. Print one proof on plain paper before committing PVC stock.",
              },
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "Do not skip the tenant footer",
            text: "The footer is intentionally limited to one compact block. If the name, phone or logo is wrong, regenerate the proof PDF rather than editing the PDF by hand.",
          },
        ],
      },
      {
        id: "first-card",
        title: "From template to first proof",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Open a starter template",
                text: "Use the bundled Kijabe Girls High School Student ID or Precious Blood Riruta Visiting Card template, or start a blank CR80 document.",
              },
              {
                title: "Inspect the safe area",
                text: "Keep critical text inside the print-safe margin. The 86 Ã— 54 mm production artboard includes the bleed handling used by the tray workflow.",
              },
              {
                title: "Connect a roster",
                text: "Import an .xlsx, .xls or .csv file. The importer auto-detects Name and ID columns and exposes them as `{{Tokens}}`.",
              },
              {
                title: "Match portraits",
                text: "Point the batch engine at the portrait folder. Filenames must match the roster ID column. Review SmartCrop suggestions before production.",
              },
              {
                title: "Generate a proof PDF",
                text: "Enable the client watermark if required. Verify the timestamp, unique filename and tenant footer before sending to PVC.",
              },
            ],
          },
          {
            type: "note",
            tone: "ok",
            title: "A proof is cheaper than a spoiled tray",
            text: "Print the A4 proof on plain paper and hold it against the PVC tray alignment target. Only then run the calibrated slot print.",
          },
        ],
      },
      {
        id: "where-files-live",
        title: "Where your files live",
        blocks: [
          {
            type: "p",
            text: "Templates you explicitly save live wherever you choose on disk. The application vault stores working state, branding, portraits, recovery snapshots and logs under C:\\ProgramData\\whizid.",
          },
          {
            type: "code",
            label: "Vault layout",
            code: `C:\\ProgramData\\whizid\\
  config\\      printer defaults, tenant identity, tray profile
  branding\\    logo and footer contact fields
  database\\    local roster index and template metadata
  photos\\      source portraits and SmartCrop derivatives
  recovery\\    45-second crash-recovery snapshots
  logs\\        print audit, calibration and installer diagnostics
  exports\\     proof PDFs, exception sheets and batch exports`,
          },
          {
            type: "p",
            text: "Clearing a browser cache or Windows user temp files does not touch this vault. A full `.whizbackup` export is still recommended before moving to a new PC.",
          },
        ],
      },
    ],
  },
  {
    slug: "document-workflow",
    title: "Document workflow: open, save, recover",
    shortTitle: "Document workflow",
    description:
      "The exact save, recent-file, batch-archive and recovery behaviour of WhizPoint ID documents.",
    readingTime: "7 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "document-types",
        title: "Document types",
        blocks: [
          {
            type: "table",
            headers: ["Extension", "Purpose", "What it contains"],
            rows: [
              [
                ".wid",
                "Editable template",
                "Front/back pages, layers, token bindings, print settings",
              ],
              [
                ".whizbatch",
                "Production batch archive",
                "Roster rows, deduplicated portraits and batch-specific overrides",
              ],
              [
                ".whizcal",
                "Epson tray calibration",
                "Slot 1/2 offsets, scale compensation and printer profile",
              ],
              [
                ".whizbackup",
                "Portable vault archive",
                "ZIP export of config, branding, database, photos and recovery",
              ],
            ],
          },
          {
            type: "p",
            text: "A `.wid` is the design. A `.whizbatch` is a production run. Keeping those concerns separate prevents a roster from a finished job leaking into next term's template.",
          },
        ],
      },
      {
        id: "open-recent",
        title: "Open and Recent Files",
        blocks: [
          {
            type: "p",
            text: "`Ctrl+O` opens the file chooser and the Recent Files list. Each recent entry shows the exact PC path, the last-opened timestamp, and a missing-file indicator if the source moved or was deleted.",
          },
          {
            type: "list",
            items: [
              "Double-click a recent entry to open it.",
              "Use Show in Folder to reveal the file in Windows Explorer.",
              "A missing entry stays in the list until removed, so a moved job can be found rather than silently lost.",
              "`.whizbatch` and `.whizcal` files open into their respective workspaces, not the template canvas.",
            ],
          },
          {
            type: "note",
            tone: "info",
            title: "Paths are real PC paths",
            text: "Recent Files intentionally shows local filesystem paths. This is a desktop production tool, not a browser app with opaque storage.",
          },
        ],
      },
      {
        id: "save",
        title: "Silent save vs Save As",
        blocks: [
          {
            type: "p",
            text: "When a `.wid` already has a path, `Ctrl+S` overwrites it directly and silently. There is no browser download prompt and no duplicate file in a Downloads folder.",
          },
          {
            type: "table",
            headers: ["Action", "Shortcut", "Behaviour"],
            rows: [
              [
                "Save",
                "Ctrl+S",
                "Writes to the existing path. If the document is untitled, it falls back to Save As.",
              ],
              [
                "Save As",
                "Ctrl+Shift+S",
                "Choose a new folder or filename. The new path becomes the active document.",
              ],
              [
                "Close with unsaved changes",
                "Alt+F4 / window close",
                "Close Guard blocks the close and offers Save, Discard or Cancel.",
              ],
            ],
          },
          {
            type: "p",
            text: "The titlebar reflects the dirty flag. A leading `*` means the canvas differs from the last write. Saving clears it.",
          },
        ],
      },
      {
        id: "batch-archive",
        title: "Working with .whizbatch",
        blocks: [
          {
            type: "p",
            text: "A batch archive is compressed and deduplicates repeated portraits and assets. It is the correct hand-off between an intake desk and a print operator: the operator receives one file, not a folder of loose images.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Import the roster",
                text: "Parse .xlsx, .xls or .csv and confirm the detected Name and ID columns.",
              },
              {
                title: "Attach the portrait folder",
                text: "Match filenames to the ID column, review SmartCrop and resolve exceptions.",
              },
              {
                title: "Save the batch",
                text: "Use Save Batch to write a .whizbatch archive. The template remains a separate .wid file.",
              },
              {
                title: "Hand off or reopen",
                text: "Open the .whizbatch on the production PC. The archive restores the roster and deduplicated portrait set.",
              },
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "Do not email raw portrait folders",
            text: "Use the compressed batch archive so portraits are carried once, not duplicated across folders. Apply your organization's data-handling policy to the archive itself.",
          },
        ],
      },
      {
        id: "crash-recovery",
        title: "Crash recovery snapshots",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID writes a recovery snapshot every 45 seconds while a document is dirty. Snapshots live in the vault recovery folder and are independent of browser cache or Windows temp cleanup.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Relaunch after an unexpected close",
                text: "The recovery prompt lists snapshots with timestamps and the source document path.",
              },
              {
                title: "Compare before restoring",
                text: "Restore to a new copy if you are unsure which snapshot is newer. The original file is not overwritten until you explicitly save.",
              },
              {
                title: "Save under a new name",
                text: "After recovery, use Ctrl+Shift+S and confirm the file before continuing production.",
              },
            ],
          },
          {
            type: "p",
            text: "If the application is closed normally with no dirty state, no new snapshot is required. Old snapshots are pruned by the application's retention policy.",
          },
        ],
      },
      {
        id: "backup",
        title: "When to export a full backup",
        blocks: [
          {
            type: "list",
            items: [
              "Before a Windows feature update or a move to a new PC.",
              "Before clearing or relocating the vault path in Settings.",
              "After a bulk branding or calibration change that would be expensive to recreate.",
              "At the end of a term or production season, before archived rosters are removed.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "card-design",
    title: "Designing front and back cards",
    shortTitle: "Card design",
    description:
      "CR80 geometry at 600 DPI, token-bound text, barcodes, QR layers, logos and print-safe composition.",
    readingTime: "9 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "geometry",
        title: "Canvas geometry",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID produces CR80 cards to the ISO/IEC 7810 ID-1 standard. The production artboard uses 86 Ã— 54 mm so that tray alignment and bleed handling remain predictable.",
          },
          {
            type: "table",
            headers: ["Property", "Value"],
            rows: [
              ["Standard", "CR80 / ISO/IEC 7810 ID-1"],
              ["Nominal card", "85.60 Ã— 53.98 mm"],
              ["Production artboard", "86 Ã— 54 mm"],
              ["Raster density", "600 DPI"],
              ["Pixel canvas", "2031 Ã— 1276 px"],
              ["Pages", "Front and back, edited independently"],
            ],
          },
          {
            type: "p",
            text: "Keep critical text away from the physical card edge. Portrait bleed is useful for backgrounds; names, ID numbers and barcodes should stay inside the safe area.",
          },
        ],
      },
      {
        id: "layers",
        title: "Layers, text and properties",
        blocks: [
          {
            type: "p",
            text: "Every object is a layer. The right properties panel is the source of truth for numeric position and size. Use the canvas for composition, then use the panel for precision.",
          },
          {
            type: "list",
            items: [
              "Text: static labels, token-bound fields, font size, weight, tracking and alignment.",
              "Shapes: rectangles, rounded rectangles, lines and dividers with fill and stroke.",
              "Images: logos, portraits, backgrounds and seal artwork.",
              "Barcodes: Code 128 Set B bound to an ID or admission field.",
              "QR codes: bound to a URL, ID string or structured token payload.",
              "Symbols: reusable vector marks from the built-in library or SVG import.",
            ],
          },
          {
            type: "note",
            tone: "info",
            title: "Use the panel for millimetres",
            text: "A one-pixel nudge at 600 DPI is visually tiny but measurable. When a layer must align to a die line or tray edge, type the millimetre value instead of dragging.",
          },
        ],
      },
      {
        id: "tokens",
        title: "Token interpolation",
        blocks: [
          {
            type: "p",
            text: "Roster columns become `{{Token}}` placeholders. A text layer containing `{{Full Name}}` renders the value for the current batch row. Unknown tokens remain visible in the editor so mistakes are caught before production.",
          },
          {
            type: "code",
            label: "Examples",
            code: `{{Full Name}}
{{Admission Number}}
{{Class}}
{{House}}
{{Valid Until}}
{{Photo ID}}`,
          },
          {
            type: "p",
            text: "Token names are matched to imported headers. Rename a column in the source spreadsheet if the auto-detected token is ambiguous. Keep header names stable across term imports.",
          },
        ],
      },
      {
        id: "barcodes",
        title: "Barcodes and QR codes",
        blocks: [
          {
            type: "p",
            text: "Code 128 Set B is the supported linear barcode symbology. Bind it to an ID field, set the module width and quiet zone, then verify the rendered barcode with a hardware scanner at the intended print size.",
          },
          {
            type: "list",
            items: [
              "Do not place a barcode over a fold, laminate edge or portrait.",
              "Keep the quiet zone clear on both sides.",
              "Test the final PVC print, not only the on-screen preview.",
              "QR layers can carry a plain ID or a verification URL. Decide which one your institution can support.",
            ],
          },
        ],
      },
      {
        id: "front-back",
        title: "Front and back pages",
        blocks: [
          {
            type: "p",
            text: "Front and back are independent pages in the same `.wid`. Shared layers can be duplicated, but the back page often needs different safe margins because the tray feed direction changes.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Design the front",
                text: "Photograph, name, ID number and the primary institutional mark.",
              },
              {
                title: "Duplicate the frame",
                text: "Reuse the background and footer geometry, then remove fields that do not belong on the back.",
              },
              {
                title: "Add operational content",
                text: "Terms, emergency contact, barcode, QR verification or a signature strip.",
              },
              {
                title: "Proof both pages",
                text: "Generate the proof PDF with both pages. Check that the back is not mirrored in the tray workflow.",
              },
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "Duplex alignment is a hardware property",
            text: "The design tool can compensate for measured drift, but it cannot guarantee a third-party tray's mechanical repeatability. Calibrate each printer and tray combination.",
          },
        ],
      },
      {
        id: "assets",
        title: "Logos, fonts and assets",
        blocks: [
          {
            type: "p",
            text: "Use PNG, JPEG, WebP or SVG assets with enough resolution for 600 DPI output. A logo that looks sharp on a 96 DPI screen can still be soft at print size. Prefer vector SVG or a high-resolution transparent PNG.",
          },
          {
            type: "list",
            items: [
              "Keep the tenant logo in the vault branding folder.",
              "Avoid fonts that are not installed on the production PC; if a font is missing, the renderer falls back.",
              "Use the built-in symbol library for common institutional marks.",
              "Deduplicated assets keep `.whizbatch` archives compact.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "batch-import",
    title: "Excel import & Smart Photo Matching",
    shortTitle: "Batch import",
    description:
      "Roster formatting rules, automatic column detection, portrait filename matching, SmartCrop review and exception exports.",
    readingTime: "10 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "roster",
        title: "Roster requirements",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID parses .xlsx, .xls and .csv directly. The first row must contain headers. One row represents one card. Avoid merged cells, totals rows and blank separator rows inside the data range.",
          },
          {
            type: "table",
            headers: ["Column", "Required", "Example", "Notes"],
            rows: [
              ["Full Name", "Yes", "Amina Wanjiku", "Primary display name"],
              ["Admission Number / Staff ID", "Yes", "KGS/0421/26", "Used for photo matching"],
              ["Class / Department", "Recommended", "Form 2 West", "Token only"],
              ["House / Unit", "Optional", "Kilimanjaro", "Token only"],
              ["Valid Until", "Optional", "31 Dec 2026", "Keep the source format consistent"],
              ["Photo ID", "Optional", "KGS-0421", "Overrides the match key if supplied"],
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "One row, one card",
            text: "Do not place two learners in one row or use a merged name cell. The importer will treat the row as a single record and the proof will expose the mistake.",
          },
        ],
      },
      {
        id: "import",
        title: "Import and column detection",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Choose the roster file",
                text: "Open Data Manager and select the .xlsx, .xls or .csv file.",
              },
              {
                title: "Confirm detected columns",
                text: "The importer proposes Name and ID columns. Override the mapping if the headers are unusual.",
              },
              {
                title: "Review the parse summary",
                text: "Check row count, empty rows, duplicate IDs and malformed values before continuing.",
              },
              {
                title: "Attach portraits",
                text: "Select the folder containing the portrait files. Matching runs against the ID column.",
              },
            ],
          },
          {
            type: "p",
            text: "The importer does not silently invent missing values. Blank cells remain blank and surface in the exception report so an operator can decide.",
          },
        ],
      },
      {
        id: "photo-matching",
        title: "Portrait filename matching",
        blocks: [
          {
            type: "p",
            text: "Portrait files are matched to the roster ID. Normalize punctuation consistently; the matcher is tolerant of common separators but does not guess between two plausible people.",
          },
          {
            type: "code",
            label: "Accepted filename patterns",
            code: `KGS-0421.jpg
KGS_0421.png
KGS 0421.webp
0421.jpg          <- only if the roster ID is exactly 0421`,
          },
          {
            type: "list",
            items: [
              "Use one portrait per learner, named after the ID.",
              "Avoid camera filenames such as IMG_4821.jpg unless the roster uses that exact value.",
              "Supported formats: PNG, JPEG and WebP.",
              "Duplicate IDs in the roster produce ambiguous matches and must be resolved in the spreadsheet.",
            ],
          },
        ],
      },
      {
        id: "smartcrop",
        title: "SmartCrop and manual review",
        blocks: [
          {
            type: "p",
            text: "SmartCrop detects a face and proposes a card-aspect crop. It is a productivity aid, not an authority. The crop review modal is where the operator accepts or corrects the framing.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Run SmartCrop",
                text: "The batch engine proposes crops for all matched portraits.",
              },
              {
                title: "Review flagged images",
                text: "Images with multiple faces, low resolution or unusual aspect ratios are flagged first.",
              },
              {
                title: "Adjust the frame",
                text: "Nudge or manually crop. Keep the head and shoulders inside the card's portrait window.",
              },
              {
                title: "Apply to the batch",
                text: "Accepted crops are stored as derivatives; source portraits remain untouched in the vault.",
              },
            ],
          },
          {
            type: "note",
            tone: "info",
            title: "Consent and data handling",
            text: "Portrait processing is local. The operator remains responsible for consent, retention and access control under the institution's policy and applicable law.",
          },
        ],
      },
      {
        id: "exceptions",
        title: "Missing-photo exceptions",
        blocks: [
          {
            type: "p",
            text: "The exception export lists rows without a matched portrait, rows with duplicate IDs and any file that could not be decoded. Export it as .xlsx or .csv, resolve the gaps, then re-run matching.",
          },
          {
            type: "table",
            headers: ["Exception", "Cause", "Resolution"],
            rows: [
              [
                "No portrait matched",
                "Filename does not contain the roster ID",
                "Rename the file or correct the ID column",
              ],
              [
                "Duplicate ID",
                "Two roster rows share a key",
                "Assign a unique admission/staff number",
              ],
              [
                "Unreadable image",
                "Corrupt or unsupported file",
                "Re-export as PNG or JPEG",
              ],
              [
                "Face not detected",
                "Low resolution or unusual pose",
                "Crop manually or request a new portrait",
              ],
            ],
          },
        ],
      },
      {
        id: "batch-archive",
        title: "Save and hand off the batch",
        blocks: [
          {
            type: "p",
            text: "Save the production run as a `.whizbatch` archive. It is compressed and deduplicates portraits, so the receiving PC does not need the original folder structure.",
          },
          {
            type: "note",
            tone: "ok",
            title: "Verify before printing",
            text: "Open the batch archive on the production machine, confirm the row count and review the proof PDF. Do not print PVC directly from an unreviewed import.",
          },
        ],
      },
    ],
  },
  {
    slug: "epson-calibration",
    title: "Epson PVC tray calibration",
    shortTitle: "Tray calibration",
    description:
      "Measure and correct X/Y offsets, scale compensation and independent Slot 2 drift for Epson L805, L8050 and L1800 A4 PVC trays.",
    readingTime: "11 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "supported",
        title: "Supported hardware",
        blocks: [
          {
            type: "table",
            headers: ["Printer", "Tray", "Notes"],
            rows: [
              [
                "Epson L805",
                "A4 dual-slot PVC ID tray",
                "Common bureau workhorse; calibrate each physical tray",
              ],
              [
                "Epson L8050",
                "A4 dual-slot PVC ID tray",
                "Verify the tray model against the printer's feed path",
              ],
              [
                "Epson L1800",
                "A4 dual-slot PVC ID tray",
                "A3-class chassis with an A4 PVC tray accessory",
              ],
              [
                "Generic Windows printer",
                "A4 paper",
                "Proof only; not a direct PVC tray profile",
              ],
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "Trays are mechanical, not digital",
            text: "Two trays of the same model can differ. Calibrate the exact tray and printer pair that will run the job, and re-check after moving the printer.",
          },
        ],
      },
      {
        id: "prepare",
        title: "Prepare the calibration",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Load the PVC tray correctly",
                text: "Follow the tray manufacturer's orientation. Do not force a warped or wet card.",
              },
              {
                title: "Select the printer and tray",
                text: "In Print Spooler, choose the Epson model and the A4 PVC tray profile.",
              },
              {
                title: "Open the calibration target",
                text: "Print the supplied target sheet on plain A4 first. Confirm the printer is not applying fit-to-page scaling.",
              },
              {
                title: "Disable driver scaling",
                text: "Set the Epson driver to Actual Size / 100%. Any driver-side scaling invalidates the mm measurements.",
              },
            ],
          },
          {
            type: "p",
            text: "Calibration values are stored per profile in the vault and can be exported as a `.whizcal` file for other PCs running the same hardware.",
          },
        ],
      },
      {
        id: "offsets",
        title: "Measuring X/Y offsets",
        blocks: [
          {
            type: "p",
            text: "Print the target, then measure the physical displacement between the expected origin and the actual printed origin in millimetres. Enter the correction at 0.1 mm precision.",
          },
          {
            type: "table",
            headers: ["Control", "Positive value moves", "Typical cause"],
            rows: [
              ["X offset", "Artwork right", "Tray sits left of the driver origin"],
              ["Y offset", "Artwork down", "Tray feed starts late"],
              ["X scale", "Artwork wider per 100 mm", "Driver or mechanical stretch"],
              ["Y scale", "Artwork taller per 100 mm", "Feed roller variance"],
            ],
          },
          {
            type: "p",
            text: "Change one axis at a time. Print a new target after each adjustment; stacking corrections from two different prints produces confusing results.",
          },
        ],
      },
      {
        id: "scale",
        title: "X/Y scale compensation",
        blocks: [
          {
            type: "p",
            text: "Scale compensation is expressed in millimetres per 100 mm. If a 100 mm test line prints at 99.4 mm, the artwork is short by 0.6 mm per 100 mm. Apply the correction in the corresponding axis.",
          },
          {
            type: "code",
            label: "Example measurement",
            code: `Measured 100.0 mm target  ->  printed 99.4 mm
Shortfall                  ->  0.6 mm per 100 mm
X scale correction         ->  +0.6 mm / 100 mm`,
          },
          {
            type: "note",
            tone: "info",
            title: "Scale before fine offset",
            text: "Correct gross scale first, then re-measure the offset. A scale error changes the apparent offset across the card.",
          },
        ],
      },
      {
        id: "slot-two",
        title: "Independent Slot 2 drift",
        blocks: [
          {
            type: "p",
            text: "Dual-slot trays often feed Slot 1 and Slot 2 differently. WhizPoint ID stores a separate Slot 2 vertical drift correction so a single profile can serve both positions without compromising either.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Calibrate Slot 1 first",
                text: "Get the primary slot accurate before touching Slot 2.",
              },
              {
                title: "Print the Slot 2 target",
                text: "Use the same profile and target sheet in the second slot.",
              },
              {
                title: "Measure only the vertical difference",
                text: "Apply the Slot 2 drift value. Do not duplicate the Slot 1 offset unless the tray genuinely requires it.",
              },
              {
                title: "Print a paired test",
                text: "Run one card in each slot and compare the physical edges, not just the printed artwork.",
              },
            ],
          },
        ],
      },
      {
        id: "calibration-files",
        title: "Exporting and sharing .whizcal",
        blocks: [
          {
            type: "p",
            text: "A `.whizcal` file carries the printer model, tray profile, offsets and scale values. Use it to standardize a bureau's production PCs. A `WP-CAL:` share code can transfer the same values where a file transfer is inconvenient.",
          },
          {
            type: "list",
            items: [
              "Name profiles by printer + tray + slot condition, e.g. `L805-A4-PVC-Bay2`.",
              "Keep a known-good profile before experimenting.",
              "Re-import the profile after a driver update.",
              "Do not share a calibration file across different tray hardware and assume it is valid.",
            ],
          },
        ],
      },
      {
        id: "test",
        title: "Final PVC test",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Print one card",
                text: "Use a blank or reject PVC card for the first run.",
              },
              {
                title: "Check all four edges",
                text: "Confirm the artwork does not clip and the card clears the printer path.",
              },
              {
                title: "Check the back page",
                text: "Feed orientation may differ. Verify the back is not mirrored or offset.",
              },
              {
                title: "Record the result",
                text: "Note the profile name, slot, date and any remaining drift in the print audit log.",
              },
            ],
          },
          {
            type: "note",
            tone: "ok",
            title: "Clean output",
            text: "WhizPoint ID does not print unwanted watermarks or footers on physical PVC cards. Watermarks and tenant footers belong to the client proof PDF.",
          },
        ],
      },
    ],
  },
  {
    slug: "proof-pdfs",
    title: "Client proof PDFs, watermarks & tenant footer",
    shortTitle: "Proof PDFs",
    description:
      "Generate review-ready proof sheets with real timestamps, optional diagonal watermarks, unique filenames and one branded footer.",
    readingTime: "8 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "generate",
        title: "Generate a proof",
        blocks: [
          {
            type: "p",
            text: "A proof PDF is the review artifact between data matching and physical PVC printing. It is generated locally and can be saved anywhere on disk.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Select the batch",
                text: "Choose the roster rows to proof. A small representative sample is usually enough for client review.",
              },
              {
                title: "Choose the proof layout",
                text: "Front/back pairing, A4 sheet layout and card scale are controlled by the proof template.",
              },
              {
                title: "Enable the watermark if required",
                text: "Use a custom text such as SPECIMEN or CLIENT PROOF and set the opacity.",
              },
              {
                title: "Generate and review",
                text: "Open the resulting PDF, check names, IDs, portraits, dates and the tenant footer.",
              },
            ],
          },
        ],
      },
      {
        id: "watermark",
        title: "Watermark policy",
        blocks: [
          {
            type: "p",
            text: "The watermark is a diagonal translucent text layer applied to the proof PDF, not to the card artwork sent to the PVC printer. That separation prevents a proof marking from contaminating production output.",
          },
          {
            type: "list",
            items: [
              "Use a short phrase that fits the diagonal without repeating.",
              "Adjust opacity so the card remains readable.",
              "Use a different watermark for internal QC and client approval if needed.",
              "Never rely on a watermark as a security control; it is a review aid.",
            ],
          },
          {
            type: "note",
            tone: "info",
            title: "Clean PVC output",
            text: "The physical PVC card is printed from the card artwork, not the proof sheet. No app footer or proof watermark is added to the PVC render.",
          },
        ],
      },
      {
        id: "timestamp",
        title: "Timestamp and filename contract",
        blocks: [
          {
            type: "p",
            text: "Every proof carries a real generation timestamp in `DD MMM YYYY, HH:MM:SS` format. The filename is collision-proof so two operators generating the same batch in the same second do not overwrite each other.",
          },
          {
            type: "code",
            label: "Filename pattern",
            code: `<Batch>_<Type>_YYYYMMDD_HHMMSS_RAND.pdf

Example:
Kijabe_Form2_Proof_20261201_142233_A7F3.pdf`,
          },
          {
            type: "p",
            text: "The random suffix is not decoration. It prevents silent overwrites when a proof is regenerated after a correction.",
          },
        ],
      },
      {
        id: "tenant-footer",
        title: "Tenant branding footer",
        blocks: [
          {
            type: "p",
            text: "The proof PDF carries one compact footer with the uploaded bureau logo, business name and contact details. It is configured during first-run provisioning or later in Settings.",
          },
          {
            type: "list",
            items: [
              "Keep the footer to one block; the tool does not repeat it on every card.",
              "Use a transparent PNG or SVG logo with adequate resolution.",
              "Verify the phone, email and website before publishing a client proof.",
              "The branding is stored locally in the vault branding folder.",
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "Branding changes do not rewrite old proofs",
            text: "Existing PDFs keep the branding that was present when they were generated. Regenerate the proof after changing the tenant identity.",
          },
        ],
      },
      {
        id: "review",
        title: "Proof review checklist",
        blocks: [
          {
            type: "table",
            headers: ["Check", "Why it matters"],
            rows: [
              ["Name and ID match the roster", "Prevents a card being issued to the wrong person"],
              ["Portrait is the right learner", "The most visible and most damaging error"],
              ["Front/back pages are paired", "Prevents mismatched card sets"],
              ["Valid-until date is correct", "Affects access control"],
              ["Watermark is present if required", "Client approval evidence"],
              ["Tenant footer is current", "Client-facing credibility"],
              ["Filename includes batch and timestamp", "Traceability"],
            ],
          },
          {
            type: "note",
            tone: "ok",
            title: "Approve in writing",
            text: "For bureau work, keep the client's approval against the exact proof filename. Regenerate rather than edit a PDF after approval.",
          },
        ],
      },
    ],
  },
  {
    slug: "backup-restore",
    title: "Vault backup, restore & disaster recovery",
    shortTitle: "Backup & restore",
    description:
      "How to export a portable .whizbackup, move to a new PC, relocate the vault and recover from a failed drive.",
    readingTime: "7 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "what-is-backed-up",
        title: "What the vault contains",
        blocks: [
          {
            type: "p",
            text: "The vault is the application's persistent working environment. It is deliberately separate from browser storage and from the Windows user temp directory.",
          },
          {
            type: "code",
            label: "Vault tree",
            code: `C:\\ProgramData\\whizid\\
  config\\      tenant identity, preferences, printer defaults
  branding\\    logo and footer contact fields
  database\\    local roster index and template metadata
  photos\\      source portraits and SmartCrop derivatives
  recovery\\    crash-recovery snapshots
  logs\\        print audit and calibration logs
  exports\\     generated proof PDFs and exception sheets`,
          },
          {
            type: "p",
            text: "The installer applies `icacls` Modify permissions to local Users (`*S-1-5-32-545`) so the desktop app can write to the vault without running as administrator. On managed machines, a policy may block ProgramData; the app falls back to `%LOCALAPPDATA%\\whizid`.",
          },
        ],
      },
      {
        id: "export",
        title: "Export a .whizbackup",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Open Settings",
                text: "Choose Vault â†’ Export Backup.",
              },
              {
                title: "Choose a destination outside the vault",
                text: "Use an external drive or a controlled network share. Exporting inside the vault does not protect against drive failure.",
              },
              {
                title: "Set a passphrase if prompted",
                text: "Store the passphrase separately from the archive. WhizPoint cannot recover a lost passphrase.",
              },
              {
                title: "Verify the archive",
                text: "Confirm the file size and open it on a test machine if the backup is critical.",
              },
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "Backups contain personal data",
            text: "A .whizbackup can include portraits and rosters. Encrypt the destination, restrict access and apply your retention policy. Do not upload it to a public file-sharing link.",
          },
        ],
      },
      {
        id: "restore",
        title: "Restore to a new PC",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Install the same or newer v1.4.x build",
                text: "Launch once so the application creates its default vault, then close it.",
              },
              {
                title: "Open Settings â†’ Vault â†’ Restore Backup",
                text: "Select the .whizbackup archive and confirm the destination.",
              },
              {
                title: "Review the restore summary",
                text: "Check the number of templates, portraits and calibration profiles before overwriting anything.",
              },
              {
                title: "Re-select the printer",
                text: "Printer names can differ on a new Windows installation. Re-bind the Epson printer and re-verify the tray profile.",
              },
              {
                title: "Print a test card",
                text: "Run one proof and one PVC test before resuming production.",
              },
            ],
          },
          {
            type: "p",
            text: "The installer preserves vault data during upgrades and uninstalls (`deleteAppDataOnUninstall: false`). A restore is for a new machine, a corrupted vault or a deliberate rollback.",
          },
        ],
      },
      {
        id: "relocate",
        title: "Relocating the vault",
        blocks: [
          {
            type: "p",
            text: "If the default ProgramData path is unsuitable, change the vault location in Settings. The application copies the existing vault, validates the new path and then switches the active location.",
          },
          {
            type: "list",
            items: [
              "Choose a local NTFS volume with sufficient free space.",
              "Avoid removable drives for the live vault; use them for backups.",
              "Do not move the vault while a document or batch is open.",
              "Re-check permissions after the move, especially on managed Windows machines.",
            ],
          },
        ],
      },
      {
        id: "recovery",
        title: "Crash recovery and rollback",
        blocks: [
          {
            type: "p",
            text: "Recovery snapshots are written every 45 seconds while a document is dirty. They live in the recovery folder and survive a crash, a forced restart or a power loss.",
          },
          {
            type: "table",
            headers: ["Scenario", "Recovery path"],
            rows: [
              [
                "Application closes unexpectedly",
                "Relaunch â†’ restore the newest snapshot",
              ],
              [
                "Template saved in a bad state",
                "Open Recent Files â†’ use the previous vault snapshot",
              ],
              [
                "Hardware failure",
                "Install on a new PC â†’ restore the latest .whizbackup",
              ],
              [
                "Accidental vault deletion",
                "Restore from an external .whizbackup; snapshots live inside the vault",
              ],
            ],
          },
          {
            type: "note",
            tone: "info",
            title: "Snapshots are not off-device backups",
            text: "A snapshot in the same vault cannot survive a dead drive. Keep periodic .whizbackup exports on separate media.",
          },
        ],
      },
    ],
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting & print audit logs",
    shortTitle: "Troubleshooting",
    description:
      "Installer and SmartScreen guidance, vault permissions, photo matching failures, calibration drift and support diagnostics.",
    readingTime: "9 min",
    updated: "1 December 2026",
    sections: [
      {
        id: "installer",
        title: "Installer and SmartScreen",
        blocks: [
          {
            type: "p",
            text: "Newly published installers may trigger Windows Defender SmartScreen until reputation accumulates. Verify the SHA-256 checksum first, then use More info â†’ Run anyway if the hash matches.",
          },
          {
            type: "code",
            label: "Verify the installer",
            code: `Get-FileHash .\\WhizPoint-ID-Setup-1.4.7.exe -Algorithm SHA256`,
          },
          {
            type: "p",
            text: "The published checksum for v1.4.7 is available on the Specifications page. If the hash differs, stop and contact support with the downloaded filename and hash.",
          },
        ],
      },
      {
        id: "vault-permissions",
        title: "Vault permission errors",
        blocks: [
          {
            type: "p",
            text: "The installer grants NTFS Modify permission to local Users on `C:\\ProgramData\\whizid`. If a managed device blocks ProgramData writes, the application falls back to `%LOCALAPPDATA%\\whizid`.",
          },
          {
            type: "list",
            items: [
              "Confirm the effective vault path in Settings â†’ Vault.",
              "Check that the Windows user is a member of the local Users group.",
              "Do not run the application as administrator as a permanent workaround.",
              "If a security policy blocks both paths, ask IT to allow the vault directory.",
            ],
          },
        ],
      },
      {
        id: "photo-failures",
        title: "Photo matching failures",
        blocks: [
          {
            type: "table",
            headers: ["Symptom", "Likely cause", "Fix"],
            rows: [
              [
                "Many unmatched rows",
                "Filename pattern does not contain the ID",
                "Rename files or add a Photo ID column",
              ],
              [
                "One row matches the wrong portrait",
                "Duplicate or partial ID",
                "Make IDs unique before import",
              ],
              [
                "Portrait loads but looks soft",
                "Source resolution too low",
                "Request a higher-resolution portrait",
              ],
              [
                "Crop is off-centre",
                "Face detection failed",
                "Use manual crop review",
              ],
            ],
          },
        ],
      },
      {
        id: "calibration-drift",
        title: "Calibration drift",
        blocks: [
          {
            type: "p",
            text: "Drift usually comes from a changed tray, a different printer, a driver update, or a card that is not seated consistently. Re-print the target and re-measure before changing values.",
          },
          {
            type: "list",
            items: [
              "Confirm the printer driver is set to Actual Size / 100%.",
              "Check that the correct .whizcal profile is active.",
              "Verify Slot 1 and Slot 2 are using the intended offsets.",
              "Print on plain paper first to isolate artwork from PVC feed issues.",
              "Record the change in the print audit log.",
            ],
          },
        ],
      },
      {
        id: "print-spooler",
        title: "Spooler and PVC feed issues",
        blocks: [
          {
            type: "table",
            headers: ["Symptom", "Check"],
            rows: [
              [
                "Job queued but nothing prints",
                "Printer online, correct Epson model, no paused queue",
              ],
              [
                "Card feeds at an angle",
                "Tray seated squarely, card not warped, feed rollers clean",
              ],
              [
                "Artwork clipped at one edge",
                "Offset/scale profile, driver scaling, card position",
              ],
              [
                "Back page mirrored",
                "Tray orientation and page order; run a single test card",
              ],
              [
                "Ink smears on PVC",
                "Media setting, drying time, PVC compatibility",
              ],
            ],
          },
        ],
      },
      {
        id: "logs",
        title: "Print audit logs",
        blocks: [
          {
            type: "p",
            text: "The vault logs folder records calibration events, spool jobs and production exceptions. These logs are local to the PC and are not uploaded automatically.",
          },
          {
            type: "list",
            items: [
              "Include the timestamp and printer/tray profile when reporting an issue.",
              "Keep logs for the period required by your institution.",
              "Redact learner names and phone numbers before sharing a log externally.",
            ],
          },
        ],
      },
      {
        id: "support",
        title: "What to include in a support ticket",
        blocks: [
          {
            type: "p",
            text: "Official tickets are handled centrally at `www.whizpoint.app/contacts`. Include the following so the first response is useful.",
          },
          {
            type: "code",
            label: "Diagnostic summary",
            code: `Account email:
Order / Checkout session ID:
App version:        1.4.7
Windows version:    Windows 10/11 x64
Vault path:         C:\\ProgramData\\whizid (or fallback)
Printer / tray:     Epson model + tray profile
Exact steps:
Expected result:
Actual result:
Screenshot / log:`,
          },
          {
            type: "note",
            tone: "warn",
            title: "Never send portraits or full rosters",
            text: "Support does not need learner personal data. Reproduce the issue with synthetic or redacted data whenever possible.",
          },
        ],
      },
    ],
  },
];

export function getDoc(slug: string): DocPage | undefined {
  return DOCS.find((doc) => doc.slug === slug);
}

export const DOC_NAV = DOCS.map((doc) => ({
  slug: doc.slug,
  title: doc.shortTitle,
  description: doc.description,
}));
