"use client";

import {
  Bell, CalendarClock, Droplets, Handshake, HeartHandshake, LayoutDashboard, Mail,
  MessageSquare, Search, Settings, Shield, UserRound, Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AppProviders";

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/donor", label: "Donor profile", icon: HeartHandshake },
  { href: "/dashboard/find-donors", label: "Find donors", icon: Search },
  { href: "/dashboard/requests", label: "Requests", icon: CalendarClock },
  { href: "/dashboard/contact-requests", label: "Contact requests", icon: Handshake },
  { href: "/dashboard/messages", label: "Messages", icon: MessageSquare },
  { href: "/dashboard/donations", label: "Donations", icon: Wallet },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/privacy", label: "Privacy & consent", icon: Shield },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function DashboardShell({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const pathname = usePathname();
  const { user, isAdmin, isModerator } = useAuth();

  return (
    <ProtectedRoute adminOnly={adminOnly}>
      <div className="page-container flex gap-8 py-8 lg:py-10">
        <nav aria-label="Dashboard navigation" className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-24 space-y-1 rounded-2xl border border-gray-200 bg-white p-3 shadow-card">
            <p className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-gray-400">Your space</p>
            {nav.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active ? "bg-blood-50 text-blood-800" : "text-gray-600 hover:bg-gray-50 hover:text-charcoal-900",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {label}
                </Link>
              );
            })}
            {(isAdmin || isModerator) && (
              <>
                <div className="divider my-2" />
                <Link
                  href="/admin"
                  aria-current={pathname === "/admin" ? "page" : undefined}
                  className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium", pathname === "/admin" ? "bg-blood-50 text-blood-800" : "text-gray-600 hover:bg-gray-50")}
                >
                  <Shield className="h-4 w-4" /> Admin console
                </Link>
              </>
            )}
          </div>
        </nav>

        <div className="min-w-0 flex-1">
          <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="Dashboard quick navigation">
            {nav.map(({ href, label }) => (
              <Link key={href} href={href} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold", pathname === href ? "bg-blood-800 text-white" : "bg-white text-gray-600 ring-1 ring-gray-200")}>
                {label}
              </Link>
            ))}
          </div>
          <p className="mb-6 text-xs text-gray-500">
            Signed in as <span className="font-semibold text-charcoal-800">{user?.full_name || user?.email}</span>
            <span className="mx-2">·</span>
            <Link href="/dashboard/settings" className="link inline-flex items-center gap-1"><UserRound className="h-3 w-3" /> Account settings</Link>
            <span className="mx-2">·</span>
            <Link href="/dashboard/contact-requests" className="link inline-flex items-center gap-1"><Mail className="h-3 w-3" /> Inbox</Link>
            <span className="mx-2">·</span>
            <Droplets className="inline h-3 w-3 text-blood-700" /> {user?.city || "Location not set"}
          </p>
          {children}
        </div>
      </div>
    </ProtectedRoute>
  );
}
