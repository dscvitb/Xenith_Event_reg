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
  description: string | null;
  date: string;
  venue: string;
  price: number;
  registration_open: boolean;
  payment_info: string | null;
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
  referral: string;
  payment_s3_key: string;
  status: RegistrationStatus;
  reject_reason: string | null;
  checked_in: boolean;
  checked_in_at: string | null;
  created_at: string;
  updated_at: string;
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
  role: Role;
  created_at: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface ListRegistrationsParams {
  status?: RegistrationStatus | "ALL";
  search?: string;
  checked_in?: boolean;
  page?: number;
  page_size?: number;
}

export interface CreateRegistrationInput {
  name: string;
  reg_number: string;
  phone: string;
  stay_type: Exclude<StayType, "">;
  transaction_id: string;
  referral?: string;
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

export interface UploadUrlResponse {
  upload_url: string;
  key: string;
  expires_in: number;
}

export interface ViewUrlResponse {
  url: string;
  expires_in: number;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface QrTicket {
  qr_token: string;
  image: string;
}

export interface ScanResult {
  registration: Registration;
  checked_in_at: string | null;
}

export interface ScanStats {
  checked_in: number;
  approved: number;
}