/**
 * API client for the Go backend.
 *
 * Every call adds the session token (Authorization: Bearer ...) and throws an
 * ApiError on failure. With NEXT_PUBLIC_USE_MOCK_API=true (or no API URL) the
 * same calls are answered by lib/mock-backend.ts instead, so pages never need
 * to know which one they are talking to.
 *
 * Usage:  const reg = await api.registrations.me();
 */
import { ROLE_COOKIE, SESSION_COOKIE, SESSION_STORAGE_KEY, config } from "./config";
import { ApiError, ErrorCode, codeForStatus, defaultMessageFor } from "./errors";
import type {
  AdminStats,
  CreateRegistrationInput,
  Event,
  ListRegistrationsParams,
  LoginResponse,
  Paginated,
  QrTicket,
  Registration,
  RegistrationStatus,
  Role,
  ScanResult,
  ScanStats,
  UpdateEventInput,
  UploadUrlRequest,
  UploadUrlResponse,
  User,
  ViewUrlResponse,
  Volunteer,
} from "@/types";

// ---------- Session token ----------

const isBrowser = typeof window !== "undefined";

export function getSessionToken(): string | null {
  if (!isBrowser) return null;
  return window.localStorage.getItem(SESSION_STORAGE_KEY);
}

/**
 * Saves the session token and mirrors it (plus the role) into cookies so that
 * middleware.ts can redirect logged-out users. The cookies are for routing
 * only: the backend checks the Bearer token on every request.
 */
export function setSession(token: string, role: Role): void {
  if (!isBrowser) return;
  window.localStorage.setItem(SESSION_STORAGE_KEY, token);
  const maxAge = 60 * 60 * 24 * 7;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SESSION_COOKIE}=1; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
  document.cookie = `${ROLE_COOKIE}=${role}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function clearSession(): void {
  if (!isBrowser) return;
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  document.cookie = `${ROLE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/** Called when any request returns 401. useAuth subscribes to this. */
type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();
export function onUnauthorized(fn: UnauthorizedListener): () => void {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
}

// ---------- Core request ----------

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  /** How to read the response. Defaults to JSON. */
  responseType?: "json" | "text" | "blob";
  /** Skip the Authorization header (e.g. public endpoints). */
  auth?: boolean;
  signal?: AbortSignal;
}

function buildQuery(query: RequestOptions["query"]): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/** Reads `{error: {code, message}}`, `{error: "msg"}`, `{code, message}` or `{message}`. */
function parseErrorBody(status: number, body: unknown): ApiError {
  let code: string = codeForStatus(status);
  let message = "";
  let details: unknown;
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const inner = b.error;
    if (inner && typeof inner === "object") {
      const e = inner as Record<string, unknown>;
      if (typeof e.code === "string") code = e.code;
      if (typeof e.message === "string") message = e.message;
      details = e.details;
    } else {
      if (typeof inner === "string") message = inner;
      if (typeof b.code === "string") code = b.code;
      if (typeof b.message === "string") message = b.message;
      details = b.details;
    }
  } else if (typeof body === "string" && body.length < 300) {
    message = body;
  }
  return new ApiError(status, code, message || defaultMessageFor(code), details);
}

export async function request<T>(method: HttpMethod, path: string, opts: RequestOptions = {}): Promise<T> {
  const token = opts.auth === false ? null : getSessionToken();
  const fullPath = path + buildQuery(opts.query);

  try {
    if (config.useMockApi) {
      const { mockRequest } = await import("./mock-backend");
      return (await mockRequest(method, fullPath, opts.body, token, opts.responseType ?? "json")) as T;
    }

    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";

    let res: Response;
    try {
      res = await fetch(config.apiUrl + fullPath, {
        method,
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: opts.signal,
        credentials: "include",
      });
    } catch (err) {
      if ((err as Error)?.name === "AbortError") throw err;
      throw new ApiError(0, ErrorCode.NETWORK, defaultMessageFor(ErrorCode.NETWORK));
    }

    if (!res.ok) {
      const ct = res.headers.get("content-type") ?? "";
      const body = ct.includes("application/json") ? await res.json().catch(() => null) : await res.text().catch(() => "");
      throw parseErrorBody(res.status, body);
    }

    if (res.status === 204) return undefined as T;
    switch (opts.responseType) {
      case "text":
        return (await res.text()) as T;
      case "blob":
        return (await res.blob()) as T;
      default: {
        const text = await res.text();
        if (!text) return undefined as T;
        const json = JSON.parse(text);
        // Accept both bare payloads and `{data: ...}` envelopes.
        return (json && typeof json === "object" && "data" in json && Object.keys(json).length <= 2
          ? json.data
          : json) as T;
      }
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && token) {
      unauthorizedListeners.forEach((fn) => fn());
    }
    throw err;
  }
}

/** Returns null instead of throwing on 404. */
async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

// ---------- S3 upload ----------

const UPLOAD_TAG = "[api:upload]";

/**
 * Guess the Content-Type when the browser left File.type empty. Some
 * drag-and-drop and Android file pickers do this; without a fallback S3
 * would store the object as binary/octet-stream and the admin viewer
 * would not render it inline.
 */
function effectiveContentType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  return "application/octet-stream";
}

/**
 * PUTs a file to a presigned S3 URL. Reports progress (0-100) when possible.
 * In mock mode the file is stored in the browser instead.
 *
 * Failure modes and what the console will show:
 *   - xhr.status === 0  → CORS preflight rejected, DNS, TLS, mixed content.
 *                         S3 never sent an HTTP response. Fix bucket CORS.
 *   - 403 + XML body    → SignatureDoesNotMatch / AccessDenied. Region,
 *                         IAM policy, or a signed header the client didn't
 *                         send (Content-Type is now the only one; see the
 *                         note below).
 *   - 400 + XML body    → Malformed presigned URL, usually a stale build.
 */
export async function uploadToS3(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  if (config.useMockApi) {
    const { mockUpload } = await import("./mock-backend");
    await mockUpload(uploadUrl, file, onProgress);
    return;
  }

  // ── Classify the target before dialling ────────────────────────────
  const target = new URL(uploadUrl);
  const contentType = effectiveContentType(file);

  console.group(`${UPLOAD_TAG} PUT ${target.host}${target.pathname.slice(0, 60)}…`);
  console.log("target:", {
    scheme: target.protocol,
    host: target.host, // must be event-dsc.s3.ap-south-1.amazonaws.com
    hasSignature: /X-Amz-Signature/i.test(target.search),
    pageOrigin: location.origin,
    pageIsHttps: location.protocol === "https:",
    mixedContent: location.protocol === "https:" && target.protocol === "http:",
  });
  console.log("file:", { name: file.name, size: file.size, type: file.type, sentType: contentType });

  if (location.protocol === "https:" && target.protocol === "http:") {
    console.error(`${UPLOAD_TAG} MIXED CONTENT: https page, http upload URL. Browser will block this.`);
    console.groupEnd();
    throw new ApiError(0, ErrorCode.UPLOAD_FAILED, "Upload URL must be https on an https page.");
  }

  // ── The PUT itself ────────────────────────────────────────────────
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);

    // Content-Type is sent so S3 stores the right MIME type. The backend
    // no longer signs it (see internal/storage/s3.go), so a mismatch here
    // cannot cause SignatureDoesNotMatch — only a wrong stored type.
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onloadstart = () => console.log(`${UPLOAD_TAG} onloadstart → request begun`);
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const pct = Math.round((e.loaded / e.total) * 100);
      onProgress?.(pct);
    };

    xhr.onload = () => {
      console.log(`${UPLOAD_TAG} onload → ${xhr.status} ${xhr.statusText}`);
      console.log(`${UPLOAD_TAG} response headers:`, xhr.getAllResponseHeaders());
      console.log(`${UPLOAD_TAG} response body:`, xhr.responseText?.slice(0, 600));
      console.groupEnd();
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        return resolve();
      }
      reject(
        new ApiError(
          xhr.status,
          ErrorCode.UPLOAD_FAILED,
          `Upload rejected by S3 (${xhr.status}). ${xhr.responseText?.slice(0, 200) ?? ""}`.trim(),
        ),
      );
    };

    // xhr.status === 0 here: the request never became an HTTP round-trip.
    // For a presigned S3 URL the overwhelming cause is a missing or
    // origin-mismatched bucket CORS rule. Anything else (DNS, refused,
    // mixed content) would have been caught above.
    xhr.onerror = () => {
      console.error(
        `${UPLOAD_TAG} onerror → xhr.status = ${xhr.status} (0 = CORS / network, not an S3 error)`,
        { responseURL: xhr.responseURL, readyState: xhr.readyState },
      );
      console.groupEnd();
      reject(new ApiError(0, ErrorCode.UPLOAD_FAILED, "Upload failed. Check your connection."));
    };

    xhr.ontimeout = () => {
      console.error(`${UPLOAD_TAG} ontimeout`);
      console.groupEnd();
      reject(new ApiError(0, ErrorCode.UPLOAD_FAILED, "Upload timed out."));
    };

    xhr.onabort = () => {
      console.error(`${UPLOAD_TAG} onabort`);
      console.groupEnd();
      reject(new ApiError(0, ErrorCode.UPLOAD_FAILED, "Upload aborted."));
    };

    xhr.send(file);
  });

  console.log(`${UPLOAD_TAG} upload complete`);
}

// ---------- Endpoints ----------

export const api = {
  auth: {
    /** Exchange a Firebase/Google ID token for a session JWT. */
    login: (idToken: string) => request<LoginResponse>("POST", "/auth/login", { body: { id_token: idToken }, auth: false }),
    me: () => request<User>("GET", "/auth/me"),
    logout: () => request<void>("POST", "/auth/logout"),
  },

  events: {
    current: () => request<Event>("GET", "/events/current", { auth: false }),
    update: (id: string, input: UpdateEventInput) => request<Event>("PATCH", `/events/${id}`, { body: input }),
    setRegistrationOpen: (id: string, open: boolean) =>
      request<Event>("PATCH", `/events/${id}/registration`, { body: { registration_open: open } }),
  },

  payments: {
    getUploadUrl: (input: UploadUrlRequest) => request<UploadUrlResponse>("POST", "/payments/upload-url", { body: input }),
    getViewUrl: (registrationId: string) => request<ViewUrlResponse>("GET", `/payments/${registrationId}/view-url`),

    /**
     * Convenience: get a presigned URL, upload the file, return the S3 key.
     * Logs the upload-url response and the target host before PUT so a
     * failure can be attributed in one glance:
     *   - missing upload_url/key → backend response mismatch
     *   - wrong host             → backend presigned for the wrong region
     *   - xhr.status 0           → bucket CORS
     *   - xhr.status 403         → signature / IAM / region
     */
    async upload(file: File, onProgress?: (percent: number) => void): Promise<string> {
      console.group(`${UPLOAD_TAG} POST /payments/upload-url`);
      console.log("file:", { name: file.name, size: file.size, type: file.type });

      let signed: UploadUrlResponse;
      try {
        signed = await api.payments.getUploadUrl({
          file_name: file.name,
          content_type: effectiveContentType(file),
          size: file.size,
        });
      } catch (err) {
        console.error(`${UPLOAD_TAG} upload-url failed:`, err);
        console.groupEnd();
        throw err;
      }
      console.log("response:", signed);
      console.groupEnd();

      const uploadUrl = (signed as { upload_url?: string; url?: string }).upload_url ??
                        (signed as { url?: string }).url;
      const key = signed.key;

      if (!uploadUrl || !key) {
        console.error(`${UPLOAD_TAG} response missing upload_url or key:`, signed);
        throw new ApiError(0, ErrorCode.UPLOAD_FAILED, "Upload URL response is malformed.");
      }

      await uploadToS3(uploadUrl, file, onProgress);
      return key;
    },
  },

  registrations: {
    create: (input: CreateRegistrationInput) => request<Registration>("POST", "/registrations", { body: input }),
    /** The signed-in student's registration, or null if they haven't registered. */
    me: () => orNull(request<Registration>("GET", "/registrations/me")),
    list: (params: ListRegistrationsParams = {}) =>
      request<Paginated<Registration>>("GET", "/registrations", {
        query: { ...params, status: params.status === "ALL" ? undefined : params.status },
      }),
    get: (id: string) => request<Registration>("GET", `/registrations/${id}`),
    approve: (id: string) => request<Registration>("PATCH", `/registrations/${id}/approve`),
    reject: (id: string, reason: string) =>
      request<Registration>("PATCH", `/registrations/${id}/reject`, { body: { reason } }),
    remove: (id: string) => request<void>("DELETE", `/registrations/${id}`),
  },

  qr: {
    /** Only works once the registration is approved. */
    me: () => request<QrTicket>("GET", "/qr/me"),
  },

  scan: {
    /** Throws ApiError with code INVALID_QR / ALREADY_CHECKED_IN / NOT_APPROVED. */
    checkIn: (qrToken: string) => request<ScanResult>("POST", "/scan", { body: { qr_token: qrToken.trim() } }),
    stats: () => request<ScanStats>("GET", "/scan/stats"),
  },

  admin: {
    stats: () => request<AdminStats>("GET", "/admin/stats"),
    /**
     * Approves every PENDING registration for the current event in one call.
     * Returns how many rows were actually flipped, which is `0` if the queue
     * was already empty (the backend's UPDATE filters on status = 'PENDING').
     * Admin only. Each approved row gets a QR token it didn't already have.
     */
    bulkApprove: () => request<{ approved: number }>("POST", "/registrations/bulk-approve"),
    /** CSV text. Pass "ALL" (or nothing) for every registration. */
    exportCsv: (status: RegistrationStatus | "ALL" = "APPROVED") =>
      request<string>("GET", "/admin/export", {
        query: { status: status === "ALL" ? undefined : status },
        responseType: "text",
      }),
    volunteers: {
      list: () => request<Volunteer[]>("GET", "/admin/volunteers"),
      add: (email: string, role: Volunteer["role"] = "volunteer") =>
        request<Volunteer>("POST", "/admin/volunteers", { body: { email: email.trim().toLowerCase(), role } }),
      remove: (id: string) => request<void>("DELETE", `/admin/volunteers/${id}`),
    },
  },
};

export type Api = typeof api;