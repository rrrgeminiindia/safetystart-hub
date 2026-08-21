export type AccountStatus = "pending" | "active" | "blocked";
export type VideoProvider = "youtube" | "vimeo" | "mp4" | "embed" | "other";

export const VIDEO_PROVIDERS: { value: VideoProvider; label: string }[] = [
  { value: "youtube", label: "YouTube" },
  { value: "vimeo", label: "Vimeo" },
  { value: "mp4", label: "Direct MP4" },
  { value: "embed", label: "Custom Embed" },
  { value: "other", label: "Other" },
];

export const PASS_SCORE = 75;
export const MAX_FAILED_ATTEMPTS = 3;

export const STATUS_LABEL: Record<AccountStatus, string> = {
  pending: "Pending",
  active: "Active",
  blocked: "Blocked",
};

export function statusBadgeClass(status: AccountStatus) {
  if (status === "active") return "bg-success/15 text-success border-success/30";
  if (status === "blocked") return "bg-destructive/15 text-destructive border-destructive/30";
  return "bg-warning/15 text-warning border-warning/30";
}

export function formatDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function csvCell(value: unknown) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: unknown[][]) {
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
