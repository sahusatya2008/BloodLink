"use client";

import { Bell, Droplets, LogOut, Menu, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useUnreadCount } from "@/lib/hooks";
import { useAuth } from "@/providers/AppProviders";
import { cn } from "@/lib/utils";

const publicNav = [
  { href: "/find-donors", label: "Find donors" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/hospitals", label: "Hospitals & banks" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/awareness", label: "Awareness" },
  { href: "/about", label: "About" },
];

const dashNav = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/donor", label: "Donor profile" },
  { href: "/dashboard/find-donors", label: "Search donors" },
  { href: "/dashboard/requests", label: "Requests" },
  { href: "/dashboard/contact-requests", label: "Contact requests" },
  { href: "/dashboard/messages", label: "Messages" },
  { href: "/dashboard/donations", label: "Donations" },
  { href: "/dashboard/notifications", label: "Notifications" },
  { href: "/dashboard/privacy", label: "Privacy" },
  { href: "/dashboard/settings", label: "Settings" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { data: unread = 0 } = useUnreadCount(isAuthenticated);

  useEffect(() => setOpen(false), [pathname]);

  const inDashboard = pathname?.startsWith("/dashboard") || pathname === "/admin";
  const links = inDashboard && isAuthenticated ? [...dashNav, ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : [])] : publicNav;

  async function onLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/95 backdrop-blur">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-blood-800 focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <div className="page-container flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="BLOODLINK home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blood-800 text-white shadow-sm">
            <Droplets className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-extrabold tracking-tight text-charcoal-900">
            BLOOD<span className="text-blood-800">LINK</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                pathname === link.href ? "bg-blood-50 text-blood-800" : "text-gray-600 hover:bg-gray-50 hover:text-charcoal-900",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {isAuthenticated ? (
            <>
              {!inDashboard && (
                <Link href="/dashboard" className="btn-ghost">
                  <UserRound className="h-4 w-4" aria-hidden="true" /> Dashboard
                </Link>
              )}
              <Link href="/dashboard/notifications" className="btn-ghost relative" aria-label={`Notifications, ${unread} unread`}>
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-blood-700 px-1.5 text-[10px] font-bold text-white">{unread}</span>
                )}
              </Link>
              <button type="button" onClick={onLogout} className="btn-secondary">
                <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">Sign in</Link>
              <Link href="/register" className="btn-primary">Join BLOODLINK</Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close menu" : "Open menu"}
          className="rounded-lg p-2 text-charcoal-800 hover:bg-gray-100 lg:hidden"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="border-t border-gray-100 bg-white px-4 py-4 lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium",
                  pathname === link.href ? "bg-blood-50 text-blood-800" : "text-gray-700 hover:bg-gray-50",
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="divider my-3" />
            {isAuthenticated ? (
              <>
                <p className="px-3 text-xs text-gray-500">Signed in as {user?.full_name || user?.email}</p>
                <button type="button" onClick={onLogout} className="btn-secondary mt-2">Sign out</button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" className="btn-secondary">Sign in</Link>
                <Link href="/register" className="btn-primary">Join</Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
