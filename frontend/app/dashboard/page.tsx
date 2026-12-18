"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, Droplets, Handshake, HeartHandshake, MessageSquare, ShieldCheck } from "lucide-react";
import { EmergencyDisclaimer, ErrorState, LoadingState, PageHeader, StatCard, StatusBadge } from "@/components/ui/Primitives";
import { useDonationSummary, useMyDonorProfile, useRequests, useUnreadCount } from "@/lib/hooks";
import { formatDateTime, firstName } from "@/lib/utils";
import { useAuth } from "@/providers/AppProviders";

export default function DashboardPage() {
  const { user } = useAuth();
  const requests = useRequests();
  const profile = useMyDonorProfile();
  const donations = useDonationSummary();
  const unread = useUnreadCount();

  const activeRequests = requests.data?.items.filter((r) => ["published", "notifications_initiated", "responses_received", "draft"].includes(r.status)) || [];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dashboard"
        title={`Hello, ${firstName(user?.full_name)}`}
        description="Your blood donation activity, requests and privacy settings in one place."
        actions={<Link href="/dashboard/requests/new" className="btn-primary">New request <ArrowRight className="h-4 w-4" /></Link>}
      />
      <EmergencyDisclaimer compact />

      {requests.isPending || profile.isPending || donations.isPending ? (
        <LoadingState label="Loading your dashboard…" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Active requests" value={activeRequests.length} hint="Drafts and published requests" />
          <StatCard label="Donations recorded" value={donations.data?.total ?? 0} hint={`${donations.data?.institution_confirmed ?? 0} institution-confirmed`} />
          <StatCard label="Unread notifications" value={unread.data ?? 0} hint="New since your last visit" />
          <StatCard label="Donor status" value={profile.data ? (profile.data.is_discoverable ? "Discoverable" : "Private") : "No profile"} hint={profile.data?.donor_identifier || "Create a profile to opt in"} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900"><CalendarClock className="h-5 w-5 text-blood-700" /> Recent requests</h2>
          <div className="mt-4">
            {requests.isError ? <ErrorState error={requests.error} retry={() => requests.refetch()} /> : requests.isPending ? <LoadingState /> : activeRequests.length === 0 ? (
              <p className="text-sm text-gray-600">No active requests. <Link href="/dashboard/requests/new" className="link">Create one</Link>.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {activeRequests.slice(0, 4).map((request) => (
                  <li key={request.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-charcoal-900">{request.blood_group_code} · {request.hospital_name}</p>
                      <p className="text-xs text-gray-500">Needed {formatDateTime(request.required_by)}</p>
                    </div>
                    <StatusBadge value={request.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link href="/dashboard/requests" className="link mt-4 inline-block text-sm">View all requests</Link>
        </section>

        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900"><ShieldCheck className="h-5 w-5 text-blood-700" /> Quick actions</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { href: "/dashboard/donor", label: "Update availability", icon: HeartHandshake },
              { href: "/dashboard/find-donors", label: "Search donors", icon: Droplets },
              { href: "/dashboard/contact-requests", label: "Contact requests", icon: Handshake },
              { href: "/dashboard/messages", label: "Messages", icon: MessageSquare },
            ].map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border border-gray-200 p-4 text-sm font-semibold text-charcoal-800 transition-colors hover:border-blood-200 hover:bg-blood-50/50">
                <Icon className="h-5 w-5 text-blood-700" aria-hidden="true" /> {label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
