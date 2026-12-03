import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create an account",
  description:
    "Create a WhizPoint ID account to purchase a license, verify your email and receive a unique installer download link.",
  alternates: { canonical: "/signup" },
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create an account"
      description="Email verification is required before checkout. No charge exists without a completed order."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="link font-medium">
            Sign in
          </Link>
          .
        </>
      }
    >
      <SignupForm />
    </AuthShell>
  );
}
