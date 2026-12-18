/** Formatting and small helpers shared across the UI. */
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function humanize(value?: string | null) {
  if (!value) return "—";
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** HTML `datetime-local` wants local time without a timezone suffix. */
export function toLocalInputValue(iso?: string | null) {
  const date = iso ? new Date(iso) : new Date(Date.now() + 12 * 60 * 60 * 1000);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function fromLocalInputValue(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

export function toneFor(value?: string | null) {
  const v = (value || "").toLowerCase();
  if (["available", "verified", "approved", "fulfilled", "published", "accepted", "sent", "active"].includes(v))
    return "green";
  if (["temporarily_unavailable", "taking_a_break", "submitted", "under_review", "pending", "urgent", "reviewing"].includes(v))
    return "amber";
  if (["cancelled", "rejected", "expired", "declined", "unavailable", "failed", "critical"].includes(v))
    return "red";
  return "neutral";
}

export function firstName(name?: string | null) {
  return (name || "").trim().split(/\s+/)[0] || "there";
}

/** Never expose raw coordinates in the UI; discovery already obfuscates them. */
export function approximateLocation(lat?: number | string | null, lon?: number | string | null) {
  if (lat == null || lon == null) return "Location not shared";
  const a = Math.round(Number(lat) * 10) / 10;
  const b = Math.round(Number(lon) * 10) / 10;
  return `Approx. ${a}, ${b}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}
