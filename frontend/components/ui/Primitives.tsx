"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { COMPATIBILITY_WARNING, EMERGENCY_DISCLAIMER } from "@/lib/constants";
import { cn, humanize, toneFor } from "@/lib/utils";

export function Container({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("page-container", className)}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-balance text-3xl font-bold text-charcoal-900 sm:text-4xl">{title}</h1>
        {description && <p className="mt-3 text-base leading-relaxed text-gray-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-xl font-bold text-charcoal-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
    </div>
  );
}

export function StatusBadge({ value, label }: { value?: string | null; label?: string }) {
  const tone = toneFor(value);
  return <span className={cn(`badge-${tone}`)}>{label || humanize(value)}</span>;
}

export function Alert({
  variant = "info",
  title,
  children,
  className,
}: {
  variant?: "info" | "warning" | "error" | "success" | "danger";
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: { wrap: "border-blue-200 bg-blue-50 text-blue-900", icon: <Info className="h-5 w-5" /> },
    warning: { wrap: "border-amber-300 bg-amber-50 text-amber-900", icon: <AlertTriangle className="h-5 w-5" /> },
    error: { wrap: "border-red-200 bg-red-50 text-red-900", icon: <AlertCircle className="h-5 w-5" /> },
    success: { wrap: "border-emerald-200 bg-emerald-50 text-emerald-900", icon: <CheckCircle2 className="h-5 w-5" /> },
    danger: { wrap: "border-blood-200 bg-blood-50 text-blood-900", icon: <ShieldAlert className="h-5 w-5" /> },
  }[variant];
  return (
    <div role={variant === "error" ? "alert" : "status"} className={cn("flex gap-3 rounded-xl border p-4 text-sm", styles.wrap, className)}>
      <span className="mt-0.5 shrink-0">{styles.icon}</span>
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="leading-relaxed">{children}</div>}
      </div>
    </div>
  );
}

/** Required wherever compatibility information is displayed. */
export function CompatibilityWarning({ compact = false }: { compact?: boolean }) {
  return (
    <Alert variant="warning" className={compact ? "p-3 text-xs" : undefined}>
      {COMPATIBILITY_WARNING}
    </Alert>
  );
}

/** Required on emergency-related screens, shown prominently. */
export function EmergencyDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <Alert variant="danger" title={compact ? undefined : "Emergency notice"} className={cn(compact ? "p-3 text-xs" : "text-sm font-medium")}>
      {EMERGENCY_DISCLAIMER}
    </Alert>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-32 items-center justify-center gap-2 rounded-xl border border-dashed border-gray-200 bg-white/60 p-8 text-sm text-gray-600">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {label}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof Error ? error.message : "We couldn't load this data.";
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <p className="font-semibold text-red-900">Couldn&apos;t load this section</p>
          <p className="mt-1 text-sm text-red-800">{message}</p>
        </div>
      </div>
      {retry && (
        <button type="button" onClick={retry} className="btn-secondary">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: { href?: string; label: string; onClick?: () => void };
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-blood-50 p-3 text-blood-700">
        <Info className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="font-semibold text-charcoal-900">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-gray-600">{description}</p>}
      {action &&
        (action.href ? (
          <Link href={action.href} className="btn-primary mt-5">
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className="btn-primary mt-5">
            {action.label}
          </button>
        ))}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-charcoal-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

/** Dependency-free CSS bar chart used by the admin analytics view. */
export function BarChart({
  data,
  label,
  emptyText = "No data yet",
}: {
  data: Array<{ label: string; value: number }>;
  label: string;
  emptyText?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="card p-5">
      <p className="mb-4 text-sm font-semibold text-charcoal-900">{label}</p>
      {data.length === 0 ? (
        <p className="text-sm text-gray-500">{emptyText}</p>
      ) : (
        <ul className="space-y-3" aria-label={label}>
          {data.map((item) => (
            <li key={item.label} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3 text-sm">
              <span className="truncate text-gray-600" title={item.label}>
                {item.label}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-gray-100">
                <span
                  className="block h-full rounded-full bg-blood-700"
                  style={{ width: `${Math.max(3, (item.value / max) * 100)}%` }}
                  role="img"
                  aria-label={`${item.label}: ${item.value}`}
                />
              </span>
              <span className="text-right font-semibold tabular-nums text-charcoal-800">{item.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Pagination({ page, count, pageSize, onPage }: { page: number; count: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) return null;
  return (
    <nav aria-label="Pagination" className="mt-5 flex items-center justify-between text-sm">
      <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="text-gray-600">
        Page {page} of {pages}
      </span>
      <button type="button" className="btn-secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}

export function StatusTimeline({ items }: { items: Array<{ to_status: string; note?: string; created_at: string; id?: string }> }) {
  if (!items.length) return <p className="text-sm text-gray-500">No status changes recorded yet.</p>;
  return (
    <ol className="relative space-y-5 border-l border-gray-200 pl-5">
      {items.map((item, index) => (
        <li key={item.id || index} className="relative">
          <span className={cn("absolute -left-[1.6rem] top-1 h-3 w-3 rounded-full ring-4 ring-white", index === items.length - 1 ? "bg-blood-700" : "bg-gray-300")} aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={item.to_status} />
            <time className="text-xs text-gray-500">{new Date(item.created_at).toLocaleString("en-IN")}</time>
          </div>
          {item.note && <p className="mt-1 text-sm text-gray-600">{item.note}</p>}
        </li>
      ))}
    </ol>
  );
}
