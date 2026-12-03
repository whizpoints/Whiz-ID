import type { DocBlock } from "./docs";

export type LegalBlock = DocBlock;

export interface LegalSection {
  id: string;
  title: string;
  blocks: LegalBlock[];
}

export interface LegalDoc {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  effectiveDate: string;
  version: string;
  summary: string[];
  sections: LegalSection[];
}

const COMMON_CONTACT: LegalBlock = {
  type: "p",
  text: "WhizPoint Solutions, Nairobi, Kenya. Data protection and legal contact: id@whizpoint.app. Support tickets: www.whizpoint.app/contacts.",
};

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: "privacy",
    title: "Privacy Policy",
    shortTitle: "Privacy Policy",
    description:
      "How WhizPoint ID separates offline desktop card production from the website account, licensing and payment data that WhizPoint actually handles.",
    effectiveDate: "1 December 2026",
    version: "1.0",
    summary: [
      "Desktop card production is offline. Rosters, portraits, templates, logos and printed cards stay in your local vault.",
      "The website handles account, licensing, download and payment-reference data only.",
      "We do not sell personal data and we do not run advertising trackers.",
    ],
    sections: [
      {
        id: "scope",
        title: "1. Scope and two distinct data environments",
        blocks: [
          {
            type: "p",
            text: "This Privacy Policy explains how WhizPoint Solutions (\"WhizPoint\", \"we\", \"us\") handles personal data in connection with WhizPoint ID. It deliberately separates two environments that are often conflated in software marketing: the offline Windows desktop application, and the website and licensing portal at id.whizpoint.app.",
          },
          {
            type: "table",
            headers: ["Environment", "Operated by", "Data at rest"],
            rows: [
              [
                "WhizPoint ID desktop application",
                "You, the customer, on your own PC",
                "Student/employee records, portraits, templates, logos and print files in your local vault",
              ],
              [
                "Website, account and licensing portal",
                "WhizPoint",
                "Account identity, licence and order records, download audit metadata, payment references",
              ],
            ],
          },
          {
            type: "p",
            text: "If you are a school, college, bureau or employer, you are the data controller for the identity records you process in the desktop application. WhizPoint is not a processor of those records because they are not transmitted to us. For website account and billing data, WhizPoint acts as the controller described below.",
          },
        ],
      },
      {
        id: "desktop-offline",
        title: "2. Desktop application: offline by design",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID performs card design, roster parsing, portrait matching, proof generation and Epson tray printing locally on the licensed Windows PC. The application does not upload student or employee records, photographs, Excel/CSV rosters, `.wid` templates, `.whizbatch` archives, company logos or generated PDFs to WhizPoint servers.",
          },
          {
            type: "p",
            text: "The persistent vault is installed at `C:\\ProgramData\\whizid` with subfolders for `config`, `branding`, `database`, `photos`, `recovery`, `logs` and `exports`. If a system policy blocks ProgramData, the application falls back to `%LOCALAPPDATA%\\whizid`. The vault is under your administrative control.",
          },
          {
            type: "list",
            items: [
              "No biometric template or facial-recognition embedding is transmitted to WhizPoint.",
              "SmartCrop processing happens on the local machine.",
              "Proof PDFs are written wherever you choose on disk.",
              "Clearing a browser cache or Windows temp files does not delete the vault.",
              "Crash-recovery snapshots remain inside your vault.",
            ],
          },
          {
            type: "note",
            tone: "ok",
            title: "What this means in practice",
            text: "WhizPoint cannot see, recover or disclose a learner's portrait or roster from the desktop application. If you lose the vault and have no .whizbackup export, WhizPoint cannot restore that data.",
          },
        ],
      },
      {
        id: "website-data",
        title: "3. Website, account and licensing data",
        blocks: [
          {
            type: "p",
            text: "When you create an account, purchase a licence or download an installer, we collect the minimum data needed to bind a licence to a verified customer and to deliver the correct installer securely.",
          },
          {
            type: "table",
            headers: ["Category", "Examples", "Purpose"],
            rows: [
              [
                "Account identity",
                "Full name, email, optional phone, business/school name",
                "Account creation, licence binding, support",
              ],
              [
                "Authentication",
                "bcrypt password hash, HTTP-only JWT session cookie",
                "Secure sign-in and session management",
              ],
              [
                "Order and licence",
                "Order ID, plan, amount in KES, licence key, status",
                "Fulfilment, receipts, entitlement checks",
              ],
              [
                "Payment reference",
                "WhizPoint Checkout session ID, M-Pesa receipt number or PayPal order ID",
                "Reconciliation and dispute resolution",
              ],
              [
                "Download audit",
                "Download token ID, IP address, user agent, timestamp, count",
                "Link integrity, abuse prevention, fair-use limits",
              ],
              [
                "Communications",
                "Verification, receipt and download emails sent from id@whizpoint.app",
                "Transactional delivery",
              ],
            ],
          },
          {
            type: "p",
            text: "We do not store full card numbers, M-Pesa PINs or PayPal credentials. Payment instrument data is handled by WhizPoint Checkout and the relevant payment network. WhizPoint receives a payment reference and status, not your card number.",
          },
        ],
      },
      {
        id: "cookies",
        title: "4. Cookies and local storage",
        blocks: [
          {
            type: "p",
            text: "The website uses a strictly necessary HTTP-only session cookie named `whizid_session` with `SameSite=Lax`. It keeps you signed in and protects account and admin routes. It is not used for advertising or cross-site profiling.",
          },
          {
            type: "p",
            text: "We do not deploy third-party advertising pixels, behavioural retargeting tags or session-replay scripts. See the Cookie Policy for the complete list.",
          },
        ],
      },
      {
        id: "legal-bases",
        title: "5. Legal bases",
        blocks: [
          {
            type: "table",
            headers: ["Processing", "Legal basis"],
            rows: [
              ["Creating an account and verifying email", "Performance of a contract / steps prior to contract"],
              ["Issuing a licence and download link", "Performance of a contract"],
              ["Payment reconciliation and fraud prevention", "Contract and legitimate interests"],
              ["Transactional email", "Contract and legal obligation"],
              ["Security logging and abuse prevention", "Legitimate interests"],
              ["Legal and tax record retention", "Legal obligation"],
            ],
          },
          {
            type: "p",
            text: "Where consent is the appropriate basis for an optional communication, it can be withdrawn at any time without affecting the lawfulness of prior processing.",
          },
        ],
      },
      {
        id: "sharing",
        title: "6. Sharing and sub-processors",
        blocks: [
          {
            type: "p",
            text: "We share only what is necessary with infrastructure providers that help us operate the website and fulfil orders. These may include a libSQL/Turso database host, Brevo for SMTP email delivery, Cloudflare for DNS/security and object storage, and WhizPoint Checkout for payment orchestration. Each provider is bound by its own contractual and security obligations.",
          },
          {
            type: "p",
            text: "We may disclose data where required by law, court order or a lawful regulatory request, or to protect the rights and safety of WhizPoint, our customers or the public. We do not sell personal data.",
          },
        ],
      },
      {
        id: "retention",
        title: "7. Retention",
        blocks: [
          {
            type: "table",
            headers: ["Record", "Retention"],
            rows: [
              ["Account profile", "Life of the account, then a reasonable deletion window"],
              ["Order, licence and payment references", "As required for tax, accounting and dispute resolution"],
              ["Email verification and reset tokens", "Until used, or expiry (24 hours / 60 minutes)"],
              ["Download tokens", "Expiry plus a short audit period"],
              ["Download logs", "Limited period for abuse and security review"],
              ["Webhook event logs", "Limited period for payment reconciliation"],
              ["Contact inquiries", "Until resolved, then a reasonable support archive period"],
            ],
          },
          {
            type: "p",
            text: "Download links are capped and time-limited. Deleting an account does not delete data inside the offline desktop vault, because WhizPoint never received it.",
          },
        ],
      },
      {
        id: "rights",
        title: "8. Your rights",
        blocks: [
          {
            type: "p",
            text: "Subject to applicable law, you may request access to your account data, correction of inaccurate data, deletion, restriction of processing, portability of data you provided, or object to processing based on legitimate interests. You may also withdraw consent where consent is the basis.",
          },
          {
            type: "list",
            items: [
              "Send requests from the account email to id@whizpoint.app.",
              "We may need to verify identity before acting.",
              "We will respond within the period required by the Kenya Data Protection Act, 2019 and, where applicable, the GDPR.",
              "You may complain to the Office of the Data Protection Commissioner (Kenya) or your local supervisory authority.",
            ],
          },
          {
            type: "p",
            text: "Deletion requests remove website account and licensing data that we are not legally required to retain. They do not touch files on your PC. Export a `.whizbackup` and apply your own deletion policy to the desktop vault.",
          },
        ],
      },
      {
        id: "security",
        title: "9. Security",
        blocks: [
          {
            type: "p",
            text: "Account passwords are hashed with bcrypt. Sessions are signed JWTs delivered in HTTP-only, SameSite=Lax cookies. Checkout webhooks are verified with HMAC-SHA256. Download links are cryptographically random, signed, capped and audited. See the Security & Data Integrity page for architecture detail.",
          },
          {
            type: "p",
            text: "No system is completely secure. Report suspected account compromise to id@whizpoint.app immediately so we can revoke sessions, reset credentials and revoke download tokens.",
          },
        ],
      },
      {
        id: "children",
        title: "10. Student and child data",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID is used by institutions to produce identity cards, including cards for minors. Those records are processed by the institution on its own systems. WhizPoint does not receive them through the desktop application.",
          },
          {
            type: "p",
            text: "The website is not directed to children and we do not knowingly create accounts for children. Institutions must ensure they have the lawful basis and consent required for producing a child's identity card.",
          },
        ],
      },
      {
        id: "international",
        title: "11. International transfers",
        blocks: [
          {
            type: "p",
            text: "Website infrastructure and email delivery may process data outside Kenya. Where required, we rely on appropriate safeguards such as standard contractual clauses and provider security commitments. Payment processing is governed by the relevant provider's terms.",
          },
        ],
      },
      {
        id: "changes-contact",
        title: "12. Changes and contact",
        blocks: [
          {
            type: "p",
            text: "We may update this policy as the product or law changes. The effective date at the top of the page will change and material updates will be communicated to account holders by email where appropriate.",
          },
          COMMON_CONTACT,
        ],
      },
    ],
  },
  {
    slug: "terms",
    title: "End-User License Agreement & Terms of Service",
    shortTitle: "Terms & EULA",
    description:
      "Licence grant, seat rules, ownership of your designs, acceptable use, hardware disclaimers and governing law.",
    effectiveDate: "1 December 2026",
    version: "1.0",
    summary: [
      "You receive a limited, non-exclusive licence to use WhizPoint ID on the number of workstations you purchased.",
      "You own your templates, logos, rosters and generated cards. WhizPoint owns the software.",
      "Do not redistribute, crack, resell installer binaries or publish unique download links.",
    ],
    sections: [
      {
        id: "acceptance",
        title: "1. Acceptance",
        blocks: [
          {
            type: "p",
            text: "These Terms govern your access to the WhizPoint ID website, customer portal and desktop software. By creating an account, purchasing a licence, downloading an installer or using the software, you agree to these Terms. If you act for an institution, you confirm that you have authority to bind it.",
          },
          {
            type: "p",
            text: "If you do not agree, do not purchase, download or use the software. Nothing in these Terms limits rights that cannot lawfully be limited under applicable consumer law.",
          },
        ],
      },
      {
        id: "licence-grant",
        title: "2. Licence grant and seat rules",
        blocks: [
          {
            type: "p",
            text: "Subject to payment and compliance, WhizPoint grants you a limited, non-exclusive, non-transferable, revocable licence to install and use WhizPoint ID for your internal identity-card production during the applicable v1.4.x term.",
          },
          {
            type: "table",
            headers: ["Plan", "Seat allowance", "Scope"],
            rows: [
              ["Single Workstation", "1 activated PC", "One production workstation"],
              ["Studio / Bureau Pack", "Up to 3 activated PCs", "One bureau or studio operation"],
              ["Institutional Site License", "Unlimited campus/site seats", "The named institution's site"],
            ],
          },
          {
            type: "list",
            items: [
              "A seat is an installed and activated Windows workstation, not a named user.",
              "You may move a seat to replacement hardware by deactivating the old installation or contacting support.",
              "You may not share one seat between concurrent workstations.",
              "Institutional licences are limited to the named institution and its controlled devices.",
            ],
          },
        ],
      },
      {
        id: "restrictions",
        title: "3. Restrictions",
        blocks: [
          {
            type: "p",
            text: "You must not, and must not permit anyone else to:",
          },
          {
            type: "list",
            items: [
              "Copy, redistribute, sublicense, rent, lease, lend or resell the installer, application binaries or licence keys.",
              "Publish a unique download URL, token or licence key on a public forum, file-sharing site or marketplace.",
              "Reverse engineer, decompile, disassemble or attempt to derive source code, except to the extent permitted by mandatory law.",
              "Bypass activation, licence checks, download caps or access controls.",
              "Remove copyright, trademark or attribution notices.",
              "Use the software to produce forged, fraudulent or unauthorized identity documents.",
              "Use the website or API to attack, scrape, overload or probe systems without authorization.",
            ],
          },
          {
            type: "note",
            tone: "warn",
            title: "Unique links are personal",
            text: "Each download link is cryptographically bound, capped and audited. Sharing it may exhaust the allowance and can lead to revocation of the link or licence.",
          },
        ],
      },
      {
        id: "ownership",
        title: "4. Intellectual property and your content",
        blocks: [
          {
            type: "p",
            text: "WhizPoint and its licensors own the software, documentation, website, trademarks and underlying technology. The licence does not transfer ownership of the software.",
          },
          {
            type: "p",
            text: "You retain 100% ownership of the content you create or supply: `.wid` templates, `.whizbatch` archives, `.whizcal` profiles, `.whizbackup` exports, uploaded logos, roster data, portraits and generated ID-card PDFs. WhizPoint does not claim a licence to your card designs or tenant branding.",
          },
          {
            type: "p",
            text: "You are responsible for ensuring you have the rights to use any logo, photograph, font, symbol or template you import. WhizPoint's bundled starter templates are provided for legitimate institutional use.",
          },
        ],
      },
      {
        id: "acceptable-use",
        title: "5. Acceptable use and anti-forgery",
        blocks: [
          {
            type: "p",
            text: "You warrant that you have lawful authority to produce identity cards for the individuals and organization named in your batches. You must comply with institutional identity policies, data protection law, child-protection requirements and any applicable anti-forgery or official-document rules.",
          },
          {
            type: "p",
            text: "You must not use WhizPoint ID to impersonate a government authority, produce official national identity documents, create deceptive credentials or facilitate fraud. You indemnify WhizPoint against claims arising from your unlawful or unauthorized production of cards.",
          },
          {
            type: "p",
            text: "WhizPoint may suspend or terminate an account, revoke licences or refuse service where we reasonably believe the software is being used for unlawful production, abuse or redistribution.",
          },
        ],
      },
      {
        id: "payment",
        title: "6. Orders, pricing and taxes",
        blocks: [
          {
            type: "p",
            text: "Prices are displayed in Kenyan Shillings (KES) and may be changed by WhizPoint. The price shown at the time of checkout is the price that applies to that order. International card and PayPal buyers may see a normalized amount at payment time through WhizPoint Checkout.",
          },
          {
            type: "p",
            text: "You are responsible for any taxes, levies or withholding obligations applicable to your purchase, except taxes that WhizPoint is legally required to collect. Payment must clear before a licence and download link are issued.",
          },
        ],
      },
      {
        id: "delivery",
        title: "7. Digital delivery and updates",
        blocks: [
          {
            type: "p",
            text: "The product is delivered digitally. After a verified payment, the portal issues a licence and a unique, capped download link. Delivery is not a physical shipment. You are responsible for a stable connection and sufficient disk space.",
          },
          {
            type: "p",
            text: "Your purchase includes lifetime updates within the v1.4.x line. Major-version upgrades may be offered separately. WhizPoint may release security or compatibility updates and may require a minimum supported version for download support.",
          },
        ],
      },
      {
        id: "hardware",
        title: "8. Hardware calibration disclaimer",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID provides software compensation for printer and tray alignment. Physical results depend on third-party hardware, tray condition, card stock, ink, driver settings, humidity and operator technique. WhizPoint does not manufacture Epson printers or PVC trays and cannot guarantee the mechanical repeatability of third-party equipment.",
          },
          {
            type: "p",
            text: "You are responsible for calibrating each printer/tray pair, printing a test card and verifying output before bulk production. Always keep a known-good `.whizcal` profile and perform a plain-paper proof first.",
          },
        ],
      },
      {
        id: "warranty",
        title: "9. Limited warranty and support",
        blocks: [
          {
            type: "p",
            text: "WhizPoint will use reasonable skill and care to provide the software and support. We do not warrant that the software will be uninterrupted, error-free or compatible with every third-party driver, printer, tray or Windows configuration.",
          },
          {
            type: "p",
            text: "Support is provided through the centralized ticket portal and official channels. Response targets are operational goals, not guaranteed service levels unless a separate written agreement says otherwise.",
          },
        ],
      },
      {
        id: "liability",
        title: "10. Limitation of liability",
        blocks: [
          {
            type: "p",
            text: "To the maximum extent permitted by law, WhizPoint is not liable for indirect, incidental, special, consequential or punitive damages, or for lost profits, lost data, spoiled card stock, printer damage or business interruption. Our aggregate liability arising from the software or these Terms will not exceed the amount you paid for the licence giving rise to the claim in the twelve months before the event.",
          },
          {
            type: "p",
            text: "Nothing in these Terms excludes liability for fraud, wilful misconduct or any liability that cannot lawfully be excluded. Because the desktop vault is under your control, you are responsible for backups.",
          },
        ],
      },
      {
        id: "termination",
        title: "11. Suspension and termination",
        blocks: [
          {
            type: "p",
            text: "We may suspend or terminate access for material breach, non-payment, redistribution, fraud, security abuse or unlawful use. On termination, your right to use the software ends. Sections that by their nature should survive, including ownership, disclaimers, liability and governing law, survive termination.",
          },
          {
            type: "p",
            text: "Termination of a website account does not delete files in your local desktop vault, and WhizPoint cannot delete them for you.",
          },
        ],
      },
      {
        id: "governing-law",
        title: "12. Governing law and disputes",
        blocks: [
          {
            type: "p",
            text: "These Terms are governed by the laws of the Republic of Kenya. The parties will first attempt to resolve a dispute in good faith through the support portal. Subject to mandatory consumer rights, the courts of Kenya have exclusive jurisdiction.",
          },
          {
            type: "p",
            text: "If any provision is held unenforceable, the remaining provisions remain in effect. Our failure to enforce a provision is not a waiver.",
          },
          COMMON_CONTACT,
        ],
      },
    ],
  },
  {
    slug: "refunds",
    title: "Billing, Digital Delivery & Refund Policy",
    shortTitle: "Refunds & billing",
    description:
      "How WhizPoint Checkout charges, how unique download links are issued, and when a refund or replacement can be requested.",
    effectiveDate: "1 December 2026",
    version: "1.0",
    summary: [
      "Licences are delivered digitally after payment clears.",
      "Duplicate or failed deductions are investigated and corrected.",
      "Once the installer download allowance has been consumed, the purchase is generally non-refundable unless there is a verified critical defect.",
    ],
    sections: [
      {
        id: "pricing",
        title: "1. Pricing and currency",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID licence prices are published in Kenyan Shillings (KES) and are confirmed at checkout from the active price in our database. We do not accept a client-submitted price. The amount displayed on the hosted WhizPoint Checkout page is the amount that will be charged.",
          },
          {
            type: "p",
            text: "International Visa, Mastercard, AMEX and PayPal buyers are supported. WhizPoint Checkout normalizes the KES amount to the settlement currency at payment time. Your bank or card issuer may apply its own foreign-exchange or cross-border fee, which is outside WhizPoint's control.",
          },
        ],
      },
      {
        id: "delivery",
        title: "2. Digital delivery",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID is a digital product. There is no physical shipment. After payment is verified, the portal creates an active licence and a unique, capped download link. The link is also sent to the verified account email.",
          },
          {
            type: "table",
            headers: ["Event", "What happens"],
            rows: [
              ["Checkout completed", "Order marked COMPLETED, licence created, link issued"],
              ["Webhook delayed", "The success page performs a server-to-server status check"],
              ["Link expired", "A fresh link can be generated from the account portal while the licence is active"],
              ["Download cap reached", "Support can review and reset a link where fair use applies"],
            ],
          },
          {
            type: "p",
            text: "You are responsible for downloading and storing the installer. Keep the SHA-256 checksum for integrity verification.",
          },
        ],
      },
      {
        id: "duplicates",
        title: "3. Failed, duplicate or incorrect deductions",
        blocks: [
          {
            type: "p",
            text: "If a mobile-money prompt times out but the deduction succeeds, or a card is charged twice for the same order, contact support with the order ID, checkout session ID and payment reference. We will reconcile against WhizPoint Checkout and the payment provider.",
          },
          {
            type: "list",
            items: [
              "Do not initiate a second payment while a first prompt is still pending.",
              "Keep the M-Pesa SMS receipt or PayPal transaction ID.",
              "We may ask for a screenshot that shows the amount, date and reference.",
              "Verified duplicate charges are refunded to the original payment method.",
            ],
          },
          {
            type: "note",
            tone: "info",
            title: "Resolution route",
            text: "Billing disputes are handled through the centralized ticket portal at www.whizpoint.app/contacts. Include your account email and order ID so the ticket is routed correctly.",
          },
        ],
      },
      {
        id: "refund-window",
        title: "4. Refund eligibility",
        blocks: [
          {
            type: "p",
            text: "Because delivery is immediate and the installer is a digital binary, a refund is generally available only where the product cannot be used for a reason attributable to WhizPoint and the issue cannot be resolved within a reasonable support period.",
          },
          {
            type: "table",
            headers: ["Situation", "Outcome"],
            rows: [
              [
                "Installer download never consumed and licence unused, within 7 days",
                "Refund may be approved after account review",
              ],
              [
                "Installer download consumed",
                "Generally non-refundable unless a verified critical defect is confirmed",
              ],
              [
                "Duplicate or failed deduction",
                "Corrected or refunded after reconciliation",
              ],
              [
                "Hardware/tray misalignment on third-party equipment",
                "Support and calibration assistance; not automatically a product defect",
              ],
              [
                "Change of mind after download and activation",
                "Generally non-refundable",
              ],
            ],
          },
          {
            type: "p",
            text: "Nothing in this policy limits mandatory consumer rights under applicable law.",
          },
        ],
      },
      {
        id: "critical-defect",
        title: "5. Verified critical defect",
        blocks: [
          {
            type: "p",
            text: "A critical defect means the application cannot launch or perform its core card-production function on a supported Windows 10/11 x64 configuration, and WhizPoint cannot provide a fix or workaround within a reasonable period. It does not include a printer driver misconfiguration, an unsupported OS, a blocked corporate policy, or a third-party tray that requires calibration.",
          },
          {
            type: "steps",
            items: [
              {
                title: "Open a ticket",
                text: "Provide the app version, Windows build, exact steps, error text and a diagnostics log.",
              },
              {
                title: "Allow remote diagnosis",
                text: "Support may request a screen share or a redacted log. Never send learner portraits or full rosters.",
              },
              {
                title: "Try the supplied fix",
                text: "A reinstall, driver correction or patched build usually resolves the issue.",
              },
              {
                title: "Refund decision",
                text: "If the defect is confirmed and unresolved, WhizPoint may refund the licence and revoke the associated download token.",
              },
            ],
          },
        ],
      },
      {
        id: "chargebacks",
        title: "6. Chargebacks and disputes",
        blocks: [
          {
            type: "p",
            text: "Please contact us before raising a chargeback. A chargeback can suspend the account and licence while the payment network investigates. We will provide order, delivery, download-audit and communication records to the payment provider.",
          },
          {
            type: "p",
            text: "Fraudulent chargebacks may result in permanent account termination. If a chargeback is resolved in your favour, we will restore or refund the amount as directed by the provider.",
          },
        ],
      },
      {
        id: "how-to-request",
        title: "7. How to request a refund",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Open the official ticket portal",
                text: "Go to www.whizpoint.app/contacts and choose Billing / Refund.",
              },
              {
                title: "Include the required references",
                text: "Account email, order ID, checkout session ID, payment method and reference number.",
              },
              {
                title: "Explain the issue",
                text: "State what you expected, what happened, and whether the installer was downloaded.",
              },
              {
                title: "Await a decision",
                text: "We aim to respond within one business day and resolve eligible refunds promptly.",
              },
            ],
          },
          {
            type: "p",
            text: "Refunds are returned to the original payment method where possible. Processing time depends on the payment provider and your bank.",
          },
        ],
      },
      {
        id: "contact",
        title: "8. Contact",
        blocks: [COMMON_CONTACT],
      },
    ],
  },
  {
    slug: "security",
    title: "Security & Data Integrity Architecture",
    shortTitle: "Security",
    description:
      "Transport security, password storage, webhook verification, signed download links, binary integrity and offline vault isolation.",
    effectiveDate: "1 December 2026",
    version: "1.0",
    summary: [
      "All website traffic is served over HTTPS/TLS.",
      "Passwords are bcrypt-hashed; sessions use signed HTTP-only cookies.",
      "Installer downloads are unique, capped, audited and checksum-verified.",
    ],
    sections: [
      {
        id: "overview",
        title: "1. Security model overview",
        blocks: [
          {
            type: "p",
            text: "WhizPoint ID separates concerns: sensitive identity production is local, while the website handles account and distribution metadata. The security model follows that boundary rather than pretending a browser application can protect a roster it should never receive.",
          },
          {
            type: "table",
            headers: ["Layer", "Control"],
            rows: [
              ["Transport", "HTTPS / TLS for website, checkout and API calls"],
              ["Passwords", "bcrypt with a per-user salt and cost factor 12"],
              ["Sessions", "Signed JWT in an HTTP-only, SameSite=Lax cookie"],
              ["Webhooks", "HMAC-SHA256 with timing-safe comparison"],
              ["Download links", "HMAC-signed random tokens, capped, expiring, audited"],
              ["Binary integrity", "Published SHA-256 checksum for each installer"],
              ["Desktop data", "Local NTFS vault, no upload of rosters or portraits"],
            ],
          },
        ],
      },
      {
        id: "transport",
        title: "2. Transport security",
        blocks: [
          {
            type: "p",
            text: "The website and API are intended to run behind HTTPS with HSTS at the edge. Authentication cookies are marked `Secure` in production. Checkout sessions are created server-to-server over TLS using a Bearer merchant key that is never exposed to the browser.",
          },
          {
            type: "p",
            text: "Security headers include `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, a restrictive referrer policy and a permissions policy that disables camera, microphone and geolocation.",
          },
        ],
      },
      {
        id: "passwords",
        title: "3. Account and password security",
        blocks: [
          {
            type: "p",
            text: "Passwords are hashed with bcryptjs using a cost factor of 12. Plaintext passwords are never logged or stored. Email verification and password-reset tokens are random 256-bit values; only a SHA-256 hash is stored, with a 24-hour or 60-minute expiry and single use.",
          },
          {
            type: "list",
            items: [
              "Verification and reset tokens are invalidated after use.",
              "Resend requests are rate-limited.",
              "Suspended accounts cannot establish a session.",
              "Admin routes require an authenticated ADMIN role, enforced server-side.",
            ],
          },
        ],
      },
      {
        id: "webhooks",
        title: "4. Checkout webhook verification",
        blocks: [
          {
            type: "p",
            text: "WhizPoint Checkout signs every completion event with HMAC-SHA256 in the `X-Whizpoint-Signature` header. The webhook handler reads the raw request body before JSON parsing, recomputes the digest with the merchant webhook secret, and compares it using a timing-safe function.",
          },
          {
            type: "code",
            label: "Verification flow",
            code: `raw = await request.text()
expected = HMAC_SHA256(raw, WHIZPOINT_WEBHOOK_SECRET)
valid = timingSafeEqual(expected, headerSignature)
if (!valid) return 401

// Idempotency
if (order.status === 'COMPLETED') return 200`,
          },
          {
            type: "p",
            text: "Fulfilment is idempotent. A repeated webhook for a completed order does not issue a second licence or reset a download cap. Amount and currency are checked against the local order before the order is marked paid.",
          },
          {
            type: "note",
            tone: "warn",
            title: "Success redirects are not proof of payment",
            text: "Query parameters on the success URL are treated as untrusted. The server checks the local order and, if still pending, calls the Checkout status endpoint server-to-server before unlocking a download.",
          },
        ],
      },
      {
        id: "downloads",
        title: "5. Unique download link security",
        blocks: [
          {
            type: "p",
            text: "The raw upstream installer URL is stored only in the database and is never returned to unauthenticated clients or embedded in public HTML. Each buyer receives a link in the form `/api/download/wdl_<nonce><signature>`.",
          },
          {
            type: "list",
            items: [
              "The token is random, HMAC-signed and stored hashed-equivalent in the database.",
              "It has a configurable maximum download count and expiry.",
              "Each successful download atomically increments the count and writes an audit log with IP and user agent.",
              "Tokens can be revoked or reset by an administrator.",
              "The download API supports HTTP Range requests for resumable transfers.",
              "An optional strict mode requires the matching authenticated session cookie.",
            ],
          },
          {
            type: "p",
            text: "Because a token can be used by a download manager, treat it like a password. Do not forward it publicly.",
          },
        ],
      },
      {
        id: "binary-integrity",
        title: "6. Installer binary integrity",
        blocks: [
          {
            type: "p",
            text: "Every release has a published SHA-256 checksum, exact byte length and filename. The installer is a self-contained NSIS package. Before running it, verify the hash on the target PC.",
          },
          {
            type: "code",
            label: "Windows PowerShell",
            code: `Get-FileHash .\\WhizPoint-ID-Setup-1.4.7.exe -Algorithm SHA256

# Expected for v1.4.7:
# D9430BC1AA4780C57A7D3237495DA7B070E87D1F4EEB57EF75DB6F481281EE87`,
          },
          {
            type: "p",
            text: "A checksum verifies that the file matches what WhizPoint published. It does not by itself prove that a file is free of malware; obtain installers only through your account portal or the official support channel.",
          },
        ],
      },
      {
        id: "vault",
        title: "7. Desktop vault isolation",
        blocks: [
          {
            type: "p",
            text: "The desktop vault lives at `C:\\ProgramData\\whizid` with NTFS `icacls` Modify permissions for local Users. The installer preserves vault data during upgrade and uninstall. If ProgramData is blocked, the app falls back to `%LOCALAPPDATA%\\whizid`.",
          },
          {
            type: "list",
            items: [
              "No roster, portrait or template is uploaded to WhizPoint by the desktop app.",
              "Crash-recovery snapshots stay inside the vault.",
              "The vault can be exported as an encrypted `.whizbackup` for off-device retention.",
              "Administrators retain responsibility for disk encryption, endpoint protection and access control.",
            ],
          },
        ],
      },
      {
        id: "incident",
        title: "8. Incident response",
        blocks: [
          {
            type: "p",
            text: "If we become aware of a security incident affecting website account data, we will investigate, contain, remediate and notify affected users and regulators where required by law. If you suspect your account or download link is compromised, contact id@whizpoint.app immediately.",
          },
          {
            type: "p",
            text: "We may revoke sessions, rotate download tokens, require a password reset or suspend affected accounts during an investigation.",
          },
        ],
      },
      {
        id: "contact",
        title: "9. Contact",
        blocks: [COMMON_CONTACT],
      },
    ],
  },
  {
    slug: "cookies",
    title: "Essential Cookie Policy",
    shortTitle: "Cookie Policy",
    description:
      "The strictly necessary cookies used by the WhizPoint ID website, what they do, and why there are no advertising trackers.",
    effectiveDate: "1 December 2026",
    version: "1.0",
    summary: [
      "The site uses one HTTP-only authentication cookie.",
      "There are no advertising, retargeting or cross-site tracking cookies.",
      "You can clear the cookie by signing out or clearing browser data.",
    ],
    sections: [
      {
        id: "what-are-cookies",
        title: "1. What cookies are",
        blocks: [
          {
            type: "p",
            text: "A cookie is a small text record a website asks your browser to store. WhizPoint ID uses the minimum cookie set required to keep you signed in and to protect account and admin routes.",
          },
        ],
      },
      {
        id: "essential",
        title: "2. Strictly necessary cookies",
        blocks: [
          {
            type: "table",
            headers: ["Name", "Purpose", "Duration", "Flags"],
            rows: [
              [
                "whizid_session",
                "Signed JWT that identifies your authenticated account and role",
                "7 days",
                "HttpOnly; SameSite=Lax; Secure in production",
              ],
            ],
          },
          {
            type: "p",
            text: "Without this cookie, the account portal, checkout creation, download-link regeneration and admin console cannot function. It is not used to build an advertising profile.",
          },
        ],
      },
      {
        id: "no-trackers",
        title: "3. No advertising or cross-site tracking",
        blocks: [
          {
            type: "list",
            items: [
              "No Google Analytics, Meta Pixel, TikTok Pixel or similar advertising tag.",
              "No session-replay or heatmap script.",
              "No third-party retargeting cookie.",
              "No fingerprinting for advertising.",
            ],
          },
          {
            type: "p",
            text: "If we introduce privacy-respecting aggregate analytics in future, this policy will be updated and, where required, consent will be requested before non-essential storage is set.",
          },
        ],
      },
      {
        id: "third-party",
        title: "4. Payment and email providers",
        blocks: [
          {
            type: "p",
            text: "When you are redirected to WhizPoint Checkout, that hosted payment interface may set its own strictly necessary cookies or local storage to maintain the payment session. Those cookies are governed by the checkout provider's policy. WhizPoint ID does not embed card forms or receive card numbers.",
          },
          {
            type: "p",
            text: "Transactional emails are sent through Brevo SMTP. Opening an email may involve provider-side delivery tracking; the website itself does not set advertising cookies for email campaigns.",
          },
        ],
      },
      {
        id: "control",
        title: "5. Managing cookies",
        blocks: [
          {
            type: "p",
            text: "You can sign out to clear the session cookie, or clear cookies in your browser settings. Blocking the session cookie will prevent you from signing in, checking out or downloading the installer through your account.",
          },
          {
            type: "p",
            text: "Because the only cookie is strictly necessary, the site does not display a consent banner for advertising cookies. If that changes, the banner and this policy will be updated together.",
          },
        ],
      },
      {
        id: "contact",
        title: "6. Contact",
        blocks: [COMMON_CONTACT],
      },
    ],
  },
];

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((doc) => doc.slug === slug);
}

export const LEGAL_NAV = LEGAL_DOCS.map((doc) => ({
  slug: doc.slug,
  title: doc.shortTitle,
}));
