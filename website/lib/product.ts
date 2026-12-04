export const PRODUCT = {
  name: "WhizPoint ID",
  suite: "WhizPoint ID Production Suite",
  edition: "Desktop Edition",
  version: "1.4.7",
  releaseLine: "v1.4.x",
  os: "Windows 10 / 11 (64-bit x64)",
  executable: "WhizPointID.exe",
  installer: "WhizPoint-ID-Setup-1.4.7.exe",
  installerSizeBytes: 104_459_777,
  installerSizeLabel: "99.62 MB",
  installerSha256:
    "F8F15D0DCD47807AB234E7F4E0DA1F882A4C1D554FC3F799C0D0150EBA0F5076",
  releaseDate: "3 December 2026",
  releaseDateIso: "2026-12-03",
  dpi: 600,
  card: {
    standard: "CR80 / ISO/IEC 7810 ID-1",
    widthMm: 85.6,
    heightMm: 53.98,
    productionWidthMm: 86,
    productionHeightMm: 54,
    pixelWidth: 2031,
    pixelHeight: 1276,
  },
  vaultPath: "C:\\ProgramData\\whizid",
  vaultFallback: "%LOCALAPPDATA%\\whizid",
  supportEmail: "id@whizpoint.app",
  supportPhoneDisplay: "+254 740 841 168",
  supportPhoneTel: "+254740841168",
  supportWhatsApp: "https://wa.me/254740841168",
  ticketPortal: "https://www.whizpoint.app/contacts",
  website: "https://id.whizpoint.app",
  company: "WhizPoint Solutions",
  location: "Nairobi, Kenya",
  effectiveDate: "1 December 2026",
} as const;

export interface PlanSeed {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_kes: number;
  max_seats: number;
  features: string[];
  sort_order: number;
}

export const DEFAULT_PLANS: PlanSeed[] = [
  {
    id: "plan_single",
    slug: "single-workstation",
    name: "Single Workstation",
    description:
      "One production PC, one operator, the complete v1.4.x desktop suite.",
    price_kes: 12_500,
    max_seats: 1,
    features: [
      "1 PC activation / seat",
      "600 DPI front & back canvas designer",
      "Excel, CSV & portrait batch engine",
      "Epson L805 / L8050 / L1800 tray calibration",
      "Watermarked proof PDFs with tenant footer",
      "Lifetime v1.4.x updates",
      "Offline C:\\ProgramData\\whizid vault",
      "Email & ticket support",
    ],
    sort_order: 10,
  },
  {
    id: "plan_studio",
    slug: "studio-bureau-pack",
    name: "Studio / Bureau Pack",
    description:
      "For busy print bureaus and cyber cafÃ©s running multiple intake desks.",
    price_kes: 28_000,
    max_seats: 3,
    features: [
      "Up to 3 workstation activations",
      "Everything in Single Workstation",
      "Shared .whizcal tray profiles",
      "Shared .whizbatch production archives",
      "Priority WhatsApp & ticket support",
      "Portable .whizbackup vault migration",
      "Lifetime v1.4.x updates for all seats",
    ],
    sort_order: 20,
  },
  {
    id: "plan_institution",
    slug: "institutional-site",
    name: "Institutional Site License",
    description:
      "Campus-wide deployment for schools, colleges, corporates and security offices.",
    price_kes: 65_000,
    max_seats: 999,
    features: [
      "Unlimited campus / site seats",
      "Everything in Studio / Bureau Pack",
      "Onboarding & operator walkthrough",
      "Branded first-run provisioning assistance",
      "Priority escalation channel",
      "Lifetime v1.4.x updates for the site",
    ],
    sort_order: 30,
  },
];

export interface ReleaseSeed {
  id: string;
  version: string;
  filename: string;
  download_source_url: string;
  sha256_checksum: string;
  file_size_bytes: number;
  file_size_label: string;
  release_notes: string;
  is_active: number;
  is_latest: number;
  max_downloads_default: number;
  token_ttl_hours: number;
  created_at: string;
}

export const DEFAULT_RELEASE: ReleaseSeed = {
  id: "rel_147",
  version: PRODUCT.version,
  filename: PRODUCT.installer,
  download_source_url:
    process.env.WHIZPOINT_ID_DOWNLOAD_SOURCE_URL ||
    "https://r2.whizpoint.app/private/whizpoint-id/WhizPoint-ID-Setup-1.4.7.exe",
  sha256_checksum: PRODUCT.installerSha256,
  file_size_bytes: PRODUCT.installerSizeBytes,
  file_size_label: PRODUCT.installerSizeLabel,
  release_notes: [
    "## WhizPoint ID 1.4.7",
    "",
    "- License activation: enter the `WID-…` key from your receipt to bind this PC to a seat.",
    "- Signed 7-day offline lease: the suite keeps working without internet and revalidates when online.",
    "- Seat management: release a retired PC from the account portal or Settings → License & Activation.",
    "- Revoked or suspended licenses and system-clock rollbacks lock the workspace.",
    "- Hardened activation: the license is sealed to this PC in an authenticated binary store (OS keystore or machine-bound AES-256-GCM), never plain JSON.",
    "- The license key and linked account are masked in the app; the full key never leaves the main process.",
    "- Production binaries ship with Electron fuses disabled for Node-shell reuse, NODE_OPTIONS injection and app-directory swapping.",
    "- Redesigned download unlock: confirm the purchasing account with a password on a modern, rate-limited screen.",
    "- Modern confirmation dialogs for deactivation, factory reset and destructive batch actions.",
    "- Native 600 DPI CR80 front/back canvas with millimetre rulers.",
    "- Excel, CSV and roster import with `{{Token}}` interpolation.",
    "- SmartCrop portrait matching with manual crop review.",
    "- Epson L805 / L8050 / L1800 A4 PVC tray calibration, including independent Slot 2 drift.",
    "- Client proof PDFs with watermarks, collision-proof filenames and a single tenant-branded footer.",
    "- Persistent `C:\\ProgramData\\whizid` vault with 45-second crash recovery snapshots.",
    "- Silent `Ctrl+S` overwrite for open `.wid` templates and full `.whizbackup` export/restore.",
  ].join("\n"),
  is_active: 1,
  is_latest: 1,
  max_downloads_default: 5,
  token_ttl_hours: 72,
  created_at: "2026-12-03T09:00:00.000Z",
};

export const VAULT_DIRECTORIES = [
  {
    name: "config/",
    detail:
      "Application preferences, tenant identity, printer defaults, and selected tray profile.",
  },
  {
    name: "branding/",
    detail:
      "Uploaded bureau/school logo and footer contact fields used in proof PDFs.",
  },
  {
    name: "database/",
    detail:
      "Local roster index, template metadata, and production audit records.",
  },
  {
    name: "photos/",
    detail:
      "Portrait source files keyed by admission/staff number, plus SmartCrop derivatives.",
  },
  {
    name: "recovery/",
    detail:
      "Automatic 45-second crash-recovery snapshots and pre-upgrade vault checkpoints.",
  },
  {
    name: "logs/",
    detail:
      "Print spool audit, calibration events, exceptions, and installer diagnostics.",
  },
  {
    name: "exports/",
    detail:
      "Generated proof PDFs, missing-photo exception sheets, and batch exports.",
  },
] as const;

export const FILE_FORMATS = [
  [".wid", "WhizPoint ID Template", "Editable front/back card document, silent save target"],
  [".whizbatch", "Compressed batch archive", "Deduplicated portraits and roster assets"],
  [".whizcal", "Epson tray calibration", "Slot 1/2 offsets, scale compensation, WP-CAL share code"],
  [".whizbackup", "Portable vault archive", "Full vault ZIP export for migration or recovery"],
  [".xlsx / .xls", "Excel roster", "Name, ID, class, house and photo-key columns"],
  [".csv", "Delimited roster", "Same column contract as Excel; UTF-8 recommended"],
  [".pdf", "Proof sheet", "Watermarked client proof with single tenant footer"],
  [".html", "Print spool document", "Intermediate A4 proof/spool render"],
  [".png / .jpg / .webp", "Portraits & logos", "Deduplicated inside the vault"],
  [".svg", "Vector symbols", "Custom symbol library imports"],
] as const;
