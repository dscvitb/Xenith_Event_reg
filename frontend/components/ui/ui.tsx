"use client";

/**
 * Shared UI kit. Import from "@/components/ui/ui".
 *
 * World: Neon Late Show. Night ground, house-light text, pink neon for the one
 * action that matters, spotlight amber for "waiting". Pill controls like tubes.
 * States read by form as well as colour: solid = approved, dashed = pending,
 * struck through = rejected. Tokens live in app/globals.css.
 */
import Link from "next/link";
import { forwardRef, useEffect, useId, useRef } from "react";
import { motion } from "motion/react";
import type {
  ButtonHTMLAttributes,
  ComponentProps,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { STATUS_LABEL, cn } from "@/lib/utils";
import type { RegistrationStatus } from "@/types";

// ---------- Button ----------

type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger" | "success";
type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "caps group/button inline-flex items-center justify-center gap-2.5 whitespace-nowrap select-none rounded-full " +
  "transition-[background-color,color,border-color,box-shadow,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] " +
  "active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:active:scale-100";

const buttonVariants: Record<ButtonVariant, string> = {
  // The lit tube: the one action that matters on a screen.
  primary:
    "bg-neon text-paper shadow-[0_8px_24px_-10px_rgb(255_62_154/0.7)] " +
    "hover:bg-neon-hot hover:shadow-[0_0_0_1px_rgb(255_112_180/0.6),0_10px_34px_-6px_rgb(255_62_154/0.75)]",
  accent: "bg-spot text-paper hover:bg-[color-mix(in_oklab,var(--color-spot),white_20%)] hover:shadow-[0_10px_30px_-10px_rgb(255_196_107/0.7)]",
  success: "bg-success text-paper hover:bg-[color-mix(in_oklab,var(--color-success),white_20%)] hover:shadow-[0_10px_30px_-10px_rgb(99_242_196/0.6)]",
  // An unlit tube: outline that warms to pink.
  secondary:
    "border border-ink/30 text-ink hover:border-neon hover:text-neon-core hover:shadow-[0_0_22px_-6px_rgb(255_62_154/0.7)]",
  ghost: "text-muted hover:text-ink underline-offset-4 hover:underline",
  danger: "bg-signal text-paper hover:bg-[color-mix(in_oklab,var(--color-signal),white_18%)] hover:shadow-[0_10px_30px_-10px_rgb(255_107_90/0.7)]",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[0.6875rem]",
  md: "h-11 px-6 text-[0.75rem]",
  lg: "h-14 px-8 text-[0.8125rem]",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(buttonBase, buttonVariants[variant], buttonSizes[size], variant === "ghost" && "px-1", className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, fullWidth, className, children, disabled, type = "button", style, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, cn(fullWidth && "w-full", className))}
      style={style}
      {...rest}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
});

/** A Next.js <Link> styled as a button. */
export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth,
  className,
  style,
  ...rest
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; fullWidth?: boolean }) {
  return (
    <Link
      className={buttonClass(variant, size, cn(fullWidth && "w-full", className))}
      style={style}
      {...rest}
    />
  );
}

/** Arrow drawn to match the 1.5px rule weight; nudges forward on button hover. */
export function Arrow({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 12"
      className={cn("h-3 w-5 transition-transform duration-300 group-hover/button:translate-x-1", className)}
      fill="none"
      aria-hidden
    >
      <path d="M0 6h18M13 1l5 5-5 5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

// ---------- Layout ----------

export function Container({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-5xl px-5 sm:px-8", className)} {...rest} />;
}

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-mist bg-surface", className)} {...rest} />;
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-mist px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 className="caps text-[0.8125rem] text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-5", className)} {...rest} />;
}

/** Page title set in the display voice. */
export function PageHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-mist pb-6", className)}>
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(2.75rem,7vw,4.5rem)] text-balance text-ink">{title}</h1>
        {description && <p className="mt-3 max-w-xl text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

// ---------- Form controls ----------

const controlBase =
  "block w-full rounded-xl border bg-surface px-4 text-[0.9375rem] text-ink placeholder:text-muted " +
  "transition-[border-color,box-shadow] duration-300 focus:outline-none focus-visible:outline-none " +
  "disabled:bg-fog disabled:text-muted";

function controlClass(invalid: boolean | undefined, className?: string) {
  return cn(
    controlBase,
    invalid
      ? "border-signal focus:shadow-[0_0_0_3px_rgb(255_107_90/0.25)]"
      : "border-mist hover:border-rain focus:border-neon focus:shadow-[0_0_0_3px_rgb(255_62_154/0.22)]",
    className,
  );
}

export function Label({ className, ...rest }: ComponentProps<"label">) {
  return <label className={cn("caps mb-2 block text-[0.6875rem] text-ink-soft", className)} {...rest} />;
}

/**
 * Label + control + hint/error. Wires up htmlFor and aria-describedby.
 *
 *   <Field label="Phone" error={errors.phone}>
 *     {(props) => <Input {...props} value={phone} onChange={...} />}
 *   </Field>
 */
export function Field({
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: (props: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={className}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="ml-1 text-signal" aria-hidden>
            *
          </span>
        )}
      </Label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error || hint ? msgId : undefined,
      })}
      {error ? (
        <p id={msgId} className="mt-2 text-sm text-signal">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="mt-2 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...rest }, ref) {
    const isInvalid = invalid ?? rest["aria-invalid"] === true;
    return <input ref={ref} className={controlClass(isInvalid, cn("h-12", className))} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, invalid, children, ...rest }, ref) {
    const isInvalid = invalid ?? rest["aria-invalid"] === true;
    return (
      <div className="relative">
        <select ref={ref} className={controlClass(isInvalid, cn("h-12 appearance-none pr-10", className))} {...rest}>
          {children}
        </select>
        <svg
          viewBox="0 0 12 8"
          className="pointer-events-none absolute right-4 top-1/2 h-2 w-3 -translate-y-1/2 text-muted"
          fill="none"
          aria-hidden
        >
          <path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </div>
    );
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, ...rest }, ref) {
  const isInvalid = invalid ?? rest["aria-invalid"] === true;
  return <textarea ref={ref} className={controlClass(isInvalid, cn("min-h-28 py-3", className))} {...rest} />;
});

// ---------- Feedback ----------

type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

const badgeTones: Record<Tone, string> = {
  neutral: "border-mist text-muted",
  primary: "border-neon bg-neon text-paper",
  success: "border-success bg-success text-paper",
  warning: "border-dashed border-spot text-spot",
  danger: "border-signal text-signal",
  info: "border-silver/60 text-silver",
};

export function Badge({ tone = "neutral", className, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "caps inline-flex h-6 items-center gap-1.5 rounded-full border-[1.5px] px-2.5 text-[0.625rem] leading-none",
        badgeTones[tone],
        className,
      )}
      {...rest}
    />
  );
}

/** Approved = solid mint, Pending = dashed amber outline, Rejected = struck through. */
export function StatusBadge({ status, className }: { status: RegistrationStatus; className?: string }) {
  if (status === "APPROVED") return <Badge tone="success" className={className}>{STATUS_LABEL.APPROVED}</Badge>;
  if (status === "PENDING") return <Badge tone="warning" className={className}>{STATUS_LABEL.PENDING}</Badge>;
  return (
    <Badge tone="danger" className={className}>
      <span className="line-through decoration-[1.5px]">{STATUS_LABEL.REJECTED}</span>
    </Badge>
  );
}

export function CheckedInBadge({ checkedIn, className }: { checkedIn: boolean; className?: string }) {
  return checkedIn ? (
    <Badge tone="success" className={className}>
      Checked in
    </Badge>
  ) : (
    <Badge tone="neutral" className={className}>
      Not checked in
    </Badge>
  );
}

const alertTones: Record<Exclude<Tone, "neutral" | "primary">, { box: string; title: string }> = {
  success: { box: "border-success/70", title: "text-success" },
  warning: { box: "border-dashed border-spot/80", title: "text-spot" },
  danger: { box: "border-signal/80", title: "text-signal" },
  info: { box: "border-mist bg-fog", title: "text-ink" },
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: keyof typeof alertTones;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const t = alertTones[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex items-start gap-4 rounded-xl border bg-surface px-4 py-3.5 text-sm", t.box, className)}
    >
      <div className="min-w-0 flex-1">
        {title && <p className={cn("caps text-[0.6875rem]", t.title)}>{title}</p>}
        {children && <div className={cn(title ? "mt-1.5" : null, "leading-relaxed text-ink-soft")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

/** Three bulbs chasing, like a marquee border. */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span
      className={cn("inline-flex size-5 items-center justify-center gap-[3px]", className)}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-[22%] animate-pulse rounded-full bg-current"
          style={{ animationDelay: `${i * 160}ms`, animationDuration: "900ms" }}
        />
      ))}
    </span>
  );
}

/** Centered loader for a whole page or section. */
export function PageLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-neon">
      <Spinner className="size-8" />
      <p className="caps text-[0.6875rem] text-muted" role="status">
        {label}
      </p>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-fog", className)} aria-hidden />;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-16 text-center", className)}>
      {icon && <div className="mb-4 text-spot">{icon}</div>}
      <p className="font-display text-4xl text-balance">{title}</p>
      {description && <p className="mt-3 max-w-sm text-muted">{description}</p>}
      {action && <div className="mt-7">{action}</div>}
    </div>
  );
}

/** Label/value pair for detail views. */
export function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-mist py-3 text-sm last:border-b-0">
      <dt className="caps text-[0.6875rem] text-muted">{label}</dt>
      <dd className="tabular text-right font-semibold text-ink break-all">{children}</dd>
    </div>
  );
}

// ---------- Modal ----------

/**
 * Accessible modal using the native <dialog>. Escape and backdrop click close it.
 *
 *   <Modal open={open} onClose={() => setOpen(false)} title="Reject registration">...</Modal>
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto overscroll-contain bg-transparent p-0 text-ink",
        // Default width unless the caller sets its own max-w-*.
        !className?.includes("max-w-") && "max-w-md",
        "backdrop:bg-black/65 backdrop:backdrop-blur-sm",
        className,
      )}
    >
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="rounded-2xl border border-mist bg-surface shadow-[0_30px_80px_-24px_rgb(0_0_0/0.9),0_0_60px_-30px_rgb(255_62_154/0.5)]"
        >
          <div className="px-6 pt-6">
            <h2 className="font-display text-3xl">{title}</h2>
            {description && <p className="mt-2 text-sm text-muted">{description}</p>}
          </div>
          {children && <div className="px-6 py-5">{children}</div>}
          {footer && <div className="flex justify-end gap-3 border-t border-mist px-6 py-4">{footer}</div>}
        </motion.div>
      )}
    </dialog>
  );
}
