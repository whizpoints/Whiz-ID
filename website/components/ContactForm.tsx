"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";

const CATEGORIES = [
  "Pre-Sales / License Purchase",
  "Payment & Unique Download Link",
  "Epson Printer Calibration",
  "Bug Report",
  "Other",
];

export function ContactForm() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          category: form.get("category"),
          message: form.get("message"),
          website: form.get("website"),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not send the message. Please try again.");
        return;
      }
      setSent(true);
      event.currentTarget.reset();
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="callout-ok">
        <p className="text-[13px] font-semibold text-ink">Message received</p>
        <p className="mt-1 text-[12.5px] leading-6">
          Your inquiry reached the WhizPoint ID support desk. For a tracked
          ticket, payment dispute or calibration log review, open the official
          portal. Typical first response is within one business day.
        </p>
        <a
          href="https://www.whizpoint.app/contacts"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary btn-sm mt-3"
        >
          Open official support portal
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="label">
            Full name
          </label>
          <input
            id="contact-name"
            name="name"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            className="field"
            placeholder="Jane Wanjiku"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="label">
            Email address
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className="field"
            placeholder="you@organisation.ac.ke"
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-category" className="label">
          What is this about?
        </label>
        <select
          id="contact-category"
          name="category"
          required
          className="field"
          defaultValue={CATEGORIES[0]}
        >
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="label">
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          minLength={20}
          maxLength={5000}
          rows={6}
          className="field resize-y"
          placeholder="Include your app version (v1.4.7), Windows version, printer model, order or session ID, and the exact steps that produced the issue. Do not attach real rosters or portraits."
        />
        <p className="hint">
          Minimum 20 characters. Never send learner portraits, full rosters or
          payment credentials.
        </p>
      </div>

      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {error && (
        <p className="rounded-sm border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] leading-5 text-[#b91c1c]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {loading ? "Sendingâ€¦" : "Send inquiry"}
        </button>
        <p className="text-[11.5px] leading-5 text-muted">
          Or open the official portal for a tracked ticket.
        </p>
      </div>
    </form>
  );
}
