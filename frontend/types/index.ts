/**
 * Shared types for the Xenith 2.0 frontend.
 *
 * Field names are snake_case on purpose: they match the JSON the Go backend
 * sends, so API responses can be used directly without a mapping layer.
 */

export type Role = "student" | "volunteer" | "admin";

export type RegistrationStatus = "PENDING" | "APPROVED" | "REJECTED";

/** Where the student lives. Empty only on registrations made before the field existed. */
export type StayType = "HOSTELLER" | "DAY_SCHOLAR" | "";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  photo_url?: string | null;
}

export interface Event {
  id: string;
  name: string;
  description?: string | null;
  /** ISO 8601 date-time. */
  date: string;
  venue: string;
  /** Price in rupees. */
  price: number;
  registration_open: boolean;
  /** Optional UPI id / payment instructions shown on the register page. */
  payment_info?: string | null;
}

export interface Registration {
  id: string;
  user_id: string;
  event_id: string;
  name: string;
  email: string;
  reg_number: string;
  phone: string;
  stay_type: StayType;
  /** UPI transaction ID the student typed in. */
  transaction_id: string;
  payment_s3_key: string;
  status: RegistrationStatus;
  reject_reason?: string | null;
  checked_in: boolean;
  checked_in_at?: string | null;
  created_at: string;
  updated_at: string;
}

// ---------- Request bodies ----------

export interface CreateRegistrationInput {
  name: string;
  reg_number: string;
  phone: string;
  stay_type: StayType;
  transaction_id: string;
  payment_s3_key: string;
}

export interface UpdateEventInput {
  name?: string;
  description?: string | null;
  date?: string;
  venue?: string;
  price?: number;
  payment_info?: string | null;
}

export interface UploadUrlRequest {
  file_name: string;
  content_type: string;
  size: number;
}

export interface ListRegistrationsParams {
  status?: RegistrationStatus | "ALL";
  search?: string;
  checked_in?: boolean;
  page?: number;
  page_size?: number;
}

// ---------- Responses ----------

export interface LoginResponse {
  /** Session JWT issued by the Go backend. */
  token: string;
  user: User;
}

export interface UploadUrlResponse {
  /** Presigned S3 PUT URL. */
  upload_url: string;
  /** S3 object key: send this back as payment_s3_key. */
  key: string;
  expires_in: number;
}

export interface ViewUrlResponse {
  /** Presigned S3 GET URL (valid ~60s). */
  url: string;
  expires_in: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface QrTicket {
  qr_token: string;
  /** data:image/png;base64,... */
  image: string;
}

export interface ScanResult {
  registration: Registration;
  checked_in_at: string;
}

export interface ScanStats {
  checked_in: number;
  approved: number;
}

export interface AdminStats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  checked_in: number;
}

export interface Volunteer {
  id: string;
  email: string;
  name: string;
  role: Extract<Role, "volunteer" | "admin">;
  created_at: string;
}
