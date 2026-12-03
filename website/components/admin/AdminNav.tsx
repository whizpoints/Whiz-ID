"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  CreditCard,
  Download,
  LogOut,
  Package,
  Settings,
  Users,
} from "lucide-react";
import type { SafeUser } from "@/lib/types";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: BarChart3, exact: true },
  { href: "/admin/orders", label: "Orders", icon: CreditCard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/releases", label: "Releases", icon: Package },
  { href: "/admin/plans", label: "Plans", icon: Boxes },
  { href: "/admin/downloads", label: "Downloads", icon: Download },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminNav({ user }: { user: SafeUser }) {
  const pathname = usePathname();

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
      <div className="flex h-14 items-center justify-between gap-3 px-4 lg:h-16">
        <Link href="/admin" className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-sm border border-ink bg-ink font-mono text-[12px] font-bold text-white">
            W
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold leading-4 text-ink">
              WhizPoint ID
            </span>
            <span className="block font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
              Release console
            </span>
          </span>
        </Link>
        <Link href="/" className="text-[11px] text-muted hover:text-ink lg:hidden">
          Site
        </Link>
      </div>

      <nav aria-label="Admin" className="px-2 pb-3 lg:pb-0">
        <ul className="grid grid-cols-2 gap-0.5 sm:grid-cols-4 lg:grid-cols-1">
          {ITEMS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-sm px-2.5 py-2 text-[12px] font-medium",
                    active
                      ? "bg-paper text-ink"
                      : "text-body hover:bg-paper hover:text-ink"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="hidden border-t border-line p-3 lg:absolute lg:bottom-0 lg:block lg:w-60">
        <div className="px-1">
          <p className="truncate text-[12px] font-semibold text-ink">{user.name}</p>
          <p className="truncate font-mono text-[10px] text-muted">{user.email}</p>
          <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-verified">
            Administrator
          </p>
        </div>
        <div className="mt-2 grid gap-1">
          <Link href="/" className="btn-ghost btn-sm w-full justify-start">
            View public site
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="btn-ghost btn-sm w-full justify-start"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-t border-line px-3 py-2 lg:hidden">
        <Link href="/" className="btn-ghost btn-sm">
          View site
        </Link>
        <button type="button" onClick={signOut} className="btn-ghost btn-sm">
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
