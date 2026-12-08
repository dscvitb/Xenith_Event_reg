"use client";

/**
 * Review one registration: details, the payment screenshot, and the decision.
 * "Approve & next" keeps the reviewer moving through the queue.
 */
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "@/components/ui/Toast";
import {
  Alert,
  Arrow,
  Button,
  CheckedInBadge,
  DetailRow,
  Field,
  Modal,
  Skeleton,
  StatusBadge,
  Textarea,
} from "@/components/ui/ui";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/utils";
import type { Registration } from "@/types";

const QUICK_REASONS = [
  "Screenshot doesn't show the transaction ID.",
  "Amount paid doesn't match the entry fee.",
  "Screenshot is unclear or cropped.",
  "Payment not received by the club.",
];

export default function ReviewModal({
  registration,
  position,
  onClose,
  onPrev,
  onNext,
  onUpdated,
  onDeleted,
}: {
  registration: Registration | null;
  position: { index: number; count: number } | null;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onUpdated: (reg: Registration) => void;
  onDeleted: (id: string) => void;
}) {
  return (
    <Modal
      open={!!registration}
      onClose={onClose}
      title={registration?.name ?? ""}
      description={registration?.email}
      className="max-w-4xl"
    >
      {registration && (
        <ReviewBody
          key={registration.id}
          reg={registration}
          position={position}
          onPrev={onPrev}
          onNext={onNext}
          onClose={onClose}
          onUpdated={onUpdated}
          onDeleted={onDeleted}
        />
      )}
    </Modal>
  );
}

type Mode = "view" | "reject" | "delete";

function ReviewBody({
  reg,
  position,
  onPrev,
  onNext,
  onClose,
  onUpdated,
  onDeleted,
}: {
  reg: Registration;
  position: { index: number; count: number } | null;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onUpdated: (reg: Registration) => void;
  onDeleted: (id: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("view");
  const [busy, setBusy] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const shot = useApi(() => api.payments.getViewUrl(reg.id), [reg.id]);

  async function approve(andNext: boolean) {
    setBusy(andNext ? "approve-next" : "approve");
    try {
      const updated = await api.registrations.approve(reg.id);
      onUpdated(updated);
      toast.success(`Approved ${updated.name}`, "Their QR ticket is ready on their dashboard.");
      if (andNext && onNext) onNext();
    } catch (err) {
      toast.error("Couldn't approve", getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function reject() {
    const r = reason.trim();
    if (!r) return setReasonError("Give the student a reason so they can fix it.");
    setBusy("reject");
    try {
      const updated = await api.registrations.reject(reg.id, r);
      onUpdated(updated);
      toast.success(`Rejected ${updated.name}`);
      setMode("view");
      if (onNext) onNext();
    } catch (err) {
      toast.error("Couldn't reject", getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      await api.registrations.remove(reg.id);
      toast.success(`Deleted ${reg.name}`);
      onDeleted(reg.id);
      onClose();
    } catch (err) {
      toast.error("Couldn't delete", getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-mist pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={reg.status} className="h-7 px-3 text-[0.6875rem]" />
            {reg.status === "APPROVED" && <CheckedInBadge checkedIn={reg.checked_in} />}
          </div>
        </div>
        {position && (
          <div className="flex items-center gap-3">
            <Button size="sm" variant="ghost" onClick={onPrev} disabled={!onPrev || !!busy}>
              Previous
            </Button>
            <span className="tabular text-xs text-muted">
              {position.index + 1} / {position.count}
            </span>
            <Button size="sm" variant="ghost" onClick={onNext} disabled={!onNext || !!busy}>
              Next
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-8 md:grid-cols-[1fr_1.1fr]">
        {/* Left Side: Details */}
        <div className="space-y-6">
          <dl>
            <DetailRow label="Name">{reg.name}</DetailRow>
            <DetailRow label="Email">
              <span className="break-all text-right">{reg.email}</span>
            </DetailRow>
            <DetailRow label="Reg no">
              <span className="font-mono text-[0.8125rem]">{reg.reg_number}</span>
            </DetailRow>
            <DetailRow label="Phone">{reg.phone}</DetailRow>
            <DetailRow label="Stay">
              <span className="caps text-[0.6875rem]">
                {reg.stay_type === "HOSTELLER"
                  ? "Hosteller"
                  : reg.stay_type === "DAY_SCHOLAR"
                    ? "Day scholar"
                    : "—"}
              </span>
            </DetailRow>
            <DetailRow label="UPI txn">
              <span className="font-mono tabular">{reg.transaction_id || "—"}</span>
            </DetailRow>
            {reg.referral && (
              <DetailRow label="Referral">
                <span className="uppercase">{reg.referral}</span>
              </DetailRow>
            )}
            <DetailRow label="Submitted">{formatDateTime(reg.created_at)}</DetailRow>
          </dl>

          {mode === "view" && (
            <div className="space-y-3">
              {reg.status === "PENDING" ? (
                <div className="flex gap-3">
                  <Button
                    fullWidth
                    onClick={() => approve(false)}
                    loading={busy === "approve"}
                    className="bg-success text-ink hover:bg-success/90"
                  >
                    Approve
                  </Button>
                  <Button
                    fullWidth
                    variant="secondary"
                    onClick={() => setMode("reject")}
                    className="border-signal/30 text-signal hover:bg-signal/10 hover:border-signal"
                  >
                    Reject
                  </Button>
                </div>
              ) : (
                <div className="flex gap-3">
                  <Button fullWidth variant="secondary" onClick={() => setMode("delete")} className="text-signal hover:bg-signal/10 hover:text-signal border-mist">
                    Delete
                  </Button>
                  <Button fullWidth variant="ghost" onClick={onClose}>
                    Close
                  </Button>
                </div>
              )}

              {reg.status === "PENDING" && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => approve(true)}
                    loading={busy === "approve-next"}
                    disabled={!onNext}
                  >
                    Approve & next
                    <Arrow />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setMode("delete")} className="ml-auto text-muted hover:text-signal">
                    Delete
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Reject Form */}
          <AnimatePresence>
            {mode === "reject" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-4 rounded-xl border border-signal/30 bg-signal/5 p-4">
                  <Field label="Reason for rejection" required error={reasonError || undefined}>
                    {(p) => (
                      <Textarea
                        {...p}
                        value={reason}
                        onChange={(e) => {
                          setReason(e.target.value);
                          if (reasonError) setReasonError(null);
                        }}
                        placeholder="Explain to the student what went wrong with their payment."
                        rows={3}
                        className="bg-surface"
                      />
                    )}
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setReason(r)}
                        className="rounded-full border border-mist bg-surface px-3 py-1 text-[0.6875rem] text-ink-soft transition-colors hover:border-signal hover:text-signal"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-3 pt-2">
                    <Button
                      fullWidth
                      onClick={reject}
                      loading={busy === "reject"}
                      disabled={!reason.trim()}
                      className="bg-signal text-ink hover:bg-signal/90"
                    >
                      Confirm rejection
                    </Button>
                    <Button fullWidth variant="ghost" onClick={() => setMode("view")} disabled={busy === "reject"}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Delete Confirm */}
          <AnimatePresence>
            {mode === "delete" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <Alert
                  tone="danger"
                  title="Delete this registration?"
                  action={
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setMode("view")} disabled={busy === "delete"}>
                        Cancel
                      </Button>
                      <Button size="sm" variant="danger" loading={busy === "delete"} onClick={remove}>
                        Yes, delete
                      </Button>
                    </div>
                  }
                >
                  This removes their registration and screenshot. If they paid, you&apos;ll lose the record.
                </Alert>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Side: Screenshot */}
        <div>
          <p className="caps mb-3 text-[0.6875rem] text-muted">Payment screenshot</p>
          {shot.error ? (
            <Alert tone="danger" title="Couldn't load screenshot">
              {getErrorMessage(shot.error)}
            </Alert>
          ) : shot.loading ? (
            <Skeleton className="aspect-[3/4] w-full rounded-xl" />
          ) : shot.data?.url ? (
            <a
              href={shot.data.url}
              target="_blank"
              rel="noreferrer"
              className="group relative block overflow-hidden rounded-xl border border-mist bg-white transition-shadow hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-spot"
              title="Open full size"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- presigned URL */}
              <img
                src={shot.data.url}
                alt={`Payment screenshot from ${reg.name}`}
                className="w-full object-contain"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-colors group-hover:bg-black/10 group-hover:opacity-100">
                <span className="caps rounded-full bg-black/60 px-4 py-2 text-[0.625rem] text-white backdrop-blur">
                  Open full size
                </span>
              </div>
            </a>
          ) : (
            <div className="grid aspect-[3/4] place-items-center rounded-xl border border-mist bg-surface text-muted">
              No screenshot
            </div>
          )}
        </div>
      </div>
    </div>
  );
}