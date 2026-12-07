/**
 * Google sign-in.
 *
 * REAL MODE: set NEXT_PUBLIC_FIREBASE_* in .env.local (see .env.example) and
 * enable the Google provider in the Firebase console (Authentication > Sign-in
 * method), with this site's domain in Authorized domains. "Continue with
 * Google" then opens Google's own popup, limited to the college domain, and
 * the resulting ID token goes to POST /auth/login. The backend still verifies
 * the token and the domain; the client-side check is only for a clear message.
 *
 * DEMO MODE (no Firebase keys): the Firebase SDK is never loaded. Signing in
 * produces a fake ID token "demo:<email>", which the mock backend accepts, so
 * the team can test every role without a Firebase project.
 */
import { config } from "./config";
import { ApiError, ErrorCode } from "./errors";
import type { Auth } from "firebase/auth";

/** True when Firebase keys are set in the env. */
export const isFirebaseConfigured = Boolean(config.firebase.apiKey && config.firebase.projectId);

/** Demo mode = no Firebase keys. The login page then offers demo accounts. */
export const isDemoAuth = !isFirebaseConfigured;

/** Thrown when the user closes the Google popup: not an error worth showing. */
export class SignInCancelled extends Error {
  constructor() {
    super("Sign-in cancelled");
    this.name = "SignInCancelled";
  }
}

let authPromise: Promise<Auth> | null = null;

/** Loads the Firebase SDK on first use only, so demo mode never ships it. */
function getFirebaseAuth(): Promise<Auth> {
  authPromise ??= (async () => {
    const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
    ]);
    const app = getApps()[0] ?? initializeApp(config.firebase);
    return getAuth(app);
  })();
  return authPromise;
}

async function realGoogleSignIn(): Promise<string> {
  const auth = await getFirebaseAuth();
  const { GoogleAuthProvider, signInWithPopup, signOut } = await import("firebase/auth");
  const provider = new GoogleAuthProvider();
  // `hd` pre-selects college accounts in Google's chooser; it is a hint, not a guarantee.
  provider.setCustomParameters({ hd: config.collegeDomain, prompt: "select_account" });

  try {
    const cred = await signInWithPopup(auth, provider);
    const email = cred.user.email?.toLowerCase() ?? "";
    if (!email.endsWith(`@${config.collegeDomain}`)) {
      await signOut(auth);
      throw new ApiError(403, ErrorCode.INVALID_DOMAIN, `Use your @${config.collegeDomain} Google account. You picked ${email || "another account"}.`);
    }
    return cred.user.getIdToken();
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") throw new SignInCancelled();
    if (code === "auth/popup-blocked")
      throw new Error("Your browser blocked the Google popup. Allow popups for this site and try again.");
    if (code === "auth/network-request-failed") throw new Error("Couldn't reach Google. Check your connection and try again.");
    if (code === "auth/unauthorized-domain")
      throw new Error("This site isn't an authorized domain in Firebase yet. Add it under Authentication > Settings.");
    throw err;
  }
}

/** Demo token for an email. Only the mock backend (or a dev backend) accepts it. */
export function demoIdToken(email: string): string {
  return `demo:${email.trim().toLowerCase()}`;
}

/** Opens Google's popup and returns a Firebase ID token (real mode only). */
export async function getGoogleIdToken(): Promise<string> {
  if (!isFirebaseConfigured) {
    throw new Error("Google sign-in isn't connected yet. Add the Firebase keys to .env.local (see lib/firebase.ts).");
  }
  return realGoogleSignIn();
}

export async function firebaseSignOut(): Promise<void> {
  if (!isFirebaseConfigured || !authPromise) return;
  const [auth, { signOut }] = await Promise.all([authPromise, import("firebase/auth")]);
  await signOut(auth);
}
