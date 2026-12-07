"use client";

/**
 * Toasts without a provider. <Toaster /> is already mounted in app/layout.tsx.
 *
 *   import { toast } from "@/components/ui/Toast";
 *   toast.success("Registration approved");
 *   toast.error(getErrorMessage(err));
 */
import { useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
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

// Each tone is a small lit bulb; warning is an unlit, dashed one.
const toneMark: Record<ToastTone, string> = {
  success: "bg-success shadow-[0_0_8px_1px_rgb(99_242_196/0.6)]",
  error: "bg-signal shadow-[0_0_8px_1px_rgb(255_107_90/0.6)]",
  info: "bg-silver",
  warning: "border border-dashed border-spot bg-transparent",
};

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
      <AnimatePresence initial={false}>
        {list.map((t) => (
          <motion.div
            key={t.id}
            layout
            role={t.tone === "error" ? "alert" : "status"}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3.5 rounded-2xl border border-mist bg-surface/95 px-4 py-3.5 text-ink shadow-[0_20px_50px_-18px_rgb(0_0_0/0.9)] backdrop-blur-md"
          >
            <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", toneMark[t.tone])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="caps -mr-1 px-1 py-0.5 text-[0.625rem] text-muted hover:text-ink"
            >
              Close
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
