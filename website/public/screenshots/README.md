# Production screenshot drop-in directory

The website intentionally renders a technical capture frame when a PNG has not
been supplied. It never fabricates an interface mockup.

Drop authentic captures from the shipping Windows build into this directory
using the exact filenames below. The site picks them up immediately; no code
change is required.

| File | View | Target |
| --- | --- | --- |
| `01-first-run-setup.png` | First-run setup & tenant branding | 1440 × 900 |
| `02-template-studio-front-back.png` | Template Studio, front/back CR80 | 1440 × 900 |
| `03-data-manager-excel-match.png` | Excel import & photo auto-match | 1440 × 900 |
| `04-smartcrop-review.png` | SmartCrop portrait review | 1440 × 900 |
| `05-proof-sheet-watermark.png` | Watermarked proof PDF | 1440 × 900 |
| `06-epson-tray-calibration.png` | Epson PVC tray calibration | 1440 × 900 |
| `07-recent-files-silent-save.png` | Recent files, silent save, recovery | 1440 × 900 |
| `08-batch-export-missing-photos.png` | Batch export & missing photos | 1440 × 900 |

## Capture rules

- Capture the real Electron application at 1440 × 900 (or a 2× retina capture
  downscaled to 1440 × 900).
- Use de-identified roster data. Replace learner names and phone numbers.
- The bundled templates `Kijabe Girls High School Student ID` and
  `Precious Blood Riruta Visiting Card` may be shown as factual examples.
- Avoid Windows notifications, browser tabs, debug consoles and personal file
  paths.
- Keep the interface chrome, rulers and panels intact. Do not crop into cards.
- PNG only, sRGB, no more than 3 MB per file. Compression is fine.

The manifest and capture instructions live in `lib/screenshots.ts`. Update the
copy there if a filename or workflow changes.
