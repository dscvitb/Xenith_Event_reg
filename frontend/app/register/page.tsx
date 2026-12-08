"use client";

/**
 * Register — two steps in one form:
 *   Step 1 · Your details  →  Continue to payment
 *   Step 2 · Pay the entry fee (price + QR + transaction ID + screenshot) → Submit
 *
 * "Continue" validates the details before moving on; "Submit" validates
 * everything and jumps back to step 1 if a detail field is wrong.
 * Also handles resubmitting after a rejection (form comes back pre-filled).
 */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Image from "next/image";
import ProtectedRoute from "@/components/ProtectedRoute";
import { toast } from "@/components/ui/Toast";
import {
  Alert,
  Arrow,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  Container,
  EmptyState,
  Field,
  Input,
  Label,
  PageHeader,
  PageLoader,
  Select,
} from "@/components/ui/ui";
import { useAuth } from "@/hooks/useAuth";
import { useEvent } from "@/hooks/useEvent";
import { useRegistration } from "@/hooks/useRegistration";
import { api } from "@/lib/api";
import { ErrorCode, getErrorMessage, isApiError } from "@/lib/errors";
import {
  cn,
  formatBytes,
  formatPrice,
  normalizePhone,
  normalizeRegNumber,
  validateName,
  validatePhone,
  validateRegNumber,
  validateScreenshot,
} from "@/lib/utils";
import type { Event, Registration } from "@/types";

type Errors = Record<string, string>;
// Order matches the visual order of the fields (used for focus-on-first-error).
const FIELD_KEYS = [
  "name",
  "reg_number",
  "phone",
  "stay_type",
  "transaction_id",
  "referral",
  "payment_s3_key",
];

const STAY_TYPES = [
  { value: "HOSTELLER", label: "Hosteller" },
  { value: "DAY_SCHOLAR", label: "Day Scholar" },
] as const;

const ORIGINAL_PRICE = 799;
const OFFER_PRICE = 499;

/** UPI transaction IDs are alphanumeric; keep it lenient but non-empty. */
function validateTransactionId(v: string): string | null {
  const t = v.trim();
  if (!t) return "Enter the UPI transaction ID.";
  if (!/^[A-Za-z0-9]{6,40}$/.test(t))
    return "Use the alphanumeric ID from your UPI app (6–40 characters).";
  return null;
}

export default function RegisterPage() {
  return (
    <ProtectedRoute roles={["student", "admin"]}>
      <RegisterFlow />
    </ProtectedRoute>
  );
}

function RegisterFlow() {
  const { event, loading: eventLoading, error: eventError, refresh } = useEvent();
  const { registration, loading: regLoading } = useRegistration();

  if ((eventLoading && !event) || (regLoading && registration === undefined)) return <PageLoader />;

  if (!event) {
    return (
      <Container className="py-16">
        <Alert
          tone="danger"
          title="Couldn't load the event"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refresh()}>
              Retry
            </Button>
          }
        >
          {getErrorMessage(eventError)}
        </Alert>
      </Container>
    );
  }

  if (registration && registration.status !== "REJECTED") {
    return (
      <Container className="py-16">
        <EmptyState
          title="You're already registered"
          description="Your registration and ticket live on your dashboard."
          action={<ButtonLink href="/dashboard">Open my ticket</ButtonLink>}
        />
      </Container>
    );
  }

  if (!event.registration_open) {
    return (
      <Container className="py-16">
        <EmptyState
          title="Registration is closed"
          description="The organisers have stopped taking new registrations."
          action={
            <ButtonLink href="/" variant="secondary">
              Back to the show
            </ButtonLink>
          }
        />
      </Container>
    );
  }

  return <RegisterForm event={event} previous={registration ?? null} />;
}

type Step = 1 | 2;

function RegisterForm({ event, previous }: { event: Event; previous: Registration | null }) {
  const router = useRouter();
  const { user } = useAuth();
  const { setRegistration } = useRegistration();

  const prevStayType = (previous as (Registration & { stay_type?: string }) | null)?.stay_type ?? "";
  const prevTxnId =
    (previous as (Registration & { transaction_id?: string }) | null)?.transaction_id ?? "";

  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState({
    name: previous?.name ?? user?.name ?? "",
    reg_number: previous?.reg_number ?? "",
    stay_type: prevStayType,
    phone: previous?.phone ?? "",
    transaction_id: prevTxnId,
    referral: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const previewRef = useRef<string | null>(null);
  /** Remember a finished upload so a failed submit doesn't upload the file twice. */
  const uploaded = useRef<{ file: File; key: string } | null>(null);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  }

  function focusFirst(bad: Errors) {
    document.getElementById(`reg-${FIELD_KEYS.find((k) => bad[k])}`)?.focus();
  }

  function goToStep(next: Step) {
    setStep(next);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Step 1 → 2: validate the details only. */
  function handleContinue() {
    const found: Errors = {};
    const checks: Array<[string, string | null]> = [
      ["name", validateName(form.name)],
      ["reg_number", validateRegNumber(form.reg_number)],
      ["phone", validatePhone(form.phone)],
      ["stay_type", form.stay_type ? null : "Select hosteller or day scholar."],
    ];
    for (const [k, msg] of checks) if (msg) found[k] = msg;
    setErrors((e) => ({ ...e, ...found }));
    if (Object.keys(found).length) {
      focusFirst(found);
      return;
    }
    goToStep(2);
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    const problem = f ? validateScreenshot(f) : null;
    if (!f || problem) {
      setFile(null);
      setPreview(null);
      setErrors((er) => ({ ...er, payment_s3_key: problem ?? "" }));
      e.target.value = "";
      return;
    }
    previewRef.current = URL.createObjectURL(f);
    setFile(f);
    setPreview(previewRef.current);
    setErrors((er) => ({ ...er, payment_s3_key: "" }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    // Validate everything (details + transaction id + screenshot).
    const found: Errors = {};
    const checks: Array<[string, string | null]> = [
      ["name", validateName(form.name)],
      ["reg_number", validateRegNumber(form.reg_number)],
      ["phone", validatePhone(form.phone)],
      ["stay_type", form.stay_type ? null : "Select hosteller or day scholar."],
      ["transaction_id", validateTransactionId(form.transaction_id)],
      ["payment_s3_key", validateScreenshot(file)],
    ];
    for (const [k, msg] of checks) if (msg) found[k] = msg;
    setErrors(found);

    if (Object.keys(found).length) {
      // Something in step 1 is wrong → send them back there.
      const detailsBad = ["name", "reg_number", "phone", "stay_type"].some((k) => found[k]);
      if (detailsBad) goToStep(1);
      focusFirst(found);
      return;
    }

    setSubmitting(true);
    setProgress(0);
    try {
      let key = uploaded.current && uploaded.current.file === file ? uploaded.current.key : null;
      if (!key) {
        key = await api.payments.upload(file!, setProgress);
        uploaded.current = { file: file!, key };
      }
      const reg = await api.registrations.create({
        name: form.name.trim(),
        reg_number: normalizeRegNumber(form.reg_number),
        stay_type: form.stay_type,
        phone: normalizePhone(form.phone),
        transaction_id: form.transaction_id.trim(),
        referral: form.referral.trim() || undefined,
        payment_s3_key: key,
      } as Parameters<typeof api.registrations.create>[0]);
      setRegistration(reg);
      toast.success("Registration submitted", "An organiser will check your payment.");
      router.push("/dashboard");
    } catch (err) {
      if (isApiError(err) && err.code === ErrorCode.VALIDATION && err.details && typeof err.details === "object") {
        const d = err.details as Errors;
        if (d.payment_s3_key) uploaded.current = null;
        const shown = Object.fromEntries(FIELD_KEYS.filter((k) => d[k]).map((k) => [k, d[k]]));
        setErrors(shown);
        if (["name", "reg_number", "phone", "stay_type"].some((k) => shown[k])) goToStep(1);
        toast.error("Check the highlighted fields", err.message);
      } else {
        toast.error("Couldn't submit", getErrorMessage(err));
      }
      setSubmitting(false);
      setProgress(null);
    }
  }

  return (
    <Container className="py-10 sm:py-14">
      <PageHeader
        title={previous ? "Submit again" : "Register"}
        description={`${event.name} · entry ${formatPrice(OFFER_PRICE)}`}
      />

      <div className="mx-auto max-w-2xl space-y-6">
        {previous?.reject_reason && (
          <Alert tone="danger" title="Last time it was rejected">
            {previous.reject_reason}
          </Alert>
        )}

        {/* Step indicator */}
        <ol className="flex items-center gap-3" aria-label="Registration steps">
          <StepPip n={1} label="Details" state={step === 1 ? "current" : "done"} />
          <div className={cn("h-px flex-1 rounded-full", step === 2 ? "bg-neon" : "bg-mist")} aria-hidden />
          <StepPip n={2} label="Payment" state={step === 2 ? "current" : "todo"} />
        </ol>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* ── Step 1 · Details ───────────────────────────────────── */}
          {step === 1 && (
            <Card>
              <CardHeader title="Your details" description={`Signed in as ${user?.email ?? ""}`} />
              <CardBody>
                <div className="space-y-5">
                  <Field label="Full name" required error={errors.name}>
                    {(p) => (
                      <Input
                        {...p}
                        id="reg-name"
                        autoComplete="name"
                        value={form.name}
                        maxLength={80}
                        onChange={(e) => set("name", e.target.value)}
                      />
                    )}
                  </Field>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Registration number" required error={errors.reg_number} hint="Like 23BCE10123">
                      {(p) => (
                        <Input
                          {...p}
                          id="reg-reg_number"
                          autoCapitalize="characters"
                          autoComplete="off"
                          className="font-mono uppercase"
                          value={form.reg_number}
                          onChange={(e) => set("reg_number", e.target.value)}
                        />
                      )}
                    </Field>
                    <Field label="Phone" required error={errors.phone} hint="10-digit mobile number">
                      {(p) => (
                        <Input
                          {...p}
                          id="reg-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          className="tabular"
                          value={form.phone}
                          onChange={(e) => set("phone", e.target.value)}
                        />
                      )}
                    </Field>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Hosteller / Day Scholar" required error={errors.stay_type}>
                      {(p) => (
                        <Select
                          {...p}
                          id="reg-stay_type"
                          value={form.stay_type}
                          onChange={(e) => set("stay_type", e.target.value)}
                        >
                          <option value="">Select</option>
                          {STAY_TYPES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    <Field label="Referral code" error={errors.referral} hint="Optional. If a club member referred you.">
                      {(p) => (
                        <Input
                          {...p}
                          id="reg-referral"
                          autoComplete="off"
                          value={form.referral}
                          maxLength={50}
                          onChange={(e) => set("referral", e.target.value)}
                        />
                      )}
                    </Field>
                  </div>

                  <Button type="button" size="lg" fullWidth onClick={handleContinue}>
                    Continue to payment
                    <Arrow />
                  </Button>
                </div>
              </CardBody>
            </Card>
          )}

          {/* ── Step 2 · Payment ───────────────────────────────────── */}
          {step === 2 && (
            <Card>
              <CardHeader title="Pay the entry fee" description="Scan the QR, then enter the transaction ID and upload the screenshot" />
              <CardBody>
                <div className="space-y-5">
                  {/* Price + QR */}
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-3">
                        <span className="font-display tabular text-2xl text-muted line-through">
                          {formatPrice(ORIGINAL_PRICE)}
                        </span>
                        <span className="font-display tabular text-5xl text-spot">
                          {formatPrice(OFFER_PRICE)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-neon">
                        Special offer — you save {formatPrice(ORIGINAL_PRICE - OFFER_PRICE)}
                      </p>
                      <p className="mt-3 leading-relaxed text-ink-soft">
                        {event.payment_info || "Scan the QR with any UPI app to pay the entry fee."}
                      </p>
                    </div>

                    <div className="shrink-0 self-center rounded-2xl border border-mist bg-white p-3 shadow-sm ring-1 ring-black/5">
                      <Image
                        src="/payment/qrcode.png"
                        alt="UPI QR code for payment"
                        width={200}
                        height={200}
                        className="rounded-lg"
                        priority
                      />
                      <p className="caps mt-2 text-center text-[0.6875rem] text-muted">Scan to pay</p>
                    </div>
                  </div>

                  <p className="text-sm text-muted">
                    After paying, enter the transaction ID shown in your UPI app, then upload the
                    screenshot that shows the amount and the transaction ID.
                  </p>

                  {/* Transaction ID */}
                  <Field
                    label="UPI transaction ID"
                    required
                    error={errors.transaction_id}
                    hint="Copy it from your UPI app's payment confirmation (e.g. 1234567890ABCD)"
                  >
                    {(p) => (
                      <Input
                        {...p}
                        id="reg-transaction_id"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        className="font-mono uppercase tabular"
                        maxLength={40}
                        value={form.transaction_id}
                        onChange={(e) => set("transaction_id", e.target.value)}
                      />
                    )}
                  </Field>

                  {/* Screenshot */}
                  <div>
                    <Label htmlFor="reg-payment_s3_key">
                      Payment screenshot <span className="ml-1 text-signal" aria-hidden>*</span>
                    </Label>
                    <label
                      htmlFor="reg-payment_s3_key"
                      className={cn(
                        "flex cursor-pointer flex-col items-center gap-3 rounded-xl border border-dashed bg-surface px-4 py-8 text-center transition-colors",
                        "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-spot",
                        errors.payment_s3_key ? "border-signal" : "border-mist hover:border-rain",
                      )}
                    >
                      <input
                        id="reg-payment_s3_key"
                        type="file"
                        accept="image/jpeg,image/png"
                        className="sr-only"
                        disabled={submitting}
                        aria-invalid={errors.payment_s3_key ? true : undefined}
                        aria-describedby="reg-shot-msg"
                        onChange={onFile}
                      />
                      {preview && file ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                          <img
                            src={preview}
                            alt="Your payment screenshot"
                            className="max-h-72 rounded-lg border border-mist object-contain"
                          />
                          <span className="text-sm text-ink-soft">
                            {file.name} · <span className="tabular">{formatBytes(file.size)}</span>
                          </span>
                          <span className="caps text-[0.6875rem] text-muted">Tap to choose another</span>
                        </>
                      ) : (
                        <>
                          <span className="font-display text-3xl">Choose screenshot</span>
                          <span className="text-sm text-muted">JPG or PNG, up to 5 MB</span>
                        </>
                      )}
                    </label>
                    <p
                      id="reg-shot-msg"
                      className={cn("mt-2 text-sm", errors.payment_s3_key ? "text-signal" : "text-muted")}
                    >
                      {errors.payment_s3_key || "It must show the amount and the transaction ID."}
                    </p>
                    {submitting && progress !== null && progress < 100 && (
                      <div
                        className="mt-3"
                        role="progressbar"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Upload progress"
                      >
                        <div className="h-1.5 overflow-hidden rounded-full bg-fog">
                          <div
                            className="h-full rounded-full bg-neon transition-[width] duration-200"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <p className="tabular mt-1.5 text-xs text-muted">Uploading {progress}%</p>
                      </div>
                    )}
                  </div>

                  <Alert tone="warning" title="An organiser checks your payment">
                    No ticket is issued until a person has seen your transaction ID and screenshot.
                    You can follow the status on your dashboard.
                  </Alert>

                  <div className="flex flex-col gap-3 sm:flex-row-reverse">
                    <Button type="submit" size="lg" fullWidth loading={submitting}>
                      {previous ? "Submit again" : "Submit registration"}
                      {!submitting && <Arrow />}
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      variant="secondary"
                      className="sm:w-auto"
                      disabled={submitting}
                      onClick={() => goToStep(1)}
                    >
                      Back
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}
        </form>
      </div>
    </Container>
  );
}

/** Small numbered pip used in the step indicator. */
function StepPip({
  n,
  label,
  state,
}: {
  n: number;
  label: string;
  state: "current" | "done" | "todo";
}) {
  return (
    <li
      className="flex items-center gap-2"
      aria-current={state === "current" ? "step" : undefined}
    >
      <span
        className={cn(
          "tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
          state === "current" && "border-neon bg-neon text-ink",
          state === "done" && "border-neon bg-transparent text-neon",
          state === "todo" && "border-mist bg-transparent text-muted",
        )}
      >
        {state === "done" ? "✓" : n}
      </span>
      <span
        className={cn(
          "caps text-[0.6875rem]",
          state === "current" ? "text-ink" : "text-muted",
        )}
      >
        {label}
      </span>
    </li>
  );
}