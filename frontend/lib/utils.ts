import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, config } from "./config";
import type { RegistrationStatus } from "@/types";

/** Joins class names, skipping falsy values. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

// ---------- Formatting ----------

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });

const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : dateFmt.format(d);
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : timeFmt.format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : dateTimeFmt.format(d);
}

export function formatPrice(rupees: number): string {
  if (rupees === 0) return "Free";
  return `₹${rupees.toLocaleString("en-IN")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "Hosteller" / "Day scholar" for a registration's stay type ("" for older rows). */
export function stayLabel(stay: string | null | undefined): string {
  return stay === "HOSTELLER" ? "Hosteller" : stay === "DAY_SCHOLAR" ? "Day scholar" : "";
}

export const STATUS_LABEL: Record<RegistrationStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

// ---------- Validation (shared by the form and the mock backend) ----------

/** VIT Bhopal style, e.g. 23BCE10123. Kept lenient for other formats. */
const REG_NUMBER_RE = /^[0-9]{2}[A-Z]{2,4}[0-9]{4,6}$/;
/** Indian mobile number, 10 digits, starting 6-9. */
const PHONE_RE = /^[6-9][0-9]{9}$/;

export function normalizeRegNumber(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

export function normalizePhone(value: string): string {
  return value.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=[6-9][0-9]{9}$)/, "");
}

export function validateName(value: string): string | null {
  const v = value.trim();
  if (!v) return "Enter your full name.";
  if (v.length < 2) return "Name is too short.";
  if (v.length > 80) return "Name is too long.";
  return null;
}

export function validateRegNumber(value: string): string | null {
  const v = normalizeRegNumber(value);
  if (!v) return "Enter your registration number.";
  if (!REG_NUMBER_RE.test(v)) return "Use the format 23BCE10123.";
  return null;
}

export function validatePhone(value: string): string | null {
  const v = normalizePhone(value);
  if (!v) return "Enter your phone number.";
  if (!PHONE_RE.test(v)) return "Enter a 10-digit mobile number.";
  return null;
}

export function validateScreenshot(file: File | null | undefined): string | null {
  if (!file) return "Upload your payment screenshot.";
  if (!(ALLOWED_UPLOAD_TYPES as readonly string[]).includes(file.type)) return "Only JPG or PNG images are allowed.";
  if (file.size > MAX_UPLOAD_BYTES) return `File is too large (${formatBytes(file.size)}). Max is 5 MB.`;
  return null;
}

export function isCollegeEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${config.collegeDomain}`);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Returns `next` only if it is a same-site path (blocks //evil.com and /\evil.com). */
export function safeNextPath(next: string | null | undefined): string | null {
  return next && /^\/(?![/\\])/.test(next) ? next : null;
}

// ---------- Browser helpers ----------

/** Triggers a browser download for a Blob or string. */
export function downloadFile(data: Blob | string, filename: string, mime = "text/plain"): void {
  const blob = typeof data === "string" ? new Blob([data], { type: mime }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads a data: URL (e.g. the QR PNG). */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Random hex id using Web Crypto. */
export function randomId(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Title-cases the local part of an email, e.g. "riya.sharma@x" -> "Riya Sharma". */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p.replace(/[0-9]+/g, ""))
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase())
    .join(" ") || local;
}
