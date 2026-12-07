"use client";

/**
 * Toasts without a provider. <Toaster /> is already mounted in app/layout.tsx.
 *
 *   import { toast } from "@/components/ui/Toast";
 *   toast.success("Registration approved");
 *   toast.error(getErrorMessage(err));
 */
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: ToastItem[] = [];

function emit() {
  listeners.forEach((l) => l());
}

function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

function show(tone: ToastTone, title: string, description?: string, durationMs = 4000): number {
  const id = nextId++;
  items = [...items.slice(-3), { id, tone, title, description }];
  emit();
  if (durationMs > 0) setTimeout(() => dismiss(id), durationMs);
  return id;
}

export const toast = {
  success: (title: string, description?: string) => show("success", title, description),
  error: (title: string, description?: string) => show("error", title, description, 6000),
  info: (title: string, description?: string) => show("info", title, description),
  warning: (title: string, description?: string) => show("warning", title, description, 5000),
  dismiss,
};

const toneClass: Record<ToastTone, string> = {
  success: "border-l-success",
  error: "border-l-danger",
  info: "border-l-info",
  warning: "border-l-warning",
};

const toneIcon: Record<ToastTone, string> = {
  success: "text-success",
  error: "text-danger",
  info: "text-info",
  warning: "text-warning",
};

function Icon({ tone }: { tone: ToastTone }) {
  const path =
    tone === "success"
      ? "M5 13l4 4L19 7"
      : tone === "error"
        ? "M6 6l12 12M18 6L6 18"
        : "M12 8v5m0 3h.01";
  return (
    <svg viewBox="0 0 24 24" className={cn("mt-0.5 size-5 shrink-0", toneIcon[tone])} fill="none" aria-hidden>
      <path d={path} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Toaster() {
  const list = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
    () => EMPTY,
  );

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end"
    >
      {list.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-line border-l-4 bg-surface px-4 py-3 shadow-lg",
            toneClass[t.tone],
          )}
        >
          <Icon tone={t.tone} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{t.title}</p>
            {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="-mr-1 rounded p-1 text-muted hover:bg-canvas hover:text-ink"
            aria-label="Dismiss"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
