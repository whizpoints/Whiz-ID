import nodemailer, { type Transporter } from "nodemailer";
import { appBaseUrl } from "./appUrl";
import { PRODUCT } from "./product";
import { formatDateTime, formatKes, maskEmail } from "./validation";

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;

  const host = process.env.BREVO_SMTP_HOST;
  const user = process.env.BREVO_SMTP_LOGIN;
  const pass = process.env.BREVO_SMTP_KEY;
  const port = Number(process.env.BREVO_SMTP_PORT || 587);

  if (!host || !user || !pass) {
    transporter = null;
    return transporter;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
  });

  return transporter;
}

export function emailStatus(): {
  configured: boolean;
  host: string;
  from: string;
  login: string;
} {
  return {
    configured: Boolean(
      process.env.BREVO_SMTP_HOST &&
        process.env.BREVO_SMTP_LOGIN &&
        process.env.BREVO_SMTP_KEY
    ),
    host: process.env.BREVO_SMTP_HOST || "not configured",
    from:
      process.env.EMAIL_FROM || `${PRODUCT.name} <${PRODUCT.supportEmail}>`,
    login: maskEmail(process.env.BREVO_SMTP_LOGIN),
  };
}

export interface MailResult {
  ok: boolean;
  skipped: boolean;
  messageId?: string;
  error?: string;
}

export async function sendMail(input: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}): Promise<MailResult> {
  const from =
    process.env.EMAIL_FROM || `${PRODUCT.name} <${PRODUCT.supportEmail}>`;
  const transport = getTransporter();

  if (!transport) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[whizpoint-id:email:dev] SMTP not configured. Would send "${input.subject}" to ${input.to}.`
      );
    }
    return { ok: true, skipped: true };
  }

  try {
    const info = await transport.sendMail({
      from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      replyTo: input.replyTo || process.env.SUPPORT_EMAIL || PRODUCT.supportEmail,
    });
    return { ok: true, skipped: false, messageId: info.messageId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "SMTP failure";
    console.error(`[whizpoint-id:email] ${input.subject}: ${message}`);
    return { ok: false, skipped: false, error: message };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(input: {
  preheader: string;
  heading: string;
  body: string;
  cta?: { label: string; url: string };
  footnote?: string;
}): string {
  const cta = input.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px;">
        <tr><td style="background:#1D4ED8;border:1px solid #1D4ED8;border-radius:4px;">
          <a href="${escapeHtml(input.cta.url)}" style="display:inline-block;padding:11px 18px;color:#ffffff;font-family:Inter,Segoe UI,Arial,sans-serif;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(
            input.cta.label
          )}</a>
        </td></tr>
      </table>
      <p style="margin:8px 0 0;font-family:IBM Plex Mono,Consolas,monospace;font-size:11px;color:#64748B;word-break:break-all;">${escapeHtml(
        input.cta.url
      )}</p>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(input.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F8FAFC;color:#334155;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(
    input.preheader
  )}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:6px;">
        <tr><td style="padding:20px 24px;border-bottom:1px solid #E2E8F0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="font-family:Inter,Segoe UI,Arial,sans-serif;font-size:15px;font-weight:700;color:#0F172A;letter-spacing:-0.01em;">WhizPoint ID</td>
            <td align="right" style="font-family:IBM Plex Mono,Consolas,monospace;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#64748B;">Desktop ${escapeHtml(
              PRODUCT.version
            )}</td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:28px 24px 8px;">
          <h1 style="margin:0 0 14px;font-family:Inter,Segoe UI,Arial,sans-serif;font-size:21px;line-height:1.25;font-weight:600;color:#0F172A;letter-spacing:-0.01em;">${escapeHtml(
            input.heading
          )}</h1>
          <div style="font-family:Inter,Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.65;color:#334155;">${input.body}</div>
          ${cta}
        </td></tr>
        ${
          input.footnote
            ? `<tr><td style="padding:18px 24px 0;"><p style="margin:0;padding-top:14px;border-top:1px solid #E2E8F0;font-family:Inter,Segoe UI,Arial,sans-serif;font-size:12px;line-height:1.6;color:#64748B;">${input.footnote}</p></td></tr>`
            : ""
        }
        <tr><td style="padding:22px 24px 24px;">
          <p style="margin:0;font-family:Inter,Segoe UI,Arial,sans-serif;font-size:11px;line-height:1.6;color:#64748B;">
            ${escapeHtml(PRODUCT.company)} · ${escapeHtml(PRODUCT.location)}<br />
            Support: <a href="mailto:${escapeHtml(
              PRODUCT.supportEmail
            )}" style="color:#1D4ED8;text-decoration:none;">${escapeHtml(
              PRODUCT.supportEmail
            )}</a> · ${escapeHtml(PRODUCT.supportPhoneDisplay)}<br />
            Official tickets: <a href="${escapeHtml(
              PRODUCT.ticketPortal
            )}" style="color:#1D4ED8;text-decoration:none;">whizpoint.app/contacts</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function sendVerificationEmail(input: {
  to: string;
  name: string;
  verifyUrl: string;
}): Promise<MailResult> {
  const html = layout({
    preheader: "Confirm your email to activate WhizPoint ID licensing.",
    heading: "Confirm your email address",
    body: `<p style="margin:0 0 12px;">Hello ${escapeHtml(input.name)},</p>
      <p style="margin:0 0 12px;">Your WhizPoint ID account has been created. Confirm this email address so your license, order history and unique download link can be bound to you.</p>
      <p style="margin:0;">This link expires in 24 hours and can be used once.</p>`,
    cta: { label: "Verify email address", url: input.verifyUrl },
    footnote:
      "If you did not create a WhizPoint ID account, ignore this message. No license or charge exists without a completed checkout.",
  });

  return sendMail({
    to: input.to,
    subject: "Verify your WhizPoint ID account",
    html,
    text: `Hello ${input.name},\n\nVerify your WhizPoint ID account:\n${input.verifyUrl}\n\nThis link expires in 24 hours.`,
  });
}

export async function sendPasswordResetEmail(input: {
  to: string;
  name: string;
  resetUrl: string;
}): Promise<MailResult> {
  const html = layout({
    preheader: "Reset your WhizPoint ID account password.",
    heading: "Reset your password",
    body: `<p style="margin:0 0 12px;">Hello ${escapeHtml(input.name)},</p>
      <p style="margin:0 0 12px;">A password reset was requested for your WhizPoint ID account. Use the button below to choose a new password.</p>
      <p style="margin:0;">This link expires in 60 minutes. Your existing password remains active until the reset is completed.</p>`,
    cta: { label: "Set a new password", url: input.resetUrl },
    footnote:
      "If you did not request this reset, no action is required. You can contact id@whizpoint.app if you notice unexpected account activity.",
  });

  return sendMail({
    to: input.to,
    subject: "Reset your WhizPoint ID password",
    html,
    text: `Hello ${input.name},\n\nReset your WhizPoint ID password:\n${input.resetUrl}\n\nThis link expires in 60 minutes.`,
  });
}

export async function sendOrderReceiptEmail(input: {
  to: string;
  name: string;
  orderId: string;
  planName: string;
  amountKes: number;
  paymentMethod: string;
  reference: string;
  licenseKey: string;
  downloadUrl: string | null;
  tokenExpiresAt: string | null;
  maxDownloads: number;
}): Promise<MailResult> {
  const method =
    input.paymentMethod === "mpesa"
      ? "M-Pesa Express"
      : input.paymentMethod === "paypal"
        ? "PayPal / Card"
        : input.paymentMethod || "WhizPoint Checkout";

  const downloadBlock = input.downloadUrl
    ? `<p style="margin:16px 0 8px;font-weight:600;color:#0F172A;">Your unique download link</p>
       <p style="margin:0 0 8px;font-family:IBM Plex Mono,Consolas,monospace;font-size:11px;line-height:1.6;color:#334155;word-break:break-all;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:4px;padding:10px;">${escapeHtml(
         input.downloadUrl
       )}</p>
       <p style="margin:0;font-size:12px;color:#64748B;">Up to ${input.maxDownloads} downloads. Link expires ${
         input.tokenExpiresAt ? escapeHtml(formatDateTime(input.tokenExpiresAt)) : "in 72 hours"
       }. You can regenerate a fresh link from your account portal.</p>`
    : `<p style="margin:0;color:#B45309;">Your payment is recorded. A release manager must publish the active installer before a download link can be issued. Contact id@whizpoint.app and quote your order ID.</p>`;

  const html = layout({
    preheader: `Order ${input.orderId} confirmed. Your WhizPoint ID license is active.`,
    heading: "Payment received — license active",
    body: `<p style="margin:0 0 16px;">Hello ${escapeHtml(input.name)},</p>
      <p style="margin:0 0 16px;">Your WhizPoint ID license is now bound to this account. Keep this receipt for your records.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E2E8F0;border-radius:4px;font-size:13px;">
        <tr><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;">Order</td><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;font-family:IBM Plex Mono,Consolas,monospace;color:#0F172A;">${escapeHtml(
          input.orderId
        )}</td></tr>
        <tr><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;">Plan</td><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;">${escapeHtml(
          input.planName
        )}</td></tr>
        <tr><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;">Amount</td><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-weight:600;">${escapeHtml(
          formatKes(input.amountKes)
        )}</td></tr>
        <tr><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;">Method</td><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;">${escapeHtml(
          method
        )}</td></tr>
        <tr><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;">Reference</td><td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;font-family:IBM Plex Mono,Consolas,monospace;color:#0F172A;">${escapeHtml(
          input.reference || "—"
        )}</td></tr>
        <tr><td style="padding:9px 12px;color:#64748B;">License key</td><td style="padding:9px 12px;font-family:IBM Plex Mono,Consolas,monospace;color:#0F172A;">${escapeHtml(
          input.licenseKey
        )}</td></tr>
      </table>
      ${downloadBlock}
      <p style="margin:18px 0 0;">Installer: <span style="font-family:IBM Plex Mono,Consolas,monospace;font-size:12px;">${escapeHtml(
        PRODUCT.installer
      )}</span> · ${escapeHtml(PRODUCT.installerSizeLabel)} · Windows x64.</p>`,
    cta: input.downloadUrl
      ? { label: "Download WhizPoint ID", url: input.downloadUrl }
      : { label: "Open account portal", url: `${appBaseUrl()}/account` },
    footnote:
      "Verify the SHA-256 checksum published on the Specifications page before running the installer. Each unique link is capped and audited against your account.",
  });

  return sendMail({
    to: input.to,
    subject: `WhizPoint ID receipt — ${input.orderId}`,
    html,
    text: `Hello ${input.name},\n\nOrder ${input.orderId} confirmed.\nPlan: ${input.planName}\nAmount: ${formatKes(
      input.amountKes
    )}\nMethod: ${method}\nReference: ${input.reference}\nLicense: ${input.licenseKey}\n\n${
      input.downloadUrl ? `Download: ${input.downloadUrl}` : "Download link pending release publication."
    }`,
  });
}

export async function sendReissuedLinkEmail(input: {
  to: string;
  name: string;
  orderId: string;
  downloadUrl: string;
  expiresAt: string;
  maxDownloads: number;
}): Promise<MailResult> {
  const html = layout({
    preheader: "A fresh WhizPoint ID download link has been issued.",
    heading: "Your fresh download link",
    body: `<p style="margin:0 0 12px;">Hello ${escapeHtml(input.name)},</p>
      <p style="margin:0 0 12px;">A fresh unique download link has been issued for order <span style="font-family:IBM Plex Mono,Consolas,monospace;font-size:12px;">${escapeHtml(
        input.orderId
      )}</span>.</p>
      <p style="margin:0;">Up to ${input.maxDownloads} downloads are available. This link expires ${escapeHtml(
        formatDateTime(input.expiresAt)
      )}.</p>`,
    cta: { label: "Download installer", url: input.downloadUrl },
    footnote:
      "If you did not request this link, contact id@whizpoint.app immediately so the token can be revoked.",
  });

  return sendMail({
    to: input.to,
    subject: `WhizPoint ID download link — ${input.orderId}`,
    html,
    text: `Hello ${input.name},\n\nFresh download link for ${input.orderId}:\n${input.downloadUrl}\n\nExpires ${formatDateTime(
      input.expiresAt
    )}.`,
  });
}

export async function sendContactNotification(input: {
  name: string;
  email: string;
  category: string;
  message: string;
}): Promise<MailResult> {
  const html = layout({
    preheader: `New website inquiry: ${input.category}`,
    heading: "New website inquiry",
    body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E2E8F0;border-radius:4px;font-size:13px;">
      <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;width:110px;">Name</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">${escapeHtml(
        input.name
      )}</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;">Email</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">${escapeHtml(
        input.email
      )}</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;">Category</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">${escapeHtml(
        input.category
      )}</td></tr>
      <tr><td style="padding:8px 12px;color:#64748B;vertical-align:top;">Message</td><td style="padding:8px 12px;white-space:pre-wrap;">${escapeHtml(
        input.message
      )}</td></tr>
    </table>
    <p style="margin:16px 0 0;color:#64748B;font-size:12px;">Reply directly to the customer. Official support tickets remain centralized at whizpoint.app/contacts.</p>`,
  });

  return sendMail({
    to: process.env.SUPPORT_EMAIL || PRODUCT.supportEmail,
    subject: `[Website inquiry] ${input.category} — ${input.name}`,
    html,
    text: `${input.name} <${input.email}>\nCategory: ${input.category}\n\n${input.message}`,
    replyTo: input.email,
  });
}

export async function sendContactAcknowledgement(input: {
  name: string;
  email: string;
  category: string;
}): Promise<MailResult> {
  const html = layout({
    preheader: "Your WhizPoint ID inquiry was received.",
    heading: "We received your inquiry",
    body: `<p style="margin:0 0 12px;">Hello ${escapeHtml(input.name)},</p>
      <p style="margin:0 0 12px;">Your message about <strong>${escapeHtml(
        input.category
      )}</strong> reached the WhizPoint ID support desk.</p>
      <p style="margin:0 0 12px;">For tracked support, payment disputes and calibration logs, open an official ticket at the centralized portal. Include your account email, order or session ID, and app version.</p>
      <p style="margin:0;">Typical first response: within one business day. Operating hours are 08:00–18:00 EAT, Monday to Saturday.</p>`,
    cta: { label: "Open official support portal", url: PRODUCT.ticketPortal },
    footnote:
      "This acknowledgement is not a ticket number. Official tickets are managed centrally at www.whizpoint.app/contacts.",
  });

  return sendMail({
    to: input.email,
    subject: "We received your WhizPoint ID inquiry",
    html,
    text: `Hello ${input.name},\n\nYour ${input.category} inquiry was received. Open a tracked ticket at ${PRODUCT.ticketPortal}.\n\nTypical response: within one business day.`,
  });
}
