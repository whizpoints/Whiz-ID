"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Me {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  email_verified: boolean;
}

const NAV = [
  { label: "Features", href: "/#pipeline" },
  { label: "Specifications", href: "/specs" },
  { label: "How to install", href: "/install" },
  { label: "Docs", href: "/docs" },
  { label: "Pricing", href: "/#pricing" },
  { label: "Support", href: "/contact" },
];

function active(pathname: string, href: string): boolean {
  if (href.includes("#")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const pathname = usePathname();
  const [user, setUser] = useState<Me | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { user: Me | null }) => {
        if (!cancelled) {
          setUser(data.user);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-sm">
      <div className="container-site flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-ink bg-ink font-mono text-sm font-bold text-white"
            aria-hidden="true"
          >
            W
          </span>
          <span className="flex flex-col">
            <span className="text-[14px] font-bold leading-4 tracking-[-0.01em] text-ink">
              WhizPoint ID
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
              Desktop Edition
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-5 lg:flex xl:gap-6"
        >
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active(pathname, item.href) ? "page" : undefined}
              className={cn(
                "border-b-2 py-1 text-[12.5px] font-medium transition-colors",
                active(pathname, item.href)
                  ? "border-accent text-ink"
                  : "border-transparent text-body hover:border-line-strong hover:text-ink"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {loaded && !user && (
            <>
              <Link href="/login" className="btn-ghost btn-sm">
                Sign in
              </Link>
              <Link href="/#pricing" className="btn-primary btn-sm">
                Purchase license
              </Link>
            </>
          )}

          {loaded && user && (
            <details className="group relative">
              <summary className="btn-secondary btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-[11rem] truncate">{user.name}</span>
                <ChevronDown
                  className="h-3.5 w-3.5 text-muted transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="absolute right-0 top-[calc(100%+8px)] w-60 rounded border border-line bg-white p-1.5 shadow-panel">
                <div className="border-b border-line px-2.5 pb-2.5 pt-1.5">
                  <p className="truncate text-[12px] font-semibold text-ink">
                    {user.name}
                  </p>
                  <p className="truncate font-mono text-[10px] text-muted">
                    {user.email}
                  </p>
                  {!user.email_verified && (
                    <p className="mt-1 font-mono text-[10px] text-warn">
                      email unverified
                    </p>
                  )}
                </div>
                <Link
                  href="/account"
                  className="mt-1 block rounded-sm px-2.5 py-2 text-[12px] text-body hover:bg-paper hover:text-ink"
                >
                  Licenses & downloads
                </Link>
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    className="block rounded-sm px-2.5 py-2 text-[12px] text-body hover:bg-paper hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Admin console
                    </span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={signOut}
                  className="mt-1 flex w-full items-center gap-2 rounded-sm border-t border-line px-2.5 py-2 text-left text-[12px] text-body hover:bg-paper hover:text-ink"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </details>
          )}

          {!loaded && (
            <span className="h-7 w-24 animate-pulse rounded-sm bg-paper-deep" />
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="btn-ghost -mr-2 p-2 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close navigation" : "Open navigation"}
        >
          {open ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {open && (
        <div
          id="mobile-nav"
          className="border-t border-line bg-white lg:hidden"
        >
          <div className="container-site py-3">
            <nav aria-label="Mobile" className="grid gap-0.5">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "rounded-sm px-2 py-2.5 text-sm font-medium",
                    active(pathname, item.href)
                      ? "bg-paper text-ink"
                      : "text-body hover:bg-paper hover:text-ink"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="mt-3 border-t border-line pt-3">
              {loaded && !user ? (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" className="btn-secondary w-full">
                    Sign in
                  </Link>
                  <Link href="/#pricing" className="btn-primary w-full">
                    Purchase
                  </Link>
                </div>
              ) : user ? (
                <div className="grid gap-1.5">
                  <div className="rounded-sm border border-line bg-paper px-3 py-2">
                    <p className="truncate text-[12px] font-semibold text-ink">
                      {user.name}
                    </p>
                    <p className="truncate font-mono text-[10px] text-muted">
                      {user.email}
                    </p>
                  </div>
                  <Link
                    href="/account"
                    onClick={() => setOpen(false)}
                    className="btn-secondary w-full"
                  >
                    Licenses & downloads
                  </Link>
                  {user.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      onClick={() => setOpen(false)}
                      className="btn-secondary w-full"
                    >
                      Admin console
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={signOut}
                    className="btn-ghost w-full"
                  >
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
