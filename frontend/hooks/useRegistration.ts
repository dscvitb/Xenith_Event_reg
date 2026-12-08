"use client";

/**
 * The signed-in student's registration for the current event.
 *
 *   const { registration, loading, refresh } = useRegistration();
 *
 * registration is null when the student hasn't registered yet, and undefined
 * while loading. Waits for auth before fetching.
 */
import { api } from "@/lib/api";
import { useApi } from "./useApi";
import { useAuth } from "./useAuth";
import type { QrTicket, Registration } from "@/types";

export function useRegistration() {
  const { status, user } = useAuth();
  
  // Allow both students and admins to fetch a registration. 
  // Skip the call entirely for volunteers, since they don't register.
  const enabled = status === "authenticated" && (user?.role === "student" || user?.role === "admin");
  
  const { data, error, loading, refresh, setData } = useApi<Registration | null>(
    () => api.registrations.me(),
    [user?.id, user?.role], // Added role to dependencies in case the user switches roles
    { enabled },
  );

  return {
    registration: data,
    error,
    loading: status === "loading" || loading,
    refresh,
    /** Update locally after create/resubmit, without refetching. */
    setRegistration: setData,
    hasRegistered: !!data,
    isPending: data?.status === "PENDING",
    isApproved: data?.status === "APPROVED",
    isRejected: data?.status === "REJECTED",
  };
}

/**
 * QR ticket for an approved registration. Pass the registration status so it
 * only fetches once approved.
 */
export function useQrTicket(approved: boolean) {
  const { data, error, loading, refresh } = useApi<QrTicket>(() => api.qr.me(), [approved], {
    enabled: approved,
  });
  return { ticket: data, error, loading: approved ? loading : false, refresh };
}