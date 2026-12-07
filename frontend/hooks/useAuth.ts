"use client";

/**
 * Current user + role, shared across the app without a provider.
 *
 *   const { user, role, status, signOut } = useAuth();
 *
 * status is "loading" on the server and during the first client render, then
 * "authenticated" or "unauthenticated". Always handle "loading" before
 * redirecting, or users get bounced to /login on refresh.
 */
import { useCallback, useSyncExternalStore } from "react";
import { api, clearSession, getSessionToken, onUnauthorized, setSession } from "@/lib/api";
import { demoIdToken, firebaseSignOut, getGoogleIdToken } from "@/lib/firebase";
import type { Role, User } from "@/types";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthState {
  status: AuthStatus;
  user: User | null;
}

const USER_CACHE_KEY = "xenith_user";
const SERVER_STATE: AuthState = { status: "loading", user: null };

let state: AuthState = SERVER_STATE;
let initialized = false;
const listeners = new Set<() => void>();

function setState(next: AuthState) {
  state = next;
  if (typeof window !== "undefined") {
    if (next.user) window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(next.user));
    else if (next.status === "unauthenticated") window.localStorage.removeItem(USER_CACHE_KEY);
  }
  listeners.forEach((l) => l());
}

function readCachedUser(): User | null {
  try {
    const raw = window.localStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

/** Runs once in the browser: restore the session and re-check it with the API. */
function init() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  onUnauthorized(() => {
    clearSession();
    setState({ status: "unauthenticated", user: null });
  });

  const token = getSessionToken();
  if (!token) {
    clearSession();
    setState({ status: "unauthenticated", user: null });
    return;
  }

  // Show the cached user immediately, then revalidate.
  const cached = readCachedUser();
  if (cached) {
    // Re-mirror the routing cookies first: if the browser dropped them but kept
    // localStorage, proxy.ts would bounce every redirect back to /login.
    setSession(token, cached.role);
    setState({ status: "authenticated", user: cached });
  }

  api.auth
    .me()
    .then((user) => {
      setSession(token, user.role);
      setState({ status: "authenticated", user });
    })
    .catch(() => {
      // 401 is handled by onUnauthorized. On a network error keep the cached
      // user so a flaky connection doesn't sign anyone out.
      if (!cached && state.status === "loading") {
        setState({ status: "unauthenticated", user: null });
      }
    });

  // Keep tabs in sync: signing out in one tab signs out the others.
  window.addEventListener("storage", (e) => {
    if (e.key === USER_CACHE_KEY) {
      const user = readCachedUser();
      state = user ? { status: "authenticated", user } : { status: "unauthenticated", user: null };
      listeners.forEach((l) => l());
    }
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  init();
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;
const getServerSnapshot = () => SERVER_STATE;

async function completeLogin(idToken: string): Promise<User> {
  const { token, user } = await api.auth.login(idToken);
  setSession(token, user.role);
  setState({ status: "authenticated", user });
  return user;
}

/** Demo mode: sign in as any college email. */
export function signInWithEmail(email: string): Promise<User> {
  return completeLogin(demoIdToken(email));
}

/** Real mode: Google popup via Firebase, then exchange for a session. */
export async function signInWithGoogle(): Promise<User> {
  return completeLogin(await getGoogleIdToken());
}

export async function signOut(): Promise<void> {
  try {
    if (getSessionToken()) await api.auth.logout();
  } catch {
    /* ignore: we clear locally anyway */
  }
  await firebaseSignOut().catch(() => {});
  clearSession();
  setState({ status: "unauthenticated", user: null });
}

/** Re-fetch /auth/me (e.g. after an admin changes your role). */
export async function refreshUser(): Promise<User | null> {
  if (!getSessionToken()) return null;
  const user = await api.auth.me();
  setState({ status: "authenticated", user });
  return user;
}

export function useAuth() {
  const { status, user } = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const hasRole = useCallback((...roles: Role[]) => !!user && roles.includes(user.role), [user]);

  return {
    user,
    role: user?.role ?? null,
    status,
    isLoading: status === "loading",
    isAuthenticated: status === "authenticated",
    hasRole,
    signInWithEmail,
    signInWithGoogle,
    signOut,
    refresh: refreshUser,
  };
}
