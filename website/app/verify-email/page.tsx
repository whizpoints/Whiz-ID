import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { AuthShell } from "@/components/AuthShell";
import { VerifyActions } from "@/components/auth/VerifyActions";
import { consumeEmailToken, getSessionUser, markEmailVerified } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Confirm your WhizPoint ID email address to unlock checkout and download links.",
  alternates: { canonical: "/verify-email" },
  robots: { index: false, follow: false },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: { token?: string; email?: string; required?: string; sent?: string };
}) {
  let tokenResult: "none" | "ok" | "invalid" = "none";
  const user = await getSessionUser();

  if (searchParams.token) {
    const userId = await consumeEmailToken(searchParams.token, "VERIFY_EMAIL");
    if (userId) {
      await markEmailVerified(userId);
      tokenResult = "ok";
    } else {
      tokenResult = "invalid";
    }
  }

  const email = searchParams.email || user?.email || "";
  const verified = tokenResult === "ok" || Boolean(user?.email_verified);

  return (
    <AuthShell
      title={verified ? "Email verified" : "Verify your email"}
      description={
        verified
          ? "Your address is confirmed. Checkout and download links are now unlocked."
          : "One step before checkout: confirm that this inbox belongs to you."
      }
      footer={
        verified ? (
          <>
            Ready to license?{" "}
            <Link href="/checkout" className="link font-medium">
              Continue to checkout
            </Link>
            .
          </>
        ) : (
          <>
            Wrong address?{" "}
            <Link href="/signup" className="link font-medium">
              Create a new account
            </Link>{" "}
            or{" "}
            <Link href="/contact" className="link font-medium">
              contact support
            </Link>
            .
          </>
        )
      }
    >
      {tokenResult === "ok" && (
        <div className="mb-4 flex items-start gap-2 rounded-sm border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-[12px] leading-5 text-verified">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Email confirmed successfully. You can now purchase a license and
            receive a unique download link.
          </span>
        </div>
      )}

      {tokenResult === "invalid" && (
        <div className="mb-4 flex items-start gap-2 rounded-sm border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12px] leading-5 text-warn">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            That verification link is invalid, expired or already used. Request a
            fresh link below.
          </span>
        </div>
      )}

      {searchParams.required === "1" && !verified && (
        <div className="mb-4 rounded-sm border border-line bg-paper px-3 py-2 text-[12px] leading-5 text-body">
          Checkout is locked until the email address is verified.
        </div>
      )}

      {email ? (
        <VerifyActions email={email} verified={verified} />
      ) : (
        <div className="space-y-3">
          <p className="text-[13px] leading-6 text-body">
            Open the verification link from your inbox. If you do not have the
            message, sign in first so the resend action can identify your account.
          </p>
          <Link href="/login" className="btn-primary w-full">
            Sign in to resend
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
