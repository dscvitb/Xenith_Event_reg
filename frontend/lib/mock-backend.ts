/**
 * In-browser fake of the Go API, used when NEXT_PUBLIC_USE_MOCK_API=true.
 *
 * It implements the same endpoints, roles and error codes as the real
 * backend, so every page can be built and tested end to end before the API
 * exists. Data lives in localStorage (records) and IndexedDB (screenshots),
 * so it survives reloads and sign-out/sign-in in the same browser.
 *
 * Reset everything from the browser console with:  window.__xenithResetMock()
 *
 * Nothing in here is imported in real mode (lib/api.ts loads it lazily).
 */
import QRCode from "qrcode";
import { config } from "./config";
import { ApiError, ErrorCode, defaultMessageFor } from "./errors";
import {
  isCollegeEmail,
  nameFromEmail,
  normalizePhone,
  normalizeRegNumber,
  randomId,
  sleep,
  validateName,
  validatePhone,
  validateRegNumber,
} from "./utils";
import type {
  AdminStats,
  CreateRegistrationInput,
  Event,
  Paginated,
  Registration,
  RegistrationStatus,
  Role,
  User,
  Volunteer,
} from "@/types";

const DB_KEY = "xenith_mock_db_v1";
const LATENCY_MS = 250;
const MOCK_UPLOAD_PREFIX = "mock-s3://";

interface MockUser extends User {
  created_at: string;
}

interface MockRegistration extends Registration {
  qr_token: string | null;
}

interface MockDb {
  users: MockUser[];
  events: Event[];
  registrations: MockRegistration[];
  /** S3 keys that have been "uploaded" (blob itself is in IndexedDB). */
  uploads: string[];
}

// ---------- Persistence ----------

function now(): string {
  return new Date().toISOString();
}

function seed(): MockDb {
  const t = now();
  const d = config.collegeDomain;
  return {
    users: [
      { id: "u_admin", email: `admin@${d}`, name: "Admin", role: "admin", created_at: t },
      { id: "u_volunteer", email: `volunteer@${d}`, name: "Volunteer", role: "volunteer", created_at: t },
    ],
    events: [
      {
        id: "evt_xenith2",
        name: "Xenith 2.0",
        description:
          "A night of stand-up comedy presented by DSC, the Data Science Club of VIT Bhopal. Register, upload your payment screenshot and get your QR ticket.",
        date: "2027-01-23T10:00:00+05:30",
        venue: "Auditorium, AB-1",
        price: 499,
        registration_open: true,
        payment_info: "Scan the QR with any UPI app, then enter the transaction ID and upload the screenshot.",
      },
    ],
    registrations: [],
    uploads: [],
  };
}

let memoryDb: MockDb | null = null;

function loadDb(): MockDb {
  if (memoryDb) return memoryDb;
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    memoryDb = raw ? (JSON.parse(raw) as MockDb) : seed();
  } catch {
    memoryDb = seed();
  }
  return memoryDb;
}

function saveDb(db: MockDb): void {
  memoryDb = db;
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    /* storage full or blocked: keep in memory */
  }
}

// Screenshots go in IndexedDB because localStorage caps at ~5 MB.
const IDB_NAME = "xenith_mock_s3";
const IDB_STORE = "objects";
const memoryBlobs = new Map<string, Blob>();

function openIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function putBlob(key: string, blob: Blob): Promise<void> {
  memoryBlobs.set(key, blob);
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}

async function getBlob(key: string): Promise<Blob | null> {
  if (memoryBlobs.has(key)) return memoryBlobs.get(key)!;
  const db = await openIdb();
  if (!db) return null;
  const blob = await new Promise<Blob | null>((resolve) => {
    const req = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => resolve(null);
  });
  db.close();
  return blob;
}

async function deleteBlob(key: string): Promise<void> {
  memoryBlobs.delete(key);
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}

async function resetMock(): Promise<void> {
  const db = loadDb();
  await Promise.all(db.uploads.map(deleteBlob));
  memoryDb = null;
  window.localStorage.removeItem(DB_KEY);
}

if (typeof window !== "undefined") {
  (window as unknown as { __xenithResetMock: () => Promise<void> }).__xenithResetMock = resetMock;
}

/** Wipe all demo data (records and screenshots). Used by the admin demo tools. */
export const resetMockData = resetMock;

// ---------- Helpers ----------

function fail(status: number, code: string, message?: string, details?: unknown): never {
  throw new ApiError(status, code, message ?? defaultMessageFor(code), details);
}

function encodeToken(email: string): string {
  return `mock.${btoa(email)}`;
}

function currentUser(db: MockDb, token: string | null): MockUser {
  if (!token?.startsWith("mock.")) fail(401, ErrorCode.UNAUTHORIZED);
  let email = "";
  try {
    email = atob(token.slice(5));
  } catch {
    fail(401, ErrorCode.UNAUTHORIZED);
  }
  const user = db.users.find((u) => u.email === email);
  if (!user) fail(401, ErrorCode.UNAUTHORIZED);
  return user;
}

function requireRole(user: MockUser, ...roles: Role[]): void {
  if (!roles.includes(user.role)) fail(403, ErrorCode.FORBIDDEN);
}

function activeEvent(db: MockDb): Event {
  return db.events[0];
}

function publicUser(u: MockUser): User {
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

/** Registrations go out without qr_token: the token is only exposed via /qr/me. */
function publicReg(r: MockRegistration): Registration {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { qr_token, ...rest } = r;
  return rest;
}

function findReg(db: MockDb, id: string): MockRegistration {
  const reg = db.registrations.find((r) => r.id === id);
  if (!reg) fail(404, ErrorCode.NOT_FOUND, "Registration not found.");
  return reg;
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function obj(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

const STAY_TYPES = ["HOSTELLER", "DAY_SCHOLAR"] as const;

/** Matches validateTransactionId() on the register page. */
function validateTransactionId(v: string): string | null {
  const t = v.trim();
  if (!t) return "Enter the UPI transaction ID.";
  if (!/^[A-Za-z0-9]{6,40}$/.test(t))
    return "Use the alphanumeric ID from your UPI app (6–40 characters).";
  return null;
}

// ---------- Router ----------

type Handler = (ctx: {
  db: MockDb;
  token: string | null;
  body: Record<string, unknown>;
  query: URLSearchParams;
  params: string[];
}) => unknown | Promise<unknown>;

const routes: Array<[string, RegExp, Handler]> = [];
function route(method: string, pattern: string, handler: Handler) {
  const re = new RegExp("^" + pattern.replace(/:[a-zA-Z]+/g, "([^/]+)") + "$");
  routes.push([method, re, handler]);
}

// --- Auth ---

route("POST", "/auth/login", ({ db, body }) => {
  const idToken = String(body.id_token ?? "");
  // Demo tokens look like "demo:<email>". A real backend verifies a Firebase JWT here.
  const email = idToken.startsWith("demo:") ? idToken.slice(5).trim().toLowerCase() : "";
  if (!email) fail(401, ErrorCode.UNAUTHORIZED, "Invalid login token.");
  if (!isCollegeEmail(email)) fail(403, ErrorCode.INVALID_DOMAIN, `Use your @${config.collegeDomain} account.`);

  let user = db.users.find((u) => u.email === email);
  if (!user) {
    user = { id: `u_${randomId(6)}`, email, name: nameFromEmail(email), role: "student", created_at: now() };
    db.users.push(user);
    saveDb(db);
  }
  return { token: encodeToken(email), user: publicUser(user) };
});

route("GET", "/auth/me", ({ db, token }) => publicUser(currentUser(db, token)));
route("POST", "/auth/logout", () => undefined);

// --- Events ---

route("GET", "/events/current", ({ db }) => activeEvent(db));

route("PATCH", "/events/:id", ({ db, token, body, params }) => {
  requireRole(currentUser(db, token), "admin");
  const ev = db.events.find((e) => e.id === params[0]) ?? fail(404, ErrorCode.NOT_FOUND);
  for (const k of ["name", "description", "date", "venue", "payment_info"] as const) {
    if (k in body) (ev as unknown as Record<string, unknown>)[k] = body[k];
  }
  if ("price" in body) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) fail(400, ErrorCode.VALIDATION, "Price must be 0 or more.");
    ev.price = price;
  }
  saveDb(db);
  return ev;
});

route("PATCH", "/events/:id/registration", ({ db, token, body, params }) => {
  requireRole(currentUser(db, token), "admin");
  const ev = db.events.find((e) => e.id === params[0]) ?? fail(404, ErrorCode.NOT_FOUND);
  ev.registration_open = Boolean(body.registration_open);
  saveDb(db);
  return ev;
});

// --- Payments ---

route("POST", "/payments/upload-url", ({ db, token, body }) => {
  const user = currentUser(db, token);
  requireRole(user, "student", "admin", "volunteer");
  const type = String(body.content_type ?? "");
  const size = Number(body.size ?? 0);
  if (!["image/jpeg", "image/png"].includes(type)) fail(400, ErrorCode.VALIDATION, "Only JPG or PNG images are allowed.");
  if (size <= 0 || size > 5 * 1024 * 1024) fail(400, ErrorCode.VALIDATION, "File must be under 5 MB.");
  const ext = type === "image/png" ? "png" : "jpg";
  const key = `payments/${activeEvent(db).id}/${user.id}/${randomId(8)}.${ext}`;
  return { upload_url: MOCK_UPLOAD_PREFIX + key, key, expires_in: 300 };
});

route("GET", "/payments/:id/view-url", async ({ db, token, params }) => {
  requireRole(currentUser(db, token), "admin");
  const reg = findReg(db, params[0]);
  const blob = await getBlob(reg.payment_s3_key);
  if (!blob) fail(404, ErrorCode.NOT_FOUND, "Screenshot not found.");
  return { url: URL.createObjectURL(blob), expires_in: 60 };
});

// --- Registrations ---

route("POST", "/registrations", ({ db, token, body }) => {
  const user = currentUser(db, token);
  requireRole(user, "student");
  const ev = activeEvent(db);
  if (!ev.registration_open) fail(403, ErrorCode.REGISTRATION_CLOSED);

  const input = body as unknown as CreateRegistrationInput;
  const errors: Record<string, string> = {};
  const nameErr = validateName(String(input.name ?? ""));
  const regErr = validateRegNumber(String(input.reg_number ?? ""));
  const phoneErr = validatePhone(String(input.phone ?? ""));
  const txnErr = validateTransactionId(String(input.transaction_id ?? ""));
  if (nameErr) errors.name = nameErr;
  if (regErr) errors.reg_number = regErr;
  if (phoneErr) errors.phone = phoneErr;
  if (!STAY_TYPES.includes(input.stay_type as (typeof STAY_TYPES)[number]))
    errors.stay_type = "Select hosteller or day scholar.";
  if (txnErr) errors.transaction_id = txnErr;
  if (!input.payment_s3_key || !db.uploads.includes(input.payment_s3_key))
    errors.payment_s3_key = "Upload your payment screenshot.";
  if (Object.keys(errors).length) fail(400, ErrorCode.VALIDATION, "Please fix the highlighted fields.", errors);

  const regNumber = normalizeRegNumber(input.reg_number);
  const transactionId = String(input.transaction_id).trim().toUpperCase();
  const existing = db.registrations.find((r) => r.user_id === user.id && r.event_id === ev.id);
  if (existing && existing.status !== "REJECTED") fail(409, ErrorCode.ALREADY_REGISTERED);

  const dupeReg = db.registrations.find(
    (r) => r.event_id === ev.id && r.reg_number === regNumber && r.user_id !== user.id && r.status !== "REJECTED",
  );
  if (dupeReg) fail(409, ErrorCode.ALREADY_REGISTERED, "This registration number is already registered.");

  const dupeTxn = db.registrations.find(
    (r) => r.event_id === ev.id && r.transaction_id === transactionId && r.user_id !== user.id && r.status !== "REJECTED",
  );
  if (dupeTxn) fail(409, ErrorCode.ALREADY_REGISTERED, "This UPI transaction ID is already used.");

  const t = now();
  const reg: MockRegistration = {
    id: existing?.id ?? `r_${randomId(6)}`,
    user_id: user.id,
    event_id: ev.id,
    name: input.name.trim(),
    email: user.email,
    reg_number: regNumber,
    stay_type: input.stay_type,
    transaction_id: transactionId,
    referral: input.referral?.trim() || "",
    phone: normalizePhone(input.phone),
    payment_s3_key: input.payment_s3_key,
    status: "PENDING",
    reject_reason: null,
    qr_token: null,
    checked_in: false,
    checked_in_at: null,
    created_at: existing?.created_at ?? t,
    updated_at: t,
  };
  // A rejected student can resubmit: replace their old row.
  db.registrations = db.registrations.filter((r) => r.id !== reg.id);
  db.registrations.push(reg);
  if (user.name !== reg.name) user.name = reg.name;
  saveDb(db);
  return publicReg(reg);
});

route("GET", "/registrations/me", ({ db, token }) => {
  const user = currentUser(db, token);
  const reg = db.registrations.find((r) => r.user_id === user.id && r.event_id === activeEvent(db).id);
  if (!reg) fail(404, ErrorCode.NOT_FOUND, "No registration yet.");
  return publicReg(reg);
});

route("GET", "/registrations", ({ db, token, query }): Paginated<Registration> => {
  requireRole(currentUser(db, token), "admin");
  const status = query.get("status") as RegistrationStatus | null;
  const search = (query.get("search") ?? "").trim().toLowerCase();
  const checkedIn = query.get("checked_in");
  const page = Math.max(1, Number(query.get("page") ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.get("page_size") ?? 20) || 20));

  let items = db.registrations.filter((r) => r.event_id === activeEvent(db).id);
  if (status) items = items.filter((r) => r.status === status);
  if (checkedIn === "true" || checkedIn === "false") items = items.filter((r) => String(r.checked_in) === checkedIn);
  if (search) {
    items = items.filter((r) =>
      [r.name, r.email, r.reg_number, r.phone, r.transaction_id].some((f) => f.toLowerCase().includes(search)),
    );
  }
  items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize).map(publicReg), total: items.length, page, page_size: pageSize };
});

route("GET", "/registrations/:id", ({ db, token, params }) => {
  requireRole(currentUser(db, token), "admin");
  return publicReg(findReg(db, params[0]));
});

route("PATCH", "/registrations/:id/approve", ({ db, token, params }) => {
  requireRole(currentUser(db, token), "admin");
  const reg = findReg(db, params[0]);
  if (reg.status !== "APPROVED") {
    reg.status = "APPROVED";
    reg.reject_reason = null;
    reg.qr_token = reg.qr_token ?? randomId(24);
    reg.updated_at = now();
    saveDb(db);
  }
  return publicReg(reg);
});

route("POST", "/registrations/bulk-approve", ({ db, token }) => {
  requireRole(currentUser(db, token), "admin");
  const ev = activeEvent(db);
  let approved = 0;
  for (const reg of db.registrations) {
    if (reg.event_id !== ev.id || reg.status !== "PENDING") continue;
    reg.status = "APPROVED";
    reg.reject_reason = null;
    reg.qr_token = reg.qr_token ?? randomId(24);
    reg.updated_at = now();
    approved++;
  }
  saveDb(db);
  return { approved };
});

route("PATCH", "/registrations/:id/reject", ({ db, token, body, params }) => {
  requireRole(currentUser(db, token), "admin");
  const reg = findReg(db, params[0]);
  if (reg.checked_in) fail(409, ErrorCode.INVALID_STATE, "Can't reject: this student has already checked in.");
  const reason = String(body.reason ?? "").trim();
  if (!reason) fail(400, ErrorCode.VALIDATION, "Give a reason for rejecting.");
  reg.status = "REJECTED";
  reg.reject_reason = reason;
  reg.qr_token = null;
  reg.updated_at = now();
  saveDb(db);
  return publicReg(reg);
});

route("DELETE", "/registrations/:id", async ({ db, token, params }) => {
  requireRole(currentUser(db, token), "admin");
  const reg = findReg(db, params[0]);
  db.registrations = db.registrations.filter((r) => r.id !== reg.id);
  db.uploads = db.uploads.filter((k) => k !== reg.payment_s3_key);
  saveDb(db);
  await deleteBlob(reg.payment_s3_key);
  return undefined;
});

// --- QR ---

route("GET", "/qr/me", async ({ db, token }) => {
  const user = currentUser(db, token);
  const reg = db.registrations.find((r) => r.user_id === user.id && r.event_id === activeEvent(db).id);
  if (!reg) fail(404, ErrorCode.NOT_FOUND, "No registration yet.");
  if (reg.status !== "APPROVED" || !reg.qr_token) fail(403, ErrorCode.NOT_APPROVED, "Your QR appears once you're approved.");
  const image = await QRCode.toDataURL(reg.qr_token, { width: 512, margin: 2, errorCorrectionLevel: "M" });
  return { qr_token: reg.qr_token, image };
});

// --- Scan ---

route("POST", "/scan", ({ db, token, body }) => {
  requireRole(currentUser(db, token), "volunteer", "admin");
  const qr = String(body.qr_token ?? "").trim();
  const reg = qr ? db.registrations.find((r) => r.qr_token === qr) : undefined;
  if (!reg) fail(404, ErrorCode.INVALID_QR);
  if (reg.status !== "APPROVED") fail(409, ErrorCode.NOT_APPROVED, undefined, { registration: publicReg(reg) });
  // Mirrors the backend's single atomic UPDATE ... WHERE checked_in = false.
  if (reg.checked_in) {
    fail(409, ErrorCode.ALREADY_CHECKED_IN, undefined, {
      registration: publicReg(reg),
      checked_in_at: reg.checked_in_at,
    });
  }
  reg.checked_in = true;
  reg.checked_in_at = now();
  reg.updated_at = reg.checked_in_at;
  saveDb(db);
  return { registration: publicReg(reg), checked_in_at: reg.checked_in_at };
});

route("GET", "/scan/stats", ({ db, token }) => {
  requireRole(currentUser(db, token), "volunteer", "admin");
  const regs = db.registrations.filter((r) => r.event_id === activeEvent(db).id);
  return {
    checked_in: regs.filter((r) => r.checked_in).length,
    approved: regs.filter((r) => r.status === "APPROVED").length,
  };
});

// --- Admin ---

route("GET", "/admin/stats", ({ db, token }): AdminStats => {
  requireRole(currentUser(db, token), "admin");
  const regs = db.registrations.filter((r) => r.event_id === activeEvent(db).id);
  return {
    total: regs.length,
    pending: regs.filter((r) => r.status === "PENDING").length,
    approved: regs.filter((r) => r.status === "APPROVED").length,
    rejected: regs.filter((r) => r.status === "REJECTED").length,
    checked_in: regs.filter((r) => r.checked_in).length,
  };
});

route("GET", "/admin/export", ({ db, token, query }) => {
  requireRole(currentUser(db, token), "admin");
  const status = query.get("status");
  const regs = db.registrations
    .filter((r) => r.event_id === activeEvent(db).id && (!status || r.status === status))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const cols = [
    "id", "name", "email", "reg_number", "stay_type", "transaction_id", "referral", "phone",
    "status", "checked_in", "checked_in_at", "created_at",
  ] as const;
  const lines = [cols.join(","), ...regs.map((r) => cols.map((c) => csvCell(r[c])).join(","))];
  return lines.join("\r\n");
});

route("GET", "/admin/volunteers", ({ db, token }): Volunteer[] => {
  requireRole(currentUser(db, token), "admin");
  return db.users
    .filter((u) => u.role === "volunteer" || u.role === "admin")
    .map((u) => ({ id: u.id, email: u.email, name: u.name, role: u.role as Volunteer["role"], created_at: u.created_at }));
});

route("POST", "/admin/volunteers", ({ db, token, body }): Volunteer => {
  requireRole(currentUser(db, token), "admin");
  const email = String(body.email ?? "").trim().toLowerCase();
  const role: Volunteer["role"] = body.role === "admin" ? "admin" : "volunteer";
  if (!isCollegeEmail(email)) fail(400, ErrorCode.INVALID_DOMAIN, `Must be an @${config.collegeDomain} email.`);
  let user = db.users.find((u) => u.email === email);
  if (user && user.role !== "student") fail(409, ErrorCode.INVALID_STATE, `${email} is already a ${user.role}.`);
  if (user) user.role = role;
  else {
    user = { id: `u_${randomId(6)}`, email, name: nameFromEmail(email), role, created_at: now() };
    db.users.push(user);
  }
  saveDb(db);
  return { id: user.id, email: user.email, name: user.name, role, created_at: user.created_at };
});

route("DELETE", "/admin/volunteers/:id", ({ db, token, params }) => {
  const me = currentUser(db, token);
  requireRole(me, "admin");
  const user = db.users.find((u) => u.id === params[0]) ?? fail(404, ErrorCode.NOT_FOUND);
  if (user.id === me.id) fail(409, ErrorCode.INVALID_STATE, "You can't remove yourself.");
  user.role = "student";
  saveDb(db);
  return undefined;
});

// --- Demo tools (mock mode only; the real API has no such route) ---

const SAMPLE_PEOPLE = [
  "Aarav Mehta", "Diya Nair", "Kabir Singh", "Ananya Rao", "Vihaan Gupta", "Ishita Verma",
  "Arjun Iyer", "Meera Joshi", "Reyansh Das", "Saanvi Kulkarni", "Aditya Bose", "Tara Menon",
  "Rohan Pillai", "Nisha Reddy", "Dev Malhotra", "Kavya Shah", "Yash Chauhan", "Riya Banerjee",
  "Krish Agarwal", "Pooja Sinha", "Neel Kapoor", "Zara Qureshi", "Om Tiwari", "Myra Fernandes",
];
const SAMPLE_REJECT_REASONS = [
  "Screenshot doesn't show the transaction ID.",
  "Amount paid is less than the entry fee.",
  "Same screenshot was used for another registration.",
];

/** A fake "payment screenshot" so the review flow has something to show. */
async function sampleScreenshot(name: string, amount: number, ref: string): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = 540;
  c.height = 960;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4f6fb";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1a7f4b";
  g.beginPath();
  g.arc(270, 230, 70, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#fff";
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(235, 232);
  g.lineTo(262, 258);
  g.lineTo(310, 205);
  g.stroke();
  g.textAlign = "center";
  g.fillStyle = "#111";
  g.font = "600 30px system-ui, sans-serif";
  g.fillText("Payment successful", 270, 360);
  g.font = "700 64px system-ui, sans-serif";
  g.fillText(`₹${amount}`, 270, 450);
  g.font = "24px system-ui, sans-serif";
  g.fillStyle = "#555";
  g.fillText(`From ${name}`, 270, 510);
  g.fillText("To DSC, VIT Bhopal", 270, 548);
  g.fillText(`UPI ref ${ref}`, 270, 620);
  g.fillStyle = "#c8321f";
  g.font = "700 26px system-ui, sans-serif";
  g.fillText("SAMPLE DATA · NOT A REAL PAYMENT", 270, 860);
  return new Promise((resolve) => c.toBlob((b) => resolve(b ?? new Blob()), "image/png"));
}

route("POST", "/mock/sample-registrations", async ({ db, token, body }) => {
  requireRole(currentUser(db, token), "admin");
  const ev = activeEvent(db);
  const count = Math.min(SAMPLE_PEOPLE.length, Math.max(1, Number(body.count ?? 24) || 24));
  let added = 0;
  for (let i = 0; i < count; i++) {
    const name = SAMPLE_PEOPLE[i];
    const email = `sample.${name.toLowerCase().replace(/[^a-z]+/g, ".")}@${config.collegeDomain}`;
    if (db.users.some((u) => u.email === email)) continue;
    const user: MockUser = { id: `u_${randomId(6)}`, email, name, role: "student", created_at: now() };
    db.users.push(user);

    // Spread over the last few days; a mix of every state the admin will meet.
    const created = new Date(Date.now() - (count - i) * 3.7 * 3600_000).toISOString();
    const status: RegistrationStatus = i % 5 === 3 ? "REJECTED" : i % 3 === 0 ? "PENDING" : i % 4 === 1 ? "PENDING" : "APPROVED";
    const checkedIn = status === "APPROVED" && i % 4 === 2;
    const ref = String(400000000000 + i * 7919387).slice(0, 12);
    const key = `payments/${ev.id}/${user.id}/${randomId(8)}.png`;
    await putBlob(key, await sampleScreenshot(name, i % 5 === 3 && i % 2 ? Math.max(0, ev.price - 100) : ev.price, ref));
    db.uploads.push(key);
    db.registrations.push({
      id: `r_${randomId(6)}`,
      user_id: user.id,
      event_id: ev.id,
      name,
      email,
      reg_number: `2${2 + (i % 4)}B${["CE", "AI", "DS", "EC"][i % 4]}1${String(1000 + i * 37).slice(-4)}`,
      stay_type: i % 2 === 0 ? "HOSTELLER" : "DAY_SCHOLAR",
      transaction_id: `TXN${String(400000000000 + i * 7919387).slice(0, 12)}`,
      referral: i % 7 === 0 ? `ref.${name.split(" ")[0].toLowerCase()}` : "",
      phone: `9${String(812345670 + i * 104729).slice(0, 9)}`,
      payment_s3_key: key,
      status,
      reject_reason: status === "REJECTED" ? SAMPLE_REJECT_REASONS[i % SAMPLE_REJECT_REASONS.length] : null,
      qr_token: status === "APPROVED" ? randomId(24) : null,
      checked_in: checkedIn,
      checked_in_at: checkedIn ? now() : null,
      created_at: created,
      updated_at: created,
    });
    added++;
  }
  saveDb(db);
  return { added };
});

// ---------- Entry points used by lib/api.ts ----------

export async function mockRequest(
  method: string,
  pathWithQuery: string,
  body: unknown,
  token: string | null,
  responseType: "json" | "text" | "blob",
): Promise<unknown> {
  await sleep(LATENCY_MS);
  const [path, qs = ""] = pathWithQuery.split("?");
  const query = new URLSearchParams(qs);

  for (const [m, re, handler] of routes) {
    if (m !== method) continue;
    const match = path.match(re);
    if (!match) continue;
    const db = loadDb();
    const result = await handler({ db, token, body: obj(body), query, params: match.slice(1).map(decodeURIComponent) });
    // Return copies so callers can't mutate the fake DB by accident.
    const out = result === undefined ? undefined : typeof result === "string" ? result : structuredClone(result);
    if (responseType === "blob" && typeof out === "string") return new Blob([out], { type: "text/csv" });
    return out;
  }
  fail(404, ErrorCode.NOT_FOUND, `Mock API has no route for ${method} ${path}`);
}

/** Stand-in for the S3 PUT: stores the file in IndexedDB under its key. */
export async function mockUpload(uploadUrl: string, file: File, onProgress?: (p: number) => void): Promise<void> {
  if (!uploadUrl.startsWith(MOCK_UPLOAD_PREFIX)) fail(400, ErrorCode.UPLOAD_FAILED, "Bad upload URL.");
  const key = uploadUrl.slice(MOCK_UPLOAD_PREFIX.length);
  for (const p of [15, 40, 70, 90]) {
    onProgress?.(p);
    await sleep(80);
  }
  await putBlob(key, file);
  const db = loadDb();
  if (!db.uploads.includes(key)) db.uploads.push(key);
  saveDb(db);
  onProgress?.(100);
}