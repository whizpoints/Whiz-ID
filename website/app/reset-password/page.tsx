import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your WhizPoint ID account.",
  alternates: { canonical: "/reset-password" },
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: { token?: string };
}) {
  const token = searchParams.token || "";

  return (
    <AuthShell
      title="Choose a new password"
      description={
        token
          ? "This reset link can be used once and expires after 60 minutes."
          : "This page requires a valid reset token from your email."
      }
      footer={
        <>
          Need a new link?{" "}
          <Link href="/forgot-password" className="link font-medium">
            Request another reset email
          </Link>
          .
        </>
      }
    >
      {token.length >= 32 ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="space-y-3">
          <div className="callout-warn">
            <p className="text-[12.5px] font-semibold text-ink">
              Missing or malformed reset token
            </p>
            <p className="mt-1 text-[12px] leading-5">
              Open the reset link directly from the email. If it has expired,
              request a fresh one. Reset links are single-use.
            </p>
          </div>
          <Link href="/forgot-password" className="btn-primary w-full">
            Request a reset link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
