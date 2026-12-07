"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { motion } from "motion/react";
import type { FormEvent } from "react";
import { Logo } from "@/components/Navbar";
import Presenters from "@/components/Presenters";
import { MicStand, NeonSign, Spotlight } from "@/components/Stage";
import { toast } from "@/components/ui/Toast";
import { Alert, Button, Field, Input, Modal, PageLoader } from "@/components/ui/ui";
import { useAuth } from "@/hooks/useAuth";
import { DEMO_ACCOUNTS, ROLE_HOME, config } from "@/lib/config";
import { getErrorMessage } from "@/lib/errors";
import { SignInCancelled, isDemoAuth } from "@/lib/firebase";
import { isCollegeEmail, isValidEmail, safeNextPath } from "@/lib/utils";
import type { Role, User } from "@/types";

/** Which roles may open a path, so we don't send a student to /admin after login. */
function canOpen(role: Role, path: string): boolean {
  if (path.startsWith("/admin")) return role === "admin";
  if (path.startsWith("/scan")) return role === "admin" || role === "volunteer";
  if (path.startsWith("/register") || path.startsWith("/dashboard")) return role === "student";
  return true;
}

function destinationFor(user: User, next: string | null): string {
  const safe = safeNextPath(next);
  return safe && safe !== "/login" && canOpen(user.role, safe) ? safe : ROLE_HOME[user.role];
}

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
      <Suspense fallback={<PageLoader />}>
        <LoginScreen />
      </Suspense>
    </div>
  );
}

function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const { status, user, signInWithEmail, signInWithGoogle } = useAuth();

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Already signed in (e.g. opened /login in a new tab): move on.
  useEffect(() => {
    if (status === "authenticated" && user && !busy) {
      router.replace(destinationFor(user, next));
    }
  }, [status, user, next, router, busy]);

  async function finish(signIn: () => Promise<User>, key: string) {
    setFormError(null);
    setBusy(key);
    try {
      const u = await signIn();
      toast.success(`Signed in as ${u.email}`);
      router.replace(destinationFor(u, next));
    } catch (err) {
      // Closing Google's popup isn't an error: just let them try again.
      if (!(err instanceof SignInCancelled)) setFormError(getErrorMessage(err));
      setBusy(null);
    }
  }

  function handleGoogle() {
    if (isDemoAuth) setPickerOpen(true);
    else void finish(signInWithGoogle, "google");
  }

  function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!isValidEmail(value)) return setEmailError("Enter a valid email address.");
    if (!isCollegeEmail(value)) return setEmailError(`Use your @${config.collegeDomain} email.`);
    setEmailError(null);
    void finish(() => signInWithEmail(value), "email");
  }

  const settling = status === "loading" || (status === "authenticated" && !busy);

  return (
    <>
      {/* The stage (desktop) */}
      <section className="brick-wall relative isolate hidden flex-1 flex-col justify-between overflow-hidden px-14 py-10 lg:flex">
        <Spotlight restX={0.62} restY={0.78} />
        <div className="relative flex items-center justify-between gap-6">
          <Logo />
          <Presenters size="sm" />
        </div>
        <div className="relative flex items-end justify-between gap-8">
          <p className="text-[clamp(6rem,10vw,10rem)]">
            <NeonSign delay={0.2}>Take a</NeonSign>
            <motion.span
              className="font-display block text-silver"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.3, type: "spring", stiffness: 200, damping: 18 }}
            >
              seat
            </motion.span>
          </p>
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <MicStand className="h-[min(48vh,26rem)] w-auto" />
          </motion.div>
        </div>
        <p className="caps relative text-[0.6875rem] text-muted">Xenith 2.0 · a stand-up comedy night by DSC, VIT Bhopal</p>
      </section>

      {/* Form side */}
      <section className="relative flex flex-1 flex-col border-mist bg-surface px-5 py-8 sm:px-10 lg:max-w-[34rem] lg:border-l lg:px-14 lg:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 lg:hidden">
          <Logo />
          <Presenters size="sm" label={false} />
        </div>

        <motion.div
          className="my-auto w-full max-w-sm py-12 lg:py-0"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          {settling ? (
            <PageLoader label="Checking your session" />
          ) : (
            <>
              <h1 className="text-[clamp(3.5rem,14vw,5rem)]">
                <span className="neon lg:hidden">Sign in</span>
                <span className="font-display hidden text-ink lg:inline">Sign in</span>
              </h1>
              <p className="mt-4 text-ink-soft">
                Use your <span className="font-semibold text-ink">@{config.collegeDomain}</span> Google account.
                Volunteers and admins: use the email your admin added.
              </p>

              {formError && (
                <Alert tone="danger" title="Couldn't sign you in" className="mt-6">
                  {formError}
                </Alert>
              )}

              <button
                type="button"
                onClick={handleGoogle}
                disabled={!!busy}
                aria-busy={busy === "google" || undefined}
                className="caps group mt-8 flex h-14 w-full items-center justify-center gap-3 rounded-full bg-white px-6 text-[0.8125rem] text-[#1f1f1f] shadow-[0_10px_30px_-14px_rgb(0_0_0/0.9)] transition-[box-shadow,transform,background-color] duration-300 hover:bg-[#f2f2f2] hover:shadow-[0_0_0_1px_rgb(255_255_255/0.5),0_14px_36px_-12px_rgb(255_62_154/0.45)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy === "google" ? <Spinner /> : <GoogleIcon />}
                Continue with Google
              </button>

              {isDemoAuth && (
                <>
                  <div className="my-7 flex items-center gap-4" aria-hidden>
                    <span className="h-px flex-1 bg-mist" />
                    <span className="caps text-[0.625rem] text-muted">or</span>
                    <span className="h-px flex-1 bg-mist" />
                  </div>

                  <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
                    <Field label="College email" error={emailError}>
                      {(props) => (
                        <Input
                          {...props}
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          placeholder={`yourname@${config.collegeDomain}`}
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (emailError) setEmailError(null);
                          }}
                        />
                      )}
                    </Field>
                    <Button type="submit" variant="secondary" fullWidth size="lg" loading={busy === "email"} disabled={!!busy}>
                      Continue with email
                    </Button>
                  </form>

                  <p className="mt-8 border-t border-mist pt-5 text-sm leading-relaxed text-muted">
                    <span className="font-semibold text-ink-soft">Demo mode.</span> Google sign-in isn&apos;t
                    connected to Firebase yet, so the Google button lets you pick a demo student, volunteer or admin.
                  </p>
                </>
              )}
            </>
          )}
        </motion.div>

        <Modal
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          title="Choose an account"
          description="Demo sign-in: Google isn't connected yet, so these test accounts stand in for your college Google account."
        >
          <ul className="space-y-2">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => {
                    setPickerOpen(false);
                    void finish(() => signInWithEmail(a.email), "google");
                  }}
                  className="flex w-full items-center gap-4 rounded-xl border border-mist px-4 py-3 text-left transition-colors hover:border-neon hover:bg-fog disabled:opacity-50"
                >
                  <span
                    aria-hidden
                    className="font-display grid size-10 shrink-0 place-items-center rounded-full border border-mist bg-fog text-xl text-spot"
                  >
                    {a.label.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Demo {a.label.toLowerCase()}</span>
                    <span className="block truncate font-mono text-xs text-muted">{a.email}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>

        <Link href="/" className="caps self-start text-[0.6875rem] text-muted underline-offset-4 hover:text-neon-hot hover:underline">
          Back to the show
        </Link>
      </section>
    </>
  );
}

/** Google's "G" mark in its official colours. */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function Spinner() {
  return <span aria-hidden className="size-5 animate-spin rounded-full border-2 border-[#1f1f1f]/25 border-t-[#1f1f1f]" />;
}
