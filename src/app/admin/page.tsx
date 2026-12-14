"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./analytics.css";

/* ---------- Types ---------- */

type RangeKey = "today" | "7d" | "30d" | "90d" | "12m" | "custom";
type Interval = "hour" | "day" | "month";

type SeriesPoint = {
  t: string;
  pageviews: number;
  visitors: number;
  sessions: number;
  bounce_rate: number;
  avg_session_seconds: number;
  pages_per_session: number;
  prev_pageviews: number;
  prev_visitors: number;
  prev_sessions: number;
};

type Kpis = {
  pageviews: number;
  unique_visitors: number;
  sessions: number;
  bounce_rate: number;
  avg_session_seconds: number;
  pages_per_session: number;
  new_visitors: number;
  returning_visitors: number;
};

type Comparison = {
  pageviews: number | null;
  unique_visitors: number | null;
  sessions: number | null;
  bounce_rate: number;
  avg_session_seconds: number | null;
  pages_per_session: number | null;
};

type PageRow = {
  path: string;
  pageviews: number;
  visitors: number;
  sessions: number;
  bounce_rate: number;
  share: number;
};

type Row = {
  name: string;
  visitors: number;
  sessions: number;
  share: number;
};

type RecentRow = {
  path: string;
  referrer: string | null;
  source: string;
  browser: string | null;
  os: string | null;
  device: string;
  country: string | null;
  visitedAt: string;
  sessionId: string;
};

type AnalyticsResponse = {
  meta: {
    start: string;
    end: string;
    interval: Interval;
    duration_days: number;
    generated_at: string;
    live_visitors: number;
    live_pageviews: number;
    sampled: boolean;
  };
  kpis: Kpis;
  comparison: Comparison;
  timeseries: SeriesPoint[];
  top_pages: PageRow[];
  sources: Row[];
  countries: Row[];
  browsers: Row[];
  os: Row[];
  devices: Row[];
  hourly: Array<{ hour: number; pageviews: number; visitors: number }>;
  recent: RecentRow[];
  insights: {
    busiest_bucket: string | null;
    busiest_bucket_pageviews: number;
    peak_hour: number | null;
    peak_hour_pageviews: number;
    top_source: string;
    top_page: string | null;
    avg_bucket_pageviews: number;
  };
};

type ContentField = {
  key: string;
  label: string;
  locales?: string[];
  placeholder?: string;
};

type ContactMessage = {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
};

type BookingConfig = {
  booking_tz: string;
  booking_duration_min: string;
  booking_max_days_ahead: string;
  booking_weekdays: string;
  booking_ranges: string;
  booking_owner_email: string;
};

type BookingSlot = {
  id: string;
  date: string;
  time: string;
  status: "available" | "booked" | "blocked";
  bookedName?: string | null;
  bookedEmail?: string | null;
};

type Booking = {
  id: string;
  name: string;
  email: string;
  meetLink: string;
  notes: string | null;
  createdAt: string;
};

const DAY = 86_400_000;
const API = "/api/admin/analytics";
const REFRESH_MS = 30_000;

const COLORS = {
  pageviews: "#2dd4bf",
  visitors: "#60a5fa",
  sessions: "#a78bfa",
  previous: "#8b93a7",
};

const PALETTE = [
  "#2dd4bf", "#60a5fa", "#a78bfa", "#fbbf24",
  "#fb7185", "#34d399", "#22d3ee", "#f472b6",
];

const ICONS = {
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  chart: "M3 3v18h18M7 15l3-4 3 2 5-6",
  users: "M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c2.5 2.5 3.8 5.7 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.7-3.8-9S9.5 5.5 12 3z",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8",
  monitor: "M3 4h18v12H3zM8 20h8M12 16v4",
  refresh: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6",
  download: "M12 3v12M7 10l5 5 5-5M4 21h16",
  printer: "M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35",
  arrowUp: "M12 19V5M5 12l7-7 7 7",
  arrowDown: "M12 5v14M19 12l-7 7-7-7",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  calendar: "M8 2v4M16 2v4M3 6h18v15H3zM3 10h18",
  mouse: "M9 9h6M12 3a5 5 0 0 1 5 5v8a5 5 0 0 1-10 0V8a5 5 0 0 1 5-5z",
  layers: "M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5",
  zap: "M13 2 3 14h9l-1 8 10-12h-9z",
  message: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20",
  email: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z",
  edit: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  test: "M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  check: "M20 6L9 17l-5-5",
  block: "M12 1v22M17 5H7",
  unblock: "M12 1v22M5 12h14",
} as const;

type IconName = keyof typeof ICONS;

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "12m", label: "12M" },
  { key: "custom", label: "Custom" },
];

const RANGE_LABELS: Record<RangeKey, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
  custom: "Custom range",
};

const CONTENT_FIELDS: ContentField[] = [
  { key: "contact_phone", label: "Phone", placeholder: "+985138900548" },
  { key: "contact_email", label: "Email", placeholder: "hello@amatisberry.ir" },
  { key: "contact_address", label: "Address", locales: ["en", "de", "fa", "ar"] },
  { key: "contact_hours", label: "Support hours", locales: ["en", "de", "fa", "ar"] },
  { key: "contact_schedule_title", label: "Schedule panel — title", locales: ["en", "de", "fa", "ar"] },
  { key: "contact_schedule_text", label: "Schedule panel — text", locales: ["en", "de", "fa", "ar"] },
  { key: "contact_schedule_button", label: "Schedule panel — button", locales: ["en", "de", "fa", "ar"] },
];

const LOCALES = [
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "fa", label: "فارسی" },
  { code: "ar", label: "العربية" },
];

const EMAIL_KEYS = [
  { key: "resend_api_key", label: "Resend API key", secret: true, ph: "re_... (used first)" },
  { key: "smtp_host", label: "SMTP host (fallback)", secret: false, ph: "smtp.example.com" },
  { key: "smtp_port", label: "Port", secret: false, ph: "587" },
  { key: "smtp_user", label: "Username", secret: false, ph: "admin@example.com" },
  { key: "smtp_pass", label: "Password", secret: true, ph: "" },
  { key: "mail_from", label: "From address", secret: false, ph: "onboarding@resend.dev" },
];

const MASKED = "••••••••";

const NAV_ITEMS: Array<{ id: string; label: string; icon: IconName }> = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "traffic", label: "Traffic", icon: "chart" },
  { id: "audience", label: "Audience", icon: "users" },
  { id: "behaviour", label: "Behaviour", icon: "activity" },
  { id: "content", label: "Content", icon: "file" },
  { id: "live", label: "Live activity", icon: "zap" },
];

const MAIN_TABS: Array<{ id: string; label: string; icon: IconName }> = [
  { id: "analytics", label: "Analytics", icon: "chart" },
  { id: "content", label: "Page content", icon: "edit" },
  { id: "messages", label: "Messages", icon: "message" },
  { id: "bookings", label: "Bookings", icon: "book" },
  { id: "email", label: "Email", icon: "email" },
];

/* ---------- Utility Functions ---------- */

function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function compact(n: number | null | undefined): string {
  const value = Number(n || 0);
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  if (Math.abs(value) >= 100_000) return `${(value / 1_000).toFixed(0)}k`;
  if (Math.abs(value) >= 10_000) return `${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`;
  return value.toLocaleString("en-US");
}

function full(n: number | null | undefined): string {
  return Number(n || 0).toLocaleString("en-US");
}

function percent(n: number | null | undefined, digits = 1): string {
  return `${Number(n || 0).toFixed(digits)}%`;
}

function formatDuration(seconds: number | null | undefined): string {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function toInputDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getRange(key: RangeKey, customStart: string, customEnd: string) {
  const end = new Date();
  let start = new Date(end);

  switch (key) {
    case "today":
      start.setHours(0, 0, 0, 0);
      break;
    case "7d":
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 6);
      break;
    case "90d":
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 89);
      break;
    case "12m":
      start = new Date(end.getFullYear(), end.getMonth() - 11, 1, 0, 0, 0, 0);
      break;
    case "custom": {
      const s = new Date(`${customStart}T00:00:00`);
      const e = new Date(`${customEnd}T23:59:59.999`);
      return {
        start: Number.isNaN(s.getTime()) ? new Date(end.getTime() - 29 * DAY) : s,
        end: Number.isNaN(e.getTime()) ? end : e,
      };
    }
    case "30d":
    default:
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 29);
      break;
  }
  return { start, end };
}

function formatTick(iso: string, interval: Interval): string {
  const date = new Date(iso);
  if (interval === "hour") {
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
  }
  if (interval === "month") {
    return date.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function formatBucket(iso: string | null, interval: Interval): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (interval === "hour") {
    return date.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
  }
  if (interval === "month") {
    return date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  }
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  if (diff < 60_000) return `${Math.max(1, Math.round(diff / 1000))}s ago`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 86_400_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

function countryName(code: string | null): string {
  if (!code || code === "Unknown") return "Unknown";
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; }
  catch { return code; }
}

function sourceHost(source: string): string {
  return source.replace(/^www\./, "");
}

function csvCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function api(path: string, opts?: { method?: string; body?: unknown }) {
  const res = await fetch("/api" + path, {
    method: opts?.method || "GET",
    credentials: "same-origin",
    headers: opts?.body ? { "Content-Type": "application/json" } : undefined,
    body: opts?.body ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) {
    const err = new Error(json.error || `HTTP ${res.status}`);
    (err as any).status = res.status;
    (err as any).json = json;
    throw err;
  }
  return json.data;
}

function downloadCsv(report: AnalyticsResponse) {
  const rows: Array<Array<unknown>> = [];
  rows.push(["AmatisBerry — Analytics report"]);
  rows.push(["Period", `${report.meta.start.slice(0, 10)} → ${report.meta.end.slice(0, 10)}`]);
  rows.push(["Generated", new Date(report.meta.generated_at).toISOString()]);
  rows.push([]);
  rows.push(["KPIs"]);
  rows.push(["Metric", "Value"]);
  rows.push(["Pageviews", report.kpis.pageviews]);
  rows.push(["Unique visitors", report.kpis.unique_visitors]);
  rows.push(["New visitors", report.kpis.new_visitors]);
  rows.push(["Returning visitors", report.kpis.returning_visitors]);
  rows.push(["Sessions", report.kpis.sessions]);
  rows.push(["Bounce rate", `${report.kpis.bounce_rate}%`]);
  rows.push(["Avg. session (seconds)", report.kpis.avg_session_seconds]);
  rows.push(["Pages / session", report.kpis.pages_per_session]);
  rows.push([]);
  rows.push(["Traffic sources"]);
  rows.push(["Source", "Sessions", "Visitors", "Share %"]);
  report.sources.forEach((row) => rows.push([row.name, row.sessions, row.visitors, row.share]));
  rows.push([]);
  rows.push(["Top pages"]);
  rows.push(["Path", "Pageviews", "Visitors", "Sessions", "Bounce %", "Share %"]);
  report.top_pages.forEach((row) => rows.push([row.path, row.pageviews, row.visitors, row.sessions, row.bounce_rate, row.share]));
  rows.push([]);
  rows.push(["Countries"]);
  rows.push(["Country", "Visitors", "Sessions", "Share %"]);
  report.countries.forEach((row) => rows.push([countryName(row.name), row.visitors, row.sessions, row.share]));
  rows.push([]);
  rows.push(["Browsers"]);
  rows.push(["Browser", "Visitors", "Sessions", "Share %"]);
  report.browsers.forEach((row) => rows.push([row.name, row.visitors, row.sessions, row.share]));
  rows.push([]);
  rows.push(["Operating systems"]);
  rows.push(["OS", "Visitors", "Sessions", "Share %"]);
  report.os.forEach((row) => rows.push([row.name, row.visitors, row.sessions, row.share]));

  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `amatisberry-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/* ---------- UI Components ---------- */

function Delta({ value, suffix = "%", positiveIsGood = true }: { value: number | null; suffix?: string; positiveIsGood?: boolean }) {
  if (value === null) return <span className="ag-delta is-good"><Icon name="arrowUp" size={11} />New</span>;
  const flat = Math.abs(value) < 0.05;
  const good = positiveIsGood ? value > 0 : value < 0;
  const cls = flat ? "is-flat" : good ? "is-good" : "is-bad";
  return (
    <span className={`ag-delta ${cls}`}>
      {!flat && <Icon name={value > 0 ? "arrowUp" : "arrowDown"} size={11} />}
      {value > 0 ? "+" : ""}{value.toFixed(1)}{suffix}
    </span>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="ag-empty">
      <div className="ag-empty-icon"><Icon name="activity" size={20} /></div>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

function ChartTooltip({ active, payload, label, interval }: { active?: boolean; payload?: Array<Record<string, unknown>>; label?: string; interval: Interval }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="ag-tooltip">
      <div className="ag-tooltip-title">{formatBucket(label || null, interval)}</div>
      {payload.map((entry, i) => (
        <div className="ag-tooltip-row" key={`${String(entry.dataKey)}-${i}`}>
          <span><i className="ag-dot" style={{ background: String(entry.stroke || entry.color || "#94a3b8") }} />{String(entry.name ?? "")}</span>
          <b>{full(Number(entry.value || 0))}</b>
        </div>
      ))}
    </div>
  );
}

function PieTooltip({ active, payload }: { active?: boolean; payload?: Array<Record<string, unknown>> }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const record = (item.payload || {}) as Row;
  return (
    <div className="ag-tooltip">
      <div className="ag-tooltip-title">{record.name}</div>
      <div className="ag-tooltip-row"><span><i className="ag-dot" style={{ background: String(item.color || item.fill || "#94a3b8") }} />Visitors</span><b>{full(record.visitors)}</b></div>
      {typeof record.sessions === "number" && <div className="ag-tooltip-row"><span>Sessions</span><b>{full(record.sessions)}</b></div>}
      <div className="ag-tooltip-row"><span>Share</span><b>{percent(record.share)}</b></div>
    </div>
  );
}

function KpiCard({ label, value, hint, icon, color, soft, glow, delta, deltaSuffix, positiveIsGood = true, spark, delay = 0 }: {
  label: string; value: string; hint: string; icon: IconName; color: string; soft: string; glow: string;
  delta: number | null; deltaSuffix?: string; positiveIsGood?: boolean; spark: number[]; delay?: number;
}) {
  const rawId = useId();
  const gradientId = `agspark-${rawId.replace(/[:]/g, "")}`;
  const sparkData = spark.map((v, i) => ({ i, v }));
  const hasSpark = spark.some((v) => v > 0);
  return (
    <div className="ag-kpi" style={{ "--kpi-color": color, "--kpi-soft": soft, "--kpi-glow": glow, animationDelay: `${delay}ms` } as React.CSSProperties}>
      <div className="ag-kpi-top"><span className="ag-kpi-icon"><Icon name={icon} size={16} /></span><span className="ag-kpi-label">{label}</span></div>
      <div className="ag-kpi-value ag-num">{value}</div>
      <div className="ag-kpi-foot">
        <Delta value={delta} suffix={deltaSuffix} positiveIsGood={positiveIsGood} />
        <span className="ag-kpi-hint">{hint}</span>
      </div>
      {hasSpark && (
        <div className="ag-kpi-spark">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.32} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
              <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={`url(#${gradientId})`} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

type PageSortKey = "path" | "pageviews" | "visitors" | "sessions" | "bounce_rate" | "share";

function InsightCard({ icon, label, value, meta }: { icon: IconName; label: string; value: React.ReactNode; meta: React.ReactNode }) {
  return (
    <div className="ag-insight">
      <span className="ag-insight-icon"><Icon name={icon} size={15} /></span>
      <div className="ag-insight-text">
        <div className="ag-insight-label">{label}</div>
        <div className="ag-insight-value truncate">{value}</div>
        <div className="ag-insight-meta">{meta}</div>
      </div>
    </div>
  );
}

function ReportView({ report, rangeLabel }: { report: AnalyticsResponse; rangeLabel: string }) {
  const [visible, setVisible] = useState({ pageviews: true, visitors: true, sessions: false });
  const [compare, setCompare] = useState(false);
  const [pageSearch, setPageSearch] = useState("");
  const [showAllPages, setShowAllPages] = useState(false);
  const [sort, setSort] = useState<{ key: PageSortKey; dir: "asc" | "desc" }>({ key: "pageviews", dir: "desc" });

  const interval = report.meta.interval;
  const totalViews = report.kpis.pageviews;
  const series = report.timeseries;

  const filteredPages = useMemo(() => {
    const query = pageSearch.trim().toLowerCase();
    const rows = report.top_pages.filter((row) => !query || row.path.toLowerCase().includes(query));
    rows.sort((a, b) => {
      if (sort.key === "path") return sort.dir === "asc" ? a.path.localeCompare(b.path) : b.path.localeCompare(a.path);
      const diff = a[sort.key] - b[sort.key];
      return sort.dir === "asc" ? diff : -diff;
    });
    return rows;
  }, [report.top_pages, pageSearch, sort]);

  const visiblePages = showAllPages ? filteredPages : filteredPages.slice(0, 10);

  const toggleSort = (key: PageSortKey) => setSort((c) => c.key === key ? { key, dir: c.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "path" ? "asc" : "desc" });
  const toggleMetric = (metric: keyof typeof visible) => setVisible((c) => ({ ...c, [metric]: !c[metric] }));

  const topPageRow = report.top_pages[0];
  const topSourceRow = report.sources[0];
  const busiestLabel = formatBucket(report.insights.busiest_bucket, interval);

  return (
    <>
      <section id="overview" style={{ scrollMarginTop: 78 }}>
        <div className="ag-insights">
          <InsightCard icon="file" label="Top page" value={topPageRow ? topPageRow.path : "—"} meta={topPageRow ? `${full(topPageRow.pageviews)} views · ${percent(topPageRow.share)} of traffic` : "No pageviews yet"} />
          <InsightCard icon="layers" label="Top source" value={report.insights.top_source} meta={topSourceRow ? `${percent(topSourceRow.share)} of sessions · ${full(topSourceRow.sessions)} sessions` : "No sessions yet"} />
          <InsightCard icon="clock" label="Peak hour" value={report.insights.peak_hour === null ? "—" : `${String(report.insights.peak_hour).padStart(2, "0")}:00 – ${String((report.insights.peak_hour + 1) % 24).padStart(2, "0")}:00`} meta={`${full(report.insights.peak_hour_pageviews)} views at peak`} />
          <InsightCard icon="calendar" label="Busiest period" value={busiestLabel} meta={`${full(report.insights.busiest_bucket_pageviews)} views · {full(report.insights.avg_bucket_pageviews)} avg`} />
        </div>

        <div className="ag-grid kpis ag-mt-16">
          <KpiCard label="Pageviews" value={compact(report.kpis.pageviews)} hint={`${full(report.kpis.pageviews)} total`} icon="eye" color={COLORS.pageviews} soft="rgba(45,212,191,0.13)" glow="rgba(45,212,191,0.16)" delta={report.comparison.pageviews} spark={series.map((p) => p.pageviews)} />
          <KpiCard label="Unique visitors" value={compact(report.kpis.unique_visitors)} hint={`${full(report.kpis.new_visitors)} new · ${full(report.kpis.returning_visitors)} returning`} icon="users" color={COLORS.visitors} soft="rgba(96,165,250,0.13)" glow="rgba(96,165,250,0.16)" delta={report.comparison.unique_visitors} spark={series.map((p) => p.visitors)} />
          <KpiCard label="Sessions" value={compact(report.kpis.sessions)} hint={`${report.kpis.pages_per_session.toFixed(2)} pages / session`} icon="mouse" color={COLORS.sessions} soft="rgba(167,139,250,0.13)" glow="rgba(167,139,250,0.16)" delta={report.comparison.sessions} spark={series.map((p) => p.sessions)} />
          <KpiCard label="Bounce rate" value={percent(report.kpis.bounce_rate)} hint="Lower is better" icon="activity" color="#fbbf24" soft="rgba(251,191,36,0.13)" glow="rgba(251,191,36,0.14)" delta={report.comparison.bounce_rate} deltaSuffix="pp" positiveIsGood={false} spark={series.map((p) => p.bounce_rate)} />
          <KpiCard label="Avg. session" value={formatDuration(report.kpis.avg_session_seconds)} hint="Time on site" icon="clock" color="#fb7185" soft="rgba(251,113,133,0.13)" glow="rgba(251,113,133,0.14)" delta={report.comparison.avg_session_seconds} spark={series.map((p) => p.avg_session_seconds)} />
          <KpiCard label="Pages / session" value={report.kpis.pages_per_session.toFixed(2)} hint="Visit depth" icon="layers" color="#34d399" soft="rgba(52,211,153,0.13)" glow="rgba(52,211,153,0.14)" delta={report.comparison.pages_per_session} spark={series.map((p) => p.pages_per_session)} />
        </div>
      </section>

      <section id="traffic" className="ag-grid main ag-mt-20" style={{ scrollMarginTop: 78 }}>
        <TrafficOverviewCard report={report} rangeLabel={rangeLabel} visible={visible} onToggleMetric={toggleMetric} compare={compare} onToggleCompare={setCompare} />
        <TrafficSourcesCard report={report} />
      </section>

      <section id="audience" className="ag-grid audience ag-mt-20" style={{ scrollMarginTop: 78 }}>
        <AudienceCard title="Top countries" subtitle="Visitors by location" data={report.countries} getLabel={(r) => countryName(r.name)} icon="globe" countLabel={`${report.countries.length} regions`} emptyText="Location is resolved from the edge network on production." />
        <AudienceCard title="Browsers" subtitle="Visitor browser share" data={report.browsers} getLabel={(r) => r.name} icon="monitor" emptyText="Browser details are parsed from the visitor user agent." />
        <AudienceCard title="Operating systems" subtitle="Visitor platform share" data={report.os} getLabel={(r) => r.name} icon="layers" emptyText="Operating system details are parsed from the user agent." />
      </section>

      <section id="behaviour" className="ag-grid two ag-mt-20" style={{ scrollMarginTop: 78 }}>
        <HourlyActivityCard report={report} totalViews={totalViews} />
        <DeviceSplitCard report={report} />
      </section>

      <section className="ag-grid main ag-mt-20" style={{ scrollMarginTop: 78 }}>
        <TopPagesCard filteredPages={filteredPages} visiblePages={visiblePages} showAllPages={showAllPages} setShowAllPages={setShowAllPages} pageSearch={pageSearch} setPageSearch={setPageSearch} sort={sort} setSort={setSort} report={report} />
        <LiveActivityCard report={report} />
      </section>
    </>
  );
}

function TrafficOverviewCard({ report, rangeLabel, visible, onToggleMetric, compare, onToggleCompare }: {
  report: AnalyticsResponse; rangeLabel: string; visible: { pageviews: boolean; visitors: boolean; sessions: boolean };
  onToggleMetric: (metric: "pageviews" | "visitors" | "sessions") => void; compare: boolean; onToggleCompare: (v: boolean) => void;
}) {
  const interval = report.meta.interval;
  const totalViews = report.kpis.pageviews;
  const series = report.timeseries;

  return (
    <div className="ag-card">
      <div className="ag-card-head">
        <div><h3 className="ag-card-title">Traffic overview</h3><p className="ag-card-sub">{rangeLabel} · {interval === "hour" ? "hourly" : interval === "month" ? "monthly" : "daily"} breakdown</p></div>
        <div className="ag-card-actions">
          <div className="ag-toggle-group">
            <button type="button" className={`ag-toggle ${visible.pageviews ? "is-on" : ""}`} onClick={() => onToggleMetric("pageviews")}><i className="ag-dot" style={{ background: COLORS.pageviews }} />Views</button>
            <button type="button" className={`ag-toggle ${visible.visitors ? "is-on" : ""}`} onClick={() => onToggleMetric("visitors")}><i className="ag-dot" style={{ background: COLORS.visitors }} />Visitors</button>
            <button type="button" className={`ag-toggle ${visible.sessions ? "is-on" : ""}`} onClick={() => onToggleMetric("sessions")}><i className="ag-dot" style={{ background: COLORS.sessions }} />Sessions</button>
            <button type="button" className={`ag-toggle ${compare ? "is-on" : ""}`} onClick={() => onToggleCompare(!compare)}><i className="ag-dot" style={{ background: COLORS.previous }} />Compare</button>
          </div>
        </div>
      </div>
      <div className="ag-card-body">
        {totalViews === 0 ? (
          <EmptyState title="No traffic in this period" text="Try widening the date range or check that the analytics tracker is installed on the public pages." />
        ) : (
          <>
            <div className="ag-chart tall">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={series} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <defs><linearGradient id="agGradViews" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS.pageviews} stopOpacity={0.28} /><stop offset="100%" stopColor={COLORS.pageviews} stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="t" tickFormatter={(v: string) => formatTick(v, interval)} tick={{ fill: "var(--muted)", fontSize: 10.5 }} axisLine={false} tickLine={false} minTickGap={28} />
                  <YAxis tickFormatter={(v: number) => compact(v)} tick={{ fill: "var(--muted)", fontSize: 10.5 }} axisLine={false} tickLine={false} width={46} allowDecimals={false} />
                  <Tooltip cursor={{ stroke: "var(--line-9)", strokeDasharray: "4 4" }} content={(props: any) => <ChartTooltip {...props} interval={interval} />} />
                  {visible.pageviews && <Area type="monotone" dataKey="pageviews" name="Pageviews" stroke={COLORS.pageviews} strokeWidth={2.2} fill="url(#agGradViews)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />}
                  {visible.visitors && <Line type="monotone" dataKey="visitors" name="Visitors" stroke={COLORS.visitors} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />}
                  {visible.sessions && <Line type="monotone" dataKey="sessions" name="Sessions" stroke={COLORS.sessions} strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />}
                  {compare && <Line type="monotone" dataKey="prev_pageviews" name="Previous period" stroke={COLORS.previous} strokeWidth={1.4} strokeDasharray="3 5" dot={false} />}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="ag-legend ag-mt-16">
              <span className="ag-legend-item"><i className="ag-dot" style={{ background: COLORS.pageviews }} />Pageviews</span>
              <span className="ag-legend-item"><i className="ag-dot" style={{ background: COLORS.visitors }} />Unique visitors</span>
              <span className="ag-legend-item"><i className="ag-dot" style={{ background: COLORS.sessions }} />Sessions</span>
              {compare && <span className="ag-legend-item"><i className="ag-dot" style={{ background: COLORS.previous }} />Previous period</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TrafficSourcesCard({ report }: { report: AnalyticsResponse }) {
  return (
    <div className="ag-card">
      <div className="ag-card-head"><div><h3 className="ag-card-title">Traffic sources</h3><p className="ag-card-sub">Session acquisition</p></div></div>
      <div className="ag-card-body">
        {report.kpis.sessions === 0 ? (
          <EmptyState title="No sessions recorded" text="Traffic source attribution will appear as soon as visitors arrive." />
        ) : (
          <>
            <div className="ag-donut-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={report.sources} dataKey="sessions" nameKey="name" innerRadius={62} outerRadius={86} paddingAngle={3} cornerRadius={6} stroke="none">
                    {report.sources.map((row, i) => <Cell key={row.name} fill={PALETTE[i % PALETTE.length]} />)}
                  </Pie>
                  <Tooltip content={(props: any) => <PieTooltip {...props} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="ag-donut-center"><strong className="ag-num">{compact(report.kpis.sessions)}</strong><span>Sessions</span></div>
            </div>
            <div className="ag-src-list">
              {report.sources.map((row, i) => (
                <div className="ag-src-row" key={row.name}>
                  <span className="ag-src-name"><i className="ag-dot" style={{ background: PALETTE[i % PALETTE.length] }} /><span>{sourceHost(row.name)}</span></span>
                  <span className="ag-src-meta ag-num">{compact(row.sessions)}<em>{percent(row.share)}</em></span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function AudienceCard({ title, subtitle, data, getLabel, icon, countLabel, emptyText }: {
  title: string; subtitle: string; data: Row[]; getLabel: (r: Row) => string; icon: IconName; countLabel?: string; emptyText: string;
}) {
  return (
    <div className="ag-card">
      <div className="ag-card-head">
        <div><h3 className="ag-card-title">{title}</h3><p className="ag-card-sub">{subtitle}</p></div>
        {countLabel && <span className="ag-tag"><Icon name={icon} size={11} />{countLabel}</span>}
      </div>
      <div className="ag-card-body">
        {data.length === 0 ? (
          <EmptyState title={`No ${title.toLowerCase()} data`} text={emptyText} />
        ) : (
          <div className="ag-bars">
            {data.map((row, i) => (
              <div className="ag-bar-row" key={row.name}>
                <div className="ag-bar-head">
                  <span className="label"><i className="ag-dot" style={{ background: PALETTE[i % PALETTE.length] }} /><span>{getLabel(row)}</span></span>
                  <span className="value ag-num">{full(row.visitors)}<em>{percent(row.share)}</em></span>
                </div>
                <div className="ag-bar-track">
                  <div className="ag-bar-fill" style={{ width: `${Math.max(2, row.share)}%`, background: PALETTE[i % PALETTE.length] }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HourlyActivityCard({ report, totalViews }: { report: AnalyticsResponse; totalViews: number }) {
  return (
    <div className="ag-card">
      <div className="ag-card-head">
        <div><h3 className="ag-card-title">Activity by hour</h3><p className="ag-card-sub">Aggregated pageviews across the period</p></div>
        <span className="ag-legend"><span className="ag-legend-item"><i className="ag-dot" style={{ background: COLORS.pageviews }} />Views</span></span>
      </div>
      <div className="ag-card-body">
        {totalViews === 0 ? (
          <EmptyState title="No hourly activity" text="Hourly distribution will appear once visitors are tracked." />
        ) : (
          <div className="ag-chart short">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.hourly} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                <defs><linearGradient id="agHourBars" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS.pageviews} stopOpacity={0.95} /><stop offset="100%" stopColor={COLORS.pageviews} stopOpacity={0.35} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                <XAxis dataKey="hour" tickFormatter={(v: number) => `${String(v).padStart(2, "0")}:00`} tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} interval={2} />
                <YAxis tickFormatter={(v: number) => compact(v)} tick={{ fill: "var(--muted)", fontSize: 10.5 }} axisLine={false} tickLine={false} width={42} allowDecimals={false} />
                <Tooltip cursor={{ fill: "rgba(148,163,184,0.08)" }} content={(props: any) => <HourTooltip {...props} />} />
                <Bar dataKey="pageviews" name="Pageviews" fill="url(#agHourBars)" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

function DeviceSplitCard({ report }: { report: AnalyticsResponse }) {
  return (
    <div className="ag-card">
      <div className="ag-card-head"><div><h3 className="ag-card-title">Device split</h3><p className="ag-card-sub">Visitors by device type</p></div></div>
      <div className="ag-card-body">
        {report.devices.length === 0 ? (
          <EmptyState title="No device data" text="Device classification is derived from the visitor user agent." />
        ) : (
          <div className="ag-grid two" style={{ gap: 12, alignItems: "center" }}>
            <div className="ag-donut-wrap" style={{ height: 196 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={report.devices} dataKey="visitors" nameKey="name" innerRadius={54} outerRadius={76} paddingAngle={3} cornerRadius={6} stroke="none">
                    {report.devices.map((row, i) => <Cell key={row.name} fill={PALETTE[i % PALETTE.length]} />)}
                  </Pie>
                  <Tooltip content={(props: any) => <PieTooltip {...props} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="ag-donut-center"><strong className="ag-num">{compact(report.kpis.unique_visitors)}</strong><span>Visitors</span></div>
            </div>
            <div className="ag-bars">
              {report.devices.map((row, i) => (
                <div className="ag-bar-row" key={row.name}>
                  <div className="ag-bar-head">
                    <span className="label"><i className="ag-dot" style={{ background: PALETTE[i % PALETTE.length] }} /><span>{row.name}</span></span>
                    <span className="value ag-num">{percent(row.share)}</span>
                  </div>
                  <div className="ag-bar-track">
                    <div className="ag-bar-fill" style={{ width: `${Math.max(2, row.share)}%`, background: PALETTE[i % PALETTE.length] }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TopPagesCard({ filteredPages, visiblePages, showAllPages, setShowAllPages, pageSearch, setPageSearch, sort, setSort, report }: {
  filteredPages: PageRow[]; visiblePages: PageRow[]; showAllPages: boolean; setShowAllPages: React.Dispatch<React.SetStateAction<boolean>>;
  pageSearch: string; setPageSearch: (v: string) => void; sort: { key: PageSortKey; dir: "asc" | "desc" }; setSort: React.Dispatch<React.SetStateAction<{ key: PageSortKey; dir: "asc" | "desc" }>>;
  report: AnalyticsResponse;
}) {
  const toggleSort = (key: PageSortKey) => setSort((c: { key: PageSortKey; dir: "asc" | "desc" }) => c.key === key ? ({ key, dir: c.dir === "asc" ? "desc" : "asc" } as { key: PageSortKey; dir: "asc" | "desc" }) : ({ key, dir: key === "path" ? "asc" : "desc" } as { key: PageSortKey; dir: "asc" | "desc" }));

  return (
    <div className="ag-card" id="content" style={{ scrollMarginTop: 78 }}>
      <div className="ag-card-head">
        <div><h3 className="ag-card-title">Top pages</h3><p className="ag-card-sub">{filteredPages.length} pages · click a column to sort</p></div>
        <div className="ag-card-actions">
          <label className="ag-search"><Icon name="search" size={14} /><input type="search" value={pageSearch} onChange={(e) => setPageSearch(e.target.value)} placeholder="Filter pages…" aria-label="Filter pages" /></label>
        </div>
      </div>
      <div className="ag-card-body flush">
        {report.top_pages.length === 0 ? (
          <EmptyState title="No page data" text="Page-level performance will appear after the first visit." />
        ) : visiblePages.length === 0 ? (
          <EmptyState title="No matching pages" text="Try a different search term or clear the filter." />
        ) : (
          <>
            <div className="ag-table-wrap">
              <table className="ag-table">
                <thead>
                  <tr>
                    <th style={{ width: 46 }}>#</th>
                    <th><button type="button" className={`ag-sort ${sort.key === "path" ? "is-active" : ""}`} onClick={() => toggleSort("path")}>Page<Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={11} /></button></th>
                    <th className="num"><button type="button" className={`ag-sort ${sort.key === "pageviews" ? "is-active" : ""}`} onClick={() => toggleSort("pageviews")}>Views<Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={11} /></button></th>
                    <th className="num"><button type="button" className={`ag-sort ${sort.key === "visitors" ? "is-active" : ""}`} onClick={() => toggleSort("visitors")}>Visitors<Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={11} /></button></th>
                    <th className="num"><button type="button" className={`ag-sort ${sort.key === "sessions" ? "is-active" : ""}`} onClick={() => toggleSort("sessions")}>Sessions<Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={11} /></button></th>
                    <th className="num"><button type="button" className={`ag-sort ${sort.key === "bounce_rate" ? "is-active" : ""}`} onClick={() => toggleSort("bounce_rate")}>Bounce<Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={11} /></button></th>
                    <th><button type="button" className={`ag-sort ${sort.key === "share" ? "is-active" : ""}`} onClick={() => toggleSort("share")}>Share<Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={11} /></button></th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePages.map((row, i) => (
                    <tr key={row.path}>
                      <td><span className={`ag-rank ${i < 3 ? "is-top" : ""}`}>{i + 1}</span></td>
                      <td><span className="ag-path" title={row.path}>{row.path}</span></td>
                      <td className="num ag-num">{full(row.pageviews)}</td>
                      <td className="num ag-num">{full(row.visitors)}</td>
                      <td className="num ag-num">{full(row.sessions)}</td>
                      <td className="num ag-num">{percent(row.bounce_rate)}</td>
                      <td><span className="ag-share"><span className="ag-share-track"><span className="ag-share-fill" style={{ width: `${Math.max(2, row.share)}%` }} /></span><em>{percent(row.share)}</em></span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredPages.length > 10 && (
              <div style={{ padding: "12px 19px", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "center" }}>
                <button type="button" className="ag-btn" onClick={() => setShowAllPages((v) => !v)}>
                  {showAllPages ? "Show top 10" : `Show all ${filteredPages.length} pages`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function LiveActivityCard({ report }: { report: AnalyticsResponse }) {
  return (
    <div className="ag-card" id="live" style={{ scrollMarginTop: 78 }}>
      <div className="ag-card-head">
        <div><h3 className="ag-card-title">Recent activity</h3><p className="ag-card-sub">Latest pageviews in the period</p></div>
        <span className="ag-live-pill" style={{ background: "var(--success-soft)", color: "var(--success-2)", borderColor: "var(--soft-line)" }}><span className="ag-pulse" />{full(report.meta.live_visitors)} online</span>
      </div>
      <div className="ag-card-body">
        {report.recent.length === 0 ? (
          <EmptyState title="No recent activity" text="New pageviews will stream into this panel in real time." />
        ) : (
          <div className="ag-recent">
            {report.recent.slice(0, 10).map((row) => (
              <div className="ag-recent-row" key={`${row.sessionId}-${row.visitedAt}`}>
                <span className="ag-recent-time ag-num">{timeAgo(row.visitedAt)}</span>
                <span className="ag-recent-main">
                  <span className="ag-path" title={row.path}>{row.path}</span>
                  <span className="ag-recent-source">{row.source}{row.country ? ` · ${countryName(row.country)}` : ""}</span>
                </span>
                <span className="ag-recent-side"><span className="ag-tag">{row.device}</span></span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HourTooltip({ active, payload, label }: { active?: boolean; payload?: Array<Record<string, unknown>>; label?: number }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as { pageviews: number; visitors: number };
  return (
    <div className="ag-tooltip">
      <div className="ag-tooltip-title">{String(label ?? 0).padStart(2, "0")}:00 – {String(((Number(label) || 0) + 1) % 24).padStart(2, "0")}:00</div>
      <div className="ag-tooltip-row"><span><i className="ag-dot" style={{ background: COLORS.pageviews }} />Pageviews</span><b>{full(point.pageviews)}</b></div>
      <div className="ag-tooltip-row"><span><i className="ag-dot" style={{ background: COLORS.visitors }} />Visitors</span><b>{full(point.visitors)}</b></div>
    </div>
  );
}

/* ---------- Content Management Components ---------- */

function ContentTab() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    api("/admin/settings").then((d) => { const m: Record<string, string> = {}; (d.settings || []).forEach((r: any) => m[r.key] = r.value); setSettings(m); }).catch(() => showToast("Failed to load settings", "err"));
  }, [showToast]);

  const handleSave = async () => {
    setSaving(true);
    const inputs = document.querySelectorAll<HTMLInputElement>("#content-fields input[data-k], #content-fields textarea[data-k]");
    try {
      await Promise.all(Array.from(inputs).map((inp) => api("/admin/settings", { method: "POST", body: { key: inp.dataset.k, value: inp.value, group: "contact", isSecret: false } })));
      showToast("Saved. The site now shows the new values.", "ok");
      setSaved(true); setTimeout(() => setSaved(false), 2000);
    } catch { showToast("Save failed", "err"); }
    finally { setSaving(false); }
  };

  const localeFields = CONTENT_FIELDS.filter((f) => f.locales);
  const singleFields = CONTENT_FIELDS.filter((f) => !f.locales);

  return (
    <div className="ag-page" id="content-fields">
      <div className="ag-stat-row three">
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon"><Icon name="edit" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Editable fields</div><div className="ag-mini-stat-value">{CONTENT_FIELDS.length}</div><div className="ag-mini-stat-meta">Contact & page copy</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon blue"><Icon name="globe" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Languages</div><div className="ag-mini-stat-value">{LOCALES.length}</div><div className="ag-mini-stat-meta">EN · DE · FA · AR</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon green"><Icon name="check" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Status</div><div className="ag-mini-stat-value" style={{ fontSize: 18 }}>{saved ? "Saved" : "Ready"}</div><div className="ag-mini-stat-meta">{saved ? "Changes are live" : "Edit and save to publish"}</div></div>
        </div>
      </div>

      <div className="ag-card">
        <div className="ag-card-head">
          <div><h3 className="ag-card-title">Contact details</h3><p className="ag-card-sub">Global values shown across the website.</p></div>
          <span className="ag-pill info"><Icon name="layers" size={11} />Global</span>
        </div>
        <div className="ag-card-body">
          <div className="ag-form-grid">
            {singleFields.map((f) => (
              <label key={f.key} className="ag-field">
                <span>{f.label}</span>
                <input data-k={f.key} defaultValue={settings[f.key] || ""} placeholder={f.placeholder} />
              </label>
            ))}
          </div>
        </div>
      </div>

      {localeFields.map((f) => (
        <div key={f.key} className="ag-card">
          <div className="ag-card-head">
            <div><h3 className="ag-card-title">{f.label}</h3><p className="ag-card-sub">Localized value per language. Visitors see the version matching their locale.</p></div>
            <span className="ag-pill muted"><Icon name="globe" size={11} />{LOCALES.length} locales</span>
          </div>
          <div className="ag-card-body">
            <div className="ag-form-grid four">
              {LOCALES.map((lc) => {
                const k = `${f.key}_${lc.code}`;
                return (
                  <label key={k} className="ag-field">
                    <span>{lc.code.toUpperCase()} · {lc.label}</span>
                    <input data-k={k} defaultValue={settings[k] || ""} placeholder={f.placeholder} dir={lc.code === "fa" || lc.code === "ar" ? "rtl" : undefined} />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      ))}

      <div className="ag-card">
        <div className="ag-card-body" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div className="ag-section-title">Publish changes</div>
            <p className="ag-section-desc">Saves all fields above and updates the live site immediately.</p>
          </div>
          <button className="ag-btn is-primary" id="save-content" onClick={handleSave} disabled={saving}>
            <Icon name="check" size={15} />{saving ? "Saving…" : saved ? "Saved" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

function MessagesTab() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [q, setQ] = useState("");
  const { showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api("/admin/contact-messages?take=100");
      setMessages(d.messages || []);
    } catch { showToast("Failed to load messages", "err"); }
    finally { setLoading(false); }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const markRead = async (id: string) => {
    try { await api("/admin/contact-messages", { method: "PATCH", body: { id, isRead: true } }); load(); } catch { showToast("Update failed", "err"); }
  };
  const del = async (id: string) => {
    if (!confirm("Delete this message?")) return;
    try { await api("/admin/contact-messages?id=" + encodeURIComponent(id), { method: "DELETE" }); load(); showToast("Message deleted.", "ok"); } catch { showToast("Delete failed", "err"); }
  };

  const unread = messages.filter((m) => !m.isRead).length;
  const filtered = messages.filter((m) => {
    if (filter === "unread" && m.isRead) return false;
    if (filter === "read" && !m.isRead) return false;
    if (q) {
      const s = q.toLowerCase();
      if (!(`${m.name} ${m.email} ${m.subject || ""} ${m.message}`).toLowerCase().includes(s)) return false;
    }
    return true;
  });

  return (
    <div className="ag-page">
      <div className="ag-stat-row three">
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon blue"><Icon name="message" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Total messages</div><div className="ag-mini-stat-value">{messages.length}</div><div className="ag-mini-stat-meta">All contact submissions</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon amber"><Icon name="zap" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Unread</div><div className="ag-mini-stat-value">{unread}</div><div className="ag-mini-stat-meta">Need your attention</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon green"><Icon name="check" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Read</div><div className="ag-mini-stat-value">{messages.length - unread}</div><div className="ag-mini-stat-meta">Handled</div></div>
        </div>
      </div>

      <div className="ag-card">
        <div className="ag-card-head">
          <div><h3 className="ag-card-title">Inbox</h3><p className="ag-card-sub">Messages sent from the website contact form.</p></div>
          <div className="ag-card-actions">
            <label className="ag-search"><Icon name="search" size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search messages…" /></label>
            <button type="button" className="ag-btn is-icon" title="Refresh" onClick={load} disabled={loading}><Icon name="refresh" size={15} className={loading ? "ag-spin" : undefined} /></button>
          </div>
        </div>
        <div className="ag-card-body" style={{ paddingBottom: 12 }}>
          <div className="ag-toolbar">
            <div className="ag-toolbar-left">
              {(["all","unread","read"] as const).map((f) => (
                <button key={f} type="button" className={`ag-btn sm ${filter === f ? "is-primary" : "ghost"}`} onClick={() => setFilter(f)} style={filter === f ? { height: 32, padding: "0 12px" } : { height: 32, padding: "0 12px" }}>
                  {f === "all" ? `All (${messages.length})` : f === "unread" ? `Unread (${unread})` : `Read (${messages.length - unread})`}
                </button>
              ))}
            </div>
            <div className="ag-toolbar-right"><span className="ag-pill muted">{filtered.length} shown</span></div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="ag-empty">Loading messages…</div>
      ) : filtered.length === 0 ? (
        <div className="ag-empty">{messages.length === 0 ? "No messages yet. New contact-form submissions will appear here." : "No messages match this filter."}</div>
      ) : (
        <div className="ag-list">
          {filtered.map((m) => (
            <div key={m.id} className={`ag-item-card ${m.isRead ? "" : "unread"}`}>
              <div className="ag-item-top">
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <h4 className="ag-item-title">{m.name}</h4>
                    {!m.isRead && <span className="ag-badge blue">Unread</span>}
                  </div>
                  <div className="ag-item-sub">
                    <a href={`mailto:${m.email}`}>{m.email}</a>
                    {m.subject && <><span style={{ color: "var(--line-strong)" }}>·</span><span style={{ color: "var(--text-2)", fontWeight: 600 }}>{m.subject}</span></>}
                  </div>
                </div>
                <div className="ag-item-meta">{new Date(m.createdAt).toLocaleString()}</div>
              </div>
              <div className="ag-item-body">{m.message}</div>
              <div className="ag-item-actions">
                <a className="ag-btn sm" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + (m.subject || "Your message"))}`}><Icon name="send" size={13} />Reply</a>
                {!m.isRead && <button className="ag-btn sm ghost" onClick={() => markRead(m.id)}><Icon name="check" size={13} />Mark as read</button>}
                <button className="ag-btn sm danger" onClick={() => del(m.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BookingsTab() {
  const [config, setConfig] = useState<BookingConfig>({ booking_tz: "", booking_duration_min: "", booking_max_days_ahead: "", booking_weekdays: "", booking_ranges: "", booking_owner_email: "" });
  const [slots, setSlots] = useState<BookingSlot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slotFilter, setSlotFilter] = useState<"all" | "available" | "booked" | "blocked">("all");
  const { showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api("/admin/bookings");
      const cfg: Record<string, string> = {};
      (d.configKeys || []).forEach((k: any) => cfg[k.key] = k.value);
      setConfig(cfg as BookingConfig);
      setSlots(d.slots || []);
      setBookings(d.bookings || []);
    } catch { showToast("Failed to load bookings", "err"); }
    finally { setLoading(false); }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const saveConfig = async () => {
    setSaving(true);
    try {
      await api("/admin/bookings", { method: "POST", body: config });
      showToast("Config saved. Slots regenerated.", "ok");
      load();
    } catch { showToast("Save failed", "err"); }
    finally { setSaving(false); }
  };

  const updateSlot = async (id: string, status: "available" | "blocked") => {
    try { await api("/admin/bookings", { method: "PATCH", body: { id, status } }); load(); } catch { showToast("Failed", "err"); }
  };
  const delSlot = async (id: string) => {
    if (!confirm("Delete this slot?")) return;
    try { await api("/admin/bookings?id=" + encodeURIComponent(id), { method: "DELETE" }); load(); showToast("Slot deleted.", "ok"); } catch { showToast("Failed", "err"); }
  };

  const available = slots.filter((s) => s.status === "available").length;
  const booked = slots.filter((s) => s.status === "booked").length;
  const blocked = slots.filter((s) => s.status === "blocked").length;
  const filteredSlots = slots.filter((s) => slotFilter === "all" ? true : s.status === slotFilter);

  return (
    <div className="ag-page">
      <div className="ag-stat-row">
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon blue"><Icon name="calendar" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Total slots</div><div className="ag-mini-stat-value">{slots.length}</div><div className="ag-mini-stat-meta">In current window</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon green"><Icon name="check" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Available</div><div className="ag-mini-stat-value">{available}</div><div className="ag-mini-stat-meta">Open for booking</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon amber"><Icon name="book" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Booked</div><div className="ag-mini-stat-value">{booked}</div><div className="ag-mini-stat-meta">Confirmed meetings</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon rose"><Icon name="clock" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Blocked</div><div className="ag-mini-stat-value">{blocked}</div><div className="ag-mini-stat-meta">Manually disabled</div></div>
        </div>
      </div>

      <div className="ag-card">
        <div className="ag-card-head">
          <div><h3 className="ag-card-title">Working hours & availability</h3><p className="ag-card-sub">Configure when visitors can book meetings. Saving regenerates open slots.</p></div>
          <span className="ag-pill info"><Icon name="clock" size={11} />Scheduler</span>
        </div>
        <div className="ag-card-body">
          <div className="ag-form-grid three">
            <label className="ag-field"><span>Timezone</span><input className="mono" data-k="booking_tz" value={config.booking_tz} placeholder="Asia/Tehran" onChange={(e) => setConfig({...config, booking_tz: e.target.value})} /></label>
            <label className="ag-field"><span>Duration (minutes)</span><input className="mono" data-k="booking_duration_min" type="number" min="15" step="15" value={config.booking_duration_min} onChange={(e) => setConfig({...config, booking_duration_min: e.target.value})} /></label>
            <label className="ag-field"><span>Max days ahead</span><input className="mono" data-k="booking_max_days_ahead" type="number" min="1" max="365" value={config.booking_max_days_ahead} onChange={(e) => setConfig({...config, booking_max_days_ahead: e.target.value})} /></label>
            <label className="ag-field"><span>Working days</span><input className="mono" data-k="booking_weekdays" value={config.booking_weekdays} placeholder="1,2,3,4,5" onChange={(e) => setConfig({...config, booking_weekdays: e.target.value})} /><span className="ag-field-hint">0=Sun … 6=Sat, comma separated</span></label>
            <label className="ag-field"><span>Time ranges</span><input className="mono" data-k="booking_ranges" value={config.booking_ranges} placeholder="9-12;13-17" onChange={(e) => setConfig({...config, booking_ranges: e.target.value})} /><span className="ag-field-hint">Format: HH-HH;HH-HH</span></label>
            <label className="ag-field"><span>Owner email (calendar invite)</span><input className="mono" data-k="booking_owner_email" value={config.booking_owner_email} placeholder="hello@amatisberry.ir" onChange={(e) => setConfig({...config, booking_owner_email: e.target.value})} /></label>
          </div>
          <div style={{ marginTop: 16, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button className="ag-btn is-primary" id="bk-save-config" onClick={saveConfig} disabled={saving}><Icon name="check" size={15} />{saving ? "Saving…" : "Save & generate slots"}</button>
            <span className="ag-field-hint">Booked slots are preserved when regenerating.</span>
          </div>
        </div>
      </div>

      <div className="ag-card">
        <div className="ag-card-head">
          <div><h3 className="ag-card-title">Time slots</h3><p className="ag-card-sub">Each slot is a bookable window. Block or delete slots you don’t want offered.</p></div>
          <div className="ag-card-actions">
            <button type="button" className="ag-btn is-icon" title="Refresh" onClick={load} disabled={loading}><Icon name="refresh" size={15} className={loading ? "ag-spin" : undefined} /></button>
          </div>
        </div>
        <div className="ag-card-body" style={{ paddingBottom: 12 }}>
          <div className="ag-toolbar">
            <div className="ag-toolbar-left">
              {(["all","available","booked","blocked"] as const).map((f) => {
                const count = f === "all" ? slots.length : f === "available" ? available : f === "booked" ? booked : blocked;
                const label = f.charAt(0).toUpperCase() + f.slice(1);
                return <button key={f} type="button" className={`ag-btn sm ${slotFilter === f ? "is-primary" : "ghost"}`} onClick={() => setSlotFilter(f)} style={{ height: 32, padding: "0 12px" }}>{label} ({count})</button>;
              })}
            </div>
            <span className="ag-pill muted">{filteredSlots.length} shown</span>
          </div>
        </div>
        <div className="ag-card-body" style={{ paddingTop: 4 }}>
          {loading ? <div className="ag-empty">Loading slots…</div>
            : filteredSlots.length === 0 ? <div className="ag-empty">{slots.length === 0 ? "No slots generated yet — save the config to create them." : "No slots match this filter."}</div>
            : (
              <div className="ag-slot-grid">
                {filteredSlots.map((s) => (
                  <div key={s.id} className={`ag-slot-card ${s.status === "booked" ? "is-booked" : s.status === "blocked" ? "is-blocked" : ""}`}>
                    <div className="ag-slot-top">
                      <div>
                        <div className="ag-slot-date">{s.date}</div>
                        <div className="ag-slot-time">{s.time}</div>
                      </div>
                      <span className={`ag-badge ${s.status === "booked" ? "blue" : s.status === "blocked" ? "gray" : "green"}`}>{s.status}</span>
                    </div>
                    <div className="ag-slot-who">{s.bookedName ? <>{s.bookedName} <span style={{ color: "var(--muted)" }}>· {s.bookedEmail}</span></> : s.status === "booked" ? <span style={{ color: "var(--muted)" }}>Booked (unlinked)</span> : <span style={{ color: "var(--muted)" }}>No booking</span>}</div>
                    <div className="ag-slot-actions">
                      {s.status === "booked" ? (
                        !(s.bookedName || s.bookedEmail) && <button className="ag-btn sm ghost" onClick={() => updateSlot(s.id, "available")}>Unblock</button>
                      ) : s.status === "available" ? (
                        <>
                          <button className="ag-btn sm ghost" onClick={() => updateSlot(s.id, "blocked")}>Block</button>
                          <button className="ag-btn sm danger" onClick={() => delSlot(s.id)}>Delete</button>
                        </>
                      ) : (
                        <>
                          <button className="ag-btn sm ghost" onClick={() => updateSlot(s.id, "available")}>Unblock</button>
                          <button className="ag-btn sm danger" onClick={() => delSlot(s.id)}>Delete</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>
      </div>

      <div className="ag-card">
        <div className="ag-card-head">
          <div><h3 className="ag-card-title">Confirmed bookings</h3><p className="ag-card-sub">People who booked a meeting through the site.</p></div>
          <span className="ag-pill muted">{bookings.length} total</span>
        </div>
        <div className="ag-card-body">
          {loading ? <div className="ag-empty">Loading…</div> : bookings.length === 0 ? <div className="ag-empty">No bookings yet.</div> : (
            <div className="ag-list">
              {bookings.map((b) => (
                <div key={b.id} className="ag-item-card">
                  <div className="ag-item-top">
                    <div>
                      <h4 className="ag-item-title">{b.name}</h4>
                      <div className="ag-item-sub"><a href={`mailto:${b.email}`}>{b.email}</a></div>
                    </div>
                    <div className="ag-item-meta">{new Date(b.createdAt).toLocaleString()}</div>
                  </div>
                  <div className="ag-item-body" style={{ whiteSpace: "normal" }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span className="ag-pill info" style={{ textTransform: "none", letterSpacing: 0 }}>Meet link</span>
                      <a href={b.meetLink} target="_blank" rel="noreferrer" style={{ color: "var(--ag-blue)", wordBreak: "break-all" }}>{b.meetLink}</a>
                    </div>
                    {b.notes && <div style={{ marginTop: 10, color: "var(--text-2)" }}><strong style={{ color: "var(--muted)", fontSize: 11, textTransform: "uppercase", letterSpacing: ".06em" }}>Notes</strong><div style={{ marginTop: 4 }}>{b.notes}</div></div>}
                  </div>
                  <div className="ag-item-actions">
                    <a className="ag-btn sm" href={`mailto:${b.email}?subject=${encodeURIComponent("Your meeting with AmatisBerry")}`}><Icon name="send" size={13} />Email</a>
                    <a className="ag-btn sm ghost" href={b.meetLink} target="_blank" rel="noreferrer"><Icon name="globe" size={13} />Open link</a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmailTab() {
  const [emailSettings, setEmailSettings] = useState<Record<string, string>>({});
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [testSending, setTestSending] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeFrom, setComposeFrom] = useState("info@amatisberry.ir");
  const [composeFromCustom, setComposeFromCustom] = useState("");
  const [composeFromIsCustom, setComposeFromIsCustom] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    api("/admin/settings").then((d) => {
      const m: Record<string, string> = {};
      (d.settings || []).forEach((r: any) => m[r.key] = r.value);
      setEmailSettings(m);
      setSmtpSecure(m.smtp_secure === "true");
    }).catch(() => showToast("Failed to load settings", "err"));
  }, [showToast]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const calls = EMAIL_KEYS.map((f) => {
        const val = emailSettings[f.key] || "";
        if (f.secret && (!val || val === MASKED)) return null;
        return api("/admin/settings", { method: "POST", body: { key: f.key, value: val, group: "email", isSecret: !!f.secret } });
      }).filter(Boolean);
      calls.push(api("/admin/settings", { method: "POST", body: { key: "smtp_secure", value: smtpSecure ? "true" : "false", group: "email", isSecret: false } }));
      await Promise.all(calls);
      showToast("Email settings saved.", "ok");
    } catch { showToast("Save failed", "err"); }
    finally { setSaving(false); }
  };

  const handleTest = async () => {
    setTestSending(true);
    try { const d = await api("/admin/test-email", { method: "POST", body: {} }); showToast("Sent to " + d.to, "ok"); } catch (err: any) { showToast("Send failed: " + (err.json?.detail || err.message), "err"); }
    finally { setTestSending(false); }
  };

  const handleSend = async () => {
    setSending(true);
    const from = composeFromIsCustom ? composeFromCustom : composeFrom;
    try { const d = await api("/admin/send-message", { method: "POST", body: { to: composeTo, subject: composeSubject, body: composeBody, from } }); showToast("Sent to " + d.to, "ok"); setComposeTo(""); setComposeSubject(""); setComposeBody(""); } catch (err: any) { showToast("Send failed: " + (err.json?.detail || err.message), "err"); }
    finally { setSending(false); }
  };

  const provider = (emailSettings.resend_api_key && emailSettings.resend_api_key !== MASKED) ? "Resend" : (emailSettings.smtp_host ? "SMTP" : "Not configured");
  const fromValue = composeFromIsCustom ? "custom" : composeFrom;

  return (
    <div className="ag-page">
      <div className="ag-stat-row three">
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon blue"><Icon name="send" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Provider</div><div className="ag-mini-stat-value" style={{ fontSize: 20 }}>{provider}</div><div className="ag-mini-stat-meta">Resend preferred, SMTP fallback</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon green"><Icon name="check" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">From address</div><div className="ag-mini-stat-value" style={{ fontSize: 16, wordBreak: "break-word" }}>{emailSettings.mail_from || "—"}</div><div className="ag-mini-stat-meta">Must be verified in Resend</div></div>
        </div>
        <div className="ag-mini-stat">
          <div className="ag-mini-stat-icon amber"><Icon name="clock" size={18} /></div>
          <div className="ag-mini-stat-body"><div className="ag-mini-stat-label">Security</div><div className="ag-mini-stat-value" style={{ fontSize: 18 }}>{smtpSecure ? "SSL/TLS" : "STARTTLS / Auto"}</div><div className="ag-mini-stat-meta">SMTP transport mode</div></div>
        </div>
      </div>

      <div className="ag-card">
        <div className="ag-card-head">
          <div><h3 className="ag-card-title">Delivery settings</h3><p className="ag-card-sub">Configure Resend or SMTP for contact notifications and manual replies.</p></div>
          <span className={`ag-pill ${provider === "Not configured" ? "warn" : "ok"}`}>{provider === "Not configured" ? "Action needed" : "Configured"}</span>
        </div>
        <div className="ag-card-body">
          <div className="ag-form-grid three" id="email-fields">
            {EMAIL_KEYS.map((f) => {
              const val = f.secret ? (emailSettings[f.key] === MASKED ? "" : (emailSettings[f.key] || "")) : (emailSettings[f.key] || "");
              return (
                <label key={f.key} className="ag-field">
                  <span>{f.label}</span>
                  <input className="mono" type={f.secret ? "password" : "text"} value={val} onChange={(e) => setEmailSettings({ ...emailSettings, [f.key]: e.target.value })} placeholder={f.secret && emailSettings[f.key] === MASKED ? "•••••••• (saved)" : f.ph} />
                </label>
              );
            })}
          </div>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 10, marginTop: 16, fontSize: 13, color: "var(--text-2)", cursor: "pointer" }}>
            <input type="checkbox" checked={smtpSecure} onChange={(e) => setSmtpSecure(e.target.checked)} />
            <span>Use SSL/TLS connection (usually port 465)</span>
          </label>
          <div className="ag-note" style={{ marginTop: 16 }}>
            Resend (API key) is used first, SMTP as fallback. The From address must be a verified sender in Resend. <code style={{ fontFamily: "ui-monospace, monospace" }}>onboarding@resend.dev</code> works only for the account-owner email.
          </div>
          <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="ag-btn is-primary" id="save-email" onClick={handleSave} disabled={saving}><Icon name="check" size={15} />{saving ? "Saving…" : "Save email settings"}</button>
            <button className="ag-btn" id="btn-test" onClick={handleTest} disabled={testSending}><Icon name="send" size={15} />{testSending ? "Sending…" : "Send test email"}</button>
          </div>
        </div>
      </div>

      <div className="ag-card">
        <div className="ag-card-head">
          <div><h3 className="ag-card-title">Compose message</h3><p className="ag-card-sub">Send a manual email or reply to a contact message.</p></div>
          <span className="ag-pill muted"><Icon name="edit" size={11} />Manual send</span>
        </div>
        <div className="ag-card-body">
          <div className="ag-form-grid">
            <label className="ag-field"><span>To</span><input className="mono" placeholder="user@example.com" value={composeTo} onChange={(e) => setComposeTo(e.target.value)} /></label>
            <label className="ag-field"><span>Subject</span><input placeholder="Hello" value={composeSubject} onChange={(e) => setComposeSubject(e.target.value)} /></label>
            <label className="ag-field">
              <span>From</span>
              <select value={fromValue} onChange={(e) => { if (e.target.value === "custom") { setComposeFromIsCustom(true); } else { setComposeFromIsCustom(false); setComposeFrom(e.target.value); } }}>
                <option value="info@amatisberry.ir">info@amatisberry.ir</option>
                <option value="admin@amatisberry.ir">admin@amatisberry.ir</option>
                <option value="noreply@amatisberry.ir">noreply@amatisberry.ir</option>
                <option value="custom">Custom…</option>
              </select>
            </label>
            {composeFromIsCustom ? (
              <label className="ag-field"><span>Custom from address</span><input className="mono" placeholder="sender@amatisberry.ir" value={composeFromCustom} onChange={(e) => setComposeFromCustom(e.target.value)} /></label>
            ) : <div />}
          </div>
          <label className="ag-field" style={{ marginTop: 14 }}>
            <span>Message</span>
            <textarea rows={8} value={composeBody} onChange={(e) => setComposeBody(e.target.value)} placeholder="Write your message…" />
          </label>
          <div style={{ marginTop: 16, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button className="ag-btn is-primary" onClick={handleSend} disabled={sending}><Icon name="send" size={15} />{sending ? "Sending…" : "Send email"}</button>
            <span className="ag-field-hint">Sends immediately using the configured provider.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Toast System ---------- */

function useToast() {
  const showToast = useCallback((text: string, kind?: "ok" | "err") => {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = `toast show${kind === "ok" ? " ok" : kind === "err" ? " err" : ""}`;
    el.style.minWidth = "280px";
    el.style.maxWidth = "480px";
    el.textContent = text;
    root.appendChild(el);
    setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 200); }, 4200);
  }, []);
  return { showToast };
}

function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div id="toast-root" style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", zIndex: 50, display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }} />
    </>
  );
}

/* ---------- Sidebar ---------- */

function Sidebar({
  mainTab, onMainTab, activeSection, onNavigate, online,
}: {
  mainTab: string; onMainTab: (id: "analytics" | "content" | "messages" | "bookings" | "email") => void;
  activeSection: string; onNavigate: (id: string) => void; online: number;
}) {
  return (
    <aside className="ag-sidebar">
      <div className="ag-brand"><span className="ag-brand-badge">AB</span><span className="ag-brand-text"><strong>AmatisBerry</strong><span>Admin panel</span></span></div>
      <nav className="ag-nav" aria-label="Main sections">
        <div className="ag-nav-label">Workspace</div>
        {MAIN_TABS.map((item) => (
          <a key={item.id} href="#" className={`ag-nav-link ${mainTab === item.id ? "is-active" : ""}`} onClick={(e) => { e.preventDefault(); onMainTab(item.id as any); }}>
            <Icon name={item.icon} size={16} />{item.label}
          </a>
        ))}
        {mainTab === "analytics" && (
          <>
            <div className="ag-nav-label" style={{ marginTop: 14 }}>Report</div>
            {NAV_ITEMS.map((item) => (
              <a key={item.id} href="#" className={`ag-nav-link ${activeSection === item.id ? "is-active" : ""}`} onClick={(e) => { e.preventDefault(); onNavigate(item.id); }}>
                <Icon name={item.icon} size={16} />{item.label}
              </a>
            ))}
          </>
        )}
      </nav>
      <div className="ag-sidebar-footer">
        <div className="ag-sidebar-meta"><span>Data source</span><span>Self-hosted</span></div>
        <div className="ag-sidebar-meta"><span className="ag-live-pill"><span className="ag-pulse" />Live</span><span className="ag-num">{full(online)} online</span></div>
      </div>
    </aside>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading analytics">
      <div className="ag-insights">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="ag-skeleton" style={{ height: 82 }} />)}</div>
      <div className="ag-grid kpis ag-mt-16">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="ag-skeleton ag-skel-card" />)}</div>
      <div className="ag-grid main ag-mt-20"><div className="ag-skeleton ag-skel-chart" /><div className="ag-skeleton ag-skel-chart" /></div>
      <div className="ag-grid audience ag-mt-20">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="ag-skeleton ag-skel-chart" />)}</div>
    </div>
  );
}

/* ---------- Main Admin Page ---------- */

export default function AdminPage() {
  const [mainTab, setMainTab] = useState<"analytics" | "content" | "messages" | "bookings" | "email">("analytics");
  const [analyticsSection, setAnalyticsSection] = useState("overview");

  // Analytics state
  const [rangeKey, setRangeKey] = useState<RangeKey>("30d");
  const [customStart, setCustomStart] = useState(() => toInputDate(new Date(Date.now() - 29 * DAY)));
  const [customEnd, setCustomEnd] = useState(() => toInputDate(new Date()));
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [live, setLive] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const loadAnalytics = useCallback(async (options?: { spinner?: boolean }) => {
    const { start, end } = getRange(rangeKey, customStart, customEnd);
    if (start.getTime() > end.getTime()) { setError("The start date must be before the end date."); setInitialLoading(false); return; }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;
    if (options?.spinner) setRefreshing(true);
    try {
      const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
      const response = await fetch(`${API}?${params.toString()}`, { method: "GET", headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal });
      if (!response.ok) { const payload = await response.json().catch(() => ({})); throw new Error(payload?.error || `Analytics request failed (${response.status})`); }
      const report = (await response.json()) as AnalyticsResponse;
      if (requestId !== requestIdRef.current) return;
      setData(report); setLastUpdated(new Date()); setError(null);
    } catch (caught) {
      if ((caught as Error)?.name === "AbortError") return;
      if (requestId !== requestIdRef.current) return;
      setError(caught instanceof Error ? caught.message : "Failed to load analytics");
    } finally {
      if (requestId === requestIdRef.current) { setRefreshing(false); setInitialLoading(false); }
    }
  }, [rangeKey, customStart, customEnd]);

  useEffect(() => { setInitialLoading(true); loadAnalytics(); return () => abortRef.current?.abort(); }, [loadAnalytics]);
  useEffect(() => { if (!live) return; const timer = window.setInterval(() => { if (document.visibilityState === "visible") loadAnalytics(); }, REFRESH_MS); return () => window.clearInterval(timer); }, [live, loadAnalytics]);

  const rangeLabel = rangeKey === "custom" ? `${customStart} → ${customEnd}` : RANGE_LABELS[rangeKey];
  const handleExport = () => { if (data) downloadCsv(data); };


  const tabTitle: Record<string, string> = { analytics: "Analytics", content: "Page content", messages: "Messages", bookings: "Bookings", email: "Email" };
  const tabSub: Record<string, string> = {
    analytics: "Performance, acquisition and audience behaviour.",
    content: "Edit the contact details and page copy shown on the public site.",
    messages: "Contact-form submissions from visitors.",
    bookings: "Working hours, time slots and confirmed meetings.",
    email: "Email delivery settings and manual messages.",
  };

  return (
    <ToastProvider>
      <div className="ag-shell" style={{ minHeight: "100vh" }}>
        <Sidebar mainTab={mainTab} onMainTab={setMainTab} activeSection={analyticsSection} onNavigate={setAnalyticsSection} online={data?.meta.live_visitors ?? 0} />
        <div className="ag-main">
          <header className="ag-topbar">
            <div className="ag-topbar-inner">
              <div className="ag-crumbs"><span>Admin</span><span className="sep">/</span><strong>{tabTitle[mainTab]}</strong></div>
              <div className="ag-topbar-actions">
                {mainTab === "analytics" && (
                  <>
                    <div className="ag-range" role="group" aria-label="Date range">{RANGE_OPTIONS.map((o) => (<button key={o.key} type="button" className={`ag-range-btn ${rangeKey === o.key ? "is-active" : ""}`} onClick={() => setRangeKey(o.key)}>{o.label}</button>))}</div>
                    {rangeKey === "custom" && <div className="ag-custom-range"><input type="date" className="ag-date-input" value={customStart} max={customEnd} onChange={(e) => setCustomStart(e.target.value)} aria-label="Start date" /><span style={{ color: "var(--muted)", fontSize: 11 }}>to</span><input type="date" className="ag-date-input" value={customEnd} min={customStart} max={toInputDate(new Date())} onChange={(e) => setCustomEnd(e.target.value)} aria-label="End date" /></div>}
                    <button type="button" className="ag-btn is-icon" title={live ? "Pause auto-refresh" : "Resume auto-refresh"} onClick={() => setLive((v) => !v)} style={live ? { color: "var(--primary)", borderColor: "var(--line-strong)" } : undefined}><Icon name="zap" size={15} /></button>
                    <button type="button" className="ag-btn is-icon" title="Refresh data" onClick={() => loadAnalytics({ spinner: true })} disabled={refreshing}><Icon name="refresh" size={15} className={refreshing ? "ag-spin" : undefined} /></button>
                    <button type="button" className="ag-btn" onClick={handleExport} disabled={!data}><Icon name="download" size={15} />Export CSV</button>
                    <button type="button" className="ag-btn is-icon" title="Print report" onClick={() => window.print()}><Icon name="printer" size={15} /></button>
                  </>
                )}
                {mainTab === "messages" && <button type="button" className="ag-btn is-icon" title="Refresh" onClick={() => window.location.reload()}><Icon name="refresh" size={15} /></button>}
                {mainTab === "bookings" && <button type="button" className="ag-btn is-icon" title="Refresh" onClick={() => window.location.reload()}><Icon name="refresh" size={15} /></button>}
                {mainTab === "content" && <span className="ag-live-pill"><span className="ag-pulse" />Live content</span>}
                {mainTab === "email" && <span className="ag-live-pill"><span className="ag-pulse" />Delivery</span>}
              </div>
            </div>
          </header>
          <main className="ag-content">
            <div className="ag-page-head">
              <div>
                <span className="ag-eyebrow">AmatisBerry · Admin</span>
                <h1 className="ag-page-title">{tabTitle[mainTab]}</h1>
                <p className="ag-page-sub">{tabSub[mainTab]}</p>
              </div>
              <div className="ag-page-meta">
                <span className="ag-online"><span className="ag-pulse" />Live · {full(data?.meta.live_visitors ?? 0)} online</span>
              </div>
            </div>
            {mainTab === "analytics" ? (
              <>
                {error && <div className="ag-error-banner" role="alert"><span>{error}</span><button type="button" onClick={() => loadAnalytics({ spinner: true })}>Retry</button></div>}
                {initialLoading && !data ? <DashboardSkeleton /> : !data ? <div className="ag-card"><EmptyState title="Analytics unavailable" text="The report could not be loaded. Check the analytics API and try again." /></div> : <ReportView report={data} rangeLabel={rangeLabel} />}
                <footer className="ag-footer"><span>Self-hosted analytics · {data ? full(data.kpis.pageviews) : 0} pageviews · {data ? full(data.kpis.unique_visitors) : 0} visitors</span><span className="ag-live-pill"><span className="ag-pulse" />{live ? "Auto-refresh every 30s" : "Auto-refresh paused"}</span></footer>
              </>
            ) : mainTab === "content" ? <ContentTab />
              : mainTab === "messages" ? <MessagesTab />
              : mainTab === "bookings" ? <BookingsTab />
              : mainTab === "email" ? <EmailTab />
              : null}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}