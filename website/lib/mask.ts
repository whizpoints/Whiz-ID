/**
 * Display-only masking. These helpers are deliberately lossy: the UI never
 * needs the full email or license key to render an account prompt, so we keep
 * the identifying tail and hide the rest.
 */

export function maskEmail(email: string | null | undefined): string {
  const value = String(email || "").trim();
  const at = value.lastIndexOf("@");
  if (at <= 0 || at === value.length - 1) return "••••";

  const local = value.slice(0, at);
  const domain = value.slice(at + 1);

  let localMasked: string;
  if (local.length >= 3) {
    localMasked = `${local.slice(0, 3)}****`;
  } else if (local.length === 2) {
    localMasked = `${local.slice(0, 1)}***`;
  } else {
    localMasked = `${local.slice(0, 1)}***`;
  }

  const labels = domain.split(".").filter(Boolean);
  const domainMasked =
    labels.length > 1
      ? `${labels.slice(0, -1).join(".")}.***`
      : `${labels[0].slice(0, 1)}***`;

  return `${localMasked}@${domainMasked}`;
}

export function maskLicenseKey(key: string | null | undefined): string {
  const value = String(key || "").trim().toUpperCase();
  const match = /^WID-([A-F0-9]{4})-([A-F0-9]{4})-([A-F0-9]{4})-([A-F0-9]{4})$/.exec(
    value
  );
  if (!match) return "WID-••••-••••-••••-••••";
  return `WID-••••-••••-••••-${match[4]}`;
}
