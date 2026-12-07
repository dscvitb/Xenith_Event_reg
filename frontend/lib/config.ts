/**
 * Runtime config, read from NEXT_PUBLIC_* env vars (see .env.example).
 */

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim() ?? "";

export const config = {
  /** Base URL of the Go API, without a trailing slash. Empty = mock mode. */
  apiUrl: rawApiUrl.replace(/\/+$/, ""),

  /**
   * When true every API call is answered by lib/mock-backend.ts (data lives in
   * the browser). Forced on when no API URL is set.
   */
  useMockApi: process.env.NEXT_PUBLIC_USE_MOCK_API === "true" || rawApiUrl === "",

  /** Only emails on this domain may sign in. */
  collegeDomain: (process.env.NEXT_PUBLIC_COLLEGE_DOMAIN?.trim() || "vitbhopal.ac.in").toLowerCase(),

  firebase: {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  },
} as const;

/** Cookie names. Mirrored from localStorage so middleware.ts can read them. */
export const SESSION_COOKIE = "xenith_session";
export const ROLE_COOKIE = "xenith_role";
export const SESSION_STORAGE_KEY = "xenith_session";

/** Payment screenshot rules (from the spec: JPG/PNG, max 5 MB). */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_UPLOAD_TYPES = ["image/jpeg", "image/png"] as const;

export const YEARS = [1, 2, 3, 4] as const;

export const BRANCHES = [
  "CSE",
  "CSE (AI & ML)",
  "CSE (Cyber Security)",
  "CSE (Data Science)",
  "CSE (Cloud Computing)",
  "CSE (Gaming Technology)",
  "ECE",
  "Mechanical",
  "Bioengineering",
  "Other",
] as const;

/** Where each role lands after signing in. */
export const ROLE_HOME: Record<"student" | "volunteer" | "admin", string> = {
  student: "/dashboard",
  volunteer: "/scan",
  admin: "/admin",
};

/** Demo accounts used in mock mode (see the Definition of done). */
export const DEMO_ACCOUNTS = [
  { email: `student@${config.collegeDomain}`, role: "student", label: "Student" },
  { email: `volunteer@${config.collegeDomain}`, role: "volunteer", label: "Volunteer" },
  { email: `admin@${config.collegeDomain}`, role: "admin", label: "Admin" },
] as const;
