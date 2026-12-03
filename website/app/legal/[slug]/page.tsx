import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalLayout } from "@/components/LegalLayout";
import { LEGAL_DOCS, getLegalDoc } from "@/lib/legal";

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ slug: doc.slug }));
}

export function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Metadata {
  const doc = getLegalDoc(params.slug);
  if (!doc) return { title: "Document not found" };
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: `/legal/${doc.slug}` },
  };
}

export default function LegalDocPage({ params }: { params: { slug: string } }) {
  const doc = getLegalDoc(params.slug);
  if (!doc) notFound();
  return <LegalLayout doc={doc} />;
}
