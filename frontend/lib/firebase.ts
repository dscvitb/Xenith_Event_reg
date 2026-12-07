/**
 * Google sign-in.
 *
 * DEMO MODE (default): Firebase is not installed. Signing in produces a fake
 * ID token "demo:<email>", which the mock backend accepts. This lets the whole
 * team build and test every role without a Firebase project.
 *
 * REAL MODE: once the Firebase project exists,
 *   1. pnpm add firebase
 *   2. fill NEXT_PUBLIC_FIREBASE_* in .env.local
 *   3. replace `realGoogleSignIn` below with:
 *
 *      import { initializeApp, getApps } from "firebase/app";
 *      import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
 *
 *      const app = getApps()[0] ?? initializeApp(config.firebase);
 *      const auth = getAuth(app);
 *
 *      async function realGoogleSignIn(): Promise<string> {
 *        const provider = new GoogleAuthProvider();
 *        provider.setCustomParameters({ hd: config.collegeDomain, prompt: "select_account" });
 *        const cred = await signInWithPopup(auth, provider);
 *        return cred.user.getIdToken();
 *      }
 *      async function realSignOut() { await signOut(auth); }
 *
 * Everything else (useAuth, the login page, lib/api) stays the same: they only
 * see "give me an ID token" and pass it to POST /auth/login.
 */
import { config } from "./config";

/** True when Firebase keys are set in the env. */
export const isFirebaseConfigured = Boolean(config.firebase.apiKey && config.firebase.projectId);

/** Demo mode = no Firebase keys. The login page then shows an email field and demo accounts. */
export const isDemoAuth = !isFirebaseConfigured;

async function realGoogleSignIn(): Promise<string> {
  throw new Error(
    "Firebase keys are set but the Firebase SDK isn't wired yet. See the instructions at the top of lib/firebase.ts.",
  );
}

async function realSignOut(): Promise<void> {
  /* no-op until Firebase is wired */
}

/** Demo token for an email. Only the mock backend (or a dev backend) accepts it. */
export function demoIdToken(email: string): string {
  return `demo:${email.trim().toLowerCase()}`;
}

/** Opens the Google popup and returns a Firebase ID token. */
export async function getGoogleIdToken(): Promise<string> {
  return realGoogleSignIn();
}

export async function firebaseSignOut(): Promise<void> {
  if (isFirebaseConfigured) await realSignOut();
}
