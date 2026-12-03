import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your WhizPoint ID account to manage licenses, downloads and billing.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: false },
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; reset?: string };
}) {
  const next =
    searchParams.next && searchParams.next.startsWith("/")
      ? searchParams.next
      : undefined;

  return (
    <AuthShell
      title="Sign in"
      description="Access your licenses, receipts and unique download links."
      footer={
        <>
          New to WhizPoint ID?{" "}
          <Link href="/signup" className="link font-medium">
            Create an account
          </Link>
          .
        </>
      }
    >
      {searchParams.reset === "1" && (
        <div className="mb-4 rounded-sm border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-[12px] leading-5 text-verified">
          Password updated. Sign in with the new password.
        </div>
      )}
      <LoginForm next={next} />
      <p className="mt-4 border-t border-line pt-3 text-[11px] leading-5 text-muted">
        Checkout requires a verified email. If your address is unverified, the
        portal will prompt you to confirm it before payment.
      </p>
    </AuthShell>
  );
}
