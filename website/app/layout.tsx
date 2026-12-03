import type { Metadata } from "next";
import { SiteChrome } from "@/components/SiteChrome";
import "./globals.css";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL || "https://id.whizpoint.app";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "WhizPoint ID â€” Desktop ID Card Production Suite",
    template: "%s Â· WhizPoint ID",
  },
  description:
    "WhizPoint ID v1.4.7 is an offline Windows desktop suite for 600 DPI CR80 card design, Excel roster import, portrait matching, watermarked proof PDFs and calibrated Epson PVC tray printing.",
  keywords: [
    "ID card software",
    "school ID card maker",
    "Epson PVC tray printing",
    "CR80 card design",
    "Excel ID card batch",
    "WhizPoint ID",
  ],
  applicationName: "WhizPoint ID",
  authors: [{ name: "WhizPoint Solutions" }],
  creator: "WhizPoint Solutions",
  publisher: "WhizPoint Solutions",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_KE",
    url: appUrl,
    siteName: "WhizPoint ID",
    title: "WhizPoint ID â€” Desktop ID Card Production Suite",
    description:
      "600 DPI CR80 design, Excel & photo batch matching, watermarked proof PDFs and calibrated Epson PVC tray printing. Offline Windows desktop software.",
  },
  twitter: {
    card: "summary",
    title: "WhizPoint ID â€” Desktop ID Card Production Suite",
    description:
      "Offline Windows ID card production at 600 DPI with calibrated Epson PVC tray printing.",
  },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-white antialiased">
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
