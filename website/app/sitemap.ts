import type { MetadataRoute } from "next";
import { DOCS } from "@/lib/docs";
import { LEGAL_DOCS } from "@/lib/legal";

const BASE = (
  process.env.NEXT_PUBLIC_APP_URL || "https://id.whizpoint.app"
).replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-11-30T00:00:00.000Z");

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    {
      url: `${BASE}/screenshots`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE}/specs`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE}/install`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE}/docs`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE}/contact`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE}/legal`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.4,
    },
  ];

  const docs: MetadataRoute.Sitemap = DOCS.map((doc) => ({
    url: `${BASE}/docs/${doc.slug}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const legal: MetadataRoute.Sitemap = LEGAL_DOCS.map((doc) => ({
    url: `${BASE}/legal/${doc.slug}`,
    lastModified,
    changeFrequency: "yearly",
    priority: 0.3,
  }));

  return [...staticPages, ...docs, ...legal];
}
