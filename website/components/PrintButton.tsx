"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-secondary btn-sm no-print"
    >
      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
      Print this page
    </button>
  );
}
