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
import { cn, formatDateTime, stayLabel } from "@/lib/utils";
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
      toast.info(`Rejected ${updated.name}`, "They'll see your reason and can submit again.");
      setMode("view");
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
      toast.success(`Deleted ${reg.name}'s registration`);
      onDeleted(reg.id);
    } catch (err) {
      toast.error("Couldn't delete", getErrorMessage(err));
      setBusy(null);
    }
  }

  const canReject = !reg.checked_in && reg.status !== "REJECTED";
  const canApprove = reg.status !== "APPROVED";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
      {/* Left: details and decision */}
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={reg.status} />
          {reg.status === "APPROVED" && <CheckedInBadge checkedIn={reg.checked_in} />}
        </div>

        <dl className="mt-5">
          <DetailRow label="Reg no">
            <span className="font-mono">{reg.reg_number}</span>
          </DetailRow>
          <DetailRow label="Stay">{stayLabel(reg.stay_type) || "-"}</DetailRow>
          <DetailRow label="UPI txn">
            <span className="font-mono">{reg.transaction_id || "-"}</span>
          </DetailRow>
          <DetailRow label="Phone">
            <a href={`tel:+91${reg.phone}`} className="hover:text-neon-hot">
              {reg.phone}
            </a>
          </DetailRow>
          <DetailRow label="Submitted">{formatDateTime(reg.created_at)}</DetailRow>
          {reg.checked_in && <DetailRow label="Checked in">{formatDateTime(reg.checked_in_at)}</DetailRow>}
        </dl>

        {reg.status === "REJECTED" && reg.reject_reason && (
          <Alert tone="danger" title="Rejected because" className="mt-5">
            {reg.reject_reason}
          </Alert>
        )}
        {reg.checked_in && (
          <Alert tone="info" title="Already inside" className="mt-5">
            This ticket has been scanned, so it can no longer be rejected.
          </Alert>
        )}

        <AnimatePresence mode="wait" initial={false}>
          {mode === "reject" ? (
            <motion.div
              key="reject"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="mt-6 space-y-4"
            >
              <Field label="Reason for rejecting" error={reasonError} hint="The student sees this on their dashboard.">
                {(props) => (
                  <Textarea
                    {...props}
                    value={reason}
                    autoFocus
                    maxLength={300}
                    onChange={(e) => {
                      setReason(e.target.value);
                      if (reasonError) setReasonError(null);
                    }}
                  />
                )}
              </Field>
              <div className="flex flex-wrap gap-2">
                {QUICK_REASONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setReason(q);
                      setReasonError(null);
                    }}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-left text-xs transition-colors",
                      reason === q ? "border-signal text-ink" : "border-mist text-muted hover:border-rain hover:text-ink",
                    )}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button variant="danger" loading={busy === "reject"} disabled={!!busy} onClick={reject}>
                  Reject registration
                </Button>
                <Button variant="ghost" disabled={!!busy} onClick={() => setMode("view")}>
                  Cancel
                </Button>
              </div>
            </motion.div>
          ) : mode === "delete" ? (
            <motion.div
              key="delete"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="mt-6"
            >
              <Alert tone="danger" title="Delete for good?">
                This removes the registration and its payment screenshot. It can&apos;t be undone. The student would have
                to register again.
              </Alert>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="danger" loading={busy === "delete"} disabled={!!busy} onClick={remove}>
                  Delete registration
                </Button>
                <Button variant="ghost" disabled={!!busy} onClick={() => setMode("view")}>
                  Keep it
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="view"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="mt-6 flex flex-wrap gap-3"
            >
              {canApprove && (
                <Button variant="success" loading={busy === "approve"} disabled={!!busy} onClick={() => approve(false)}>
                  Approve
                </Button>
              )}
              {canApprove && onNext && (
                <Button
                  variant="secondary"
                  loading={busy === "approve-next"}
                  disabled={!!busy}
                  onClick={() => approve(true)}
                >
                  Approve &amp; next
                  <Arrow />
                </Button>
              )}
              {canReject && (
                <Button variant="secondary" disabled={!!busy} onClick={() => setMode("reject")}>
                  Reject…
                </Button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-mist pt-4 max-md:mt-8 md:mt-10">
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" disabled={!onPrev || !!busy} onClick={onPrev}>
              Previous
            </Button>
            {position && (
              <span className="tabular px-1 text-xs text-muted">
                {position.index + 1} / {position.count}
              </span>
            )}
            <Button size="sm" variant="ghost" disabled={!onNext || !!busy} onClick={onNext}>
              Next
            </Button>
          </div>
          <div className="flex items-center gap-1">
            {mode === "view" && (
              <Button size="sm" variant="ghost" className="hover:text-signal" disabled={!!busy} onClick={() => setMode("delete")}>
                Delete
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>

      {/* Right: the payment screenshot */}
      <div className="min-w-0">
        <p className="caps mb-2 text-[0.6875rem] text-ink-soft">Payment screenshot</p>
        {shot.error ? (
          <Alert
            tone="danger"
            title="Couldn't load the screenshot"
            action={
              <Button size="sm" variant="secondary" onClick={() => void shot.refresh()}>
                Retry
              </Button>
            }
          >
            {getErrorMessage(shot.error)}
          </Alert>
        ) : !shot.data ? (
          <Skeleton className="aspect-[9/16] w-full rounded-xl" />
        ) : (
          <>
            <a
              href={shot.data.url}
              target="_blank"
              rel="noreferrer"
              className="block overflow-hidden rounded-xl border border-mist bg-white"
              title="Open full size"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived presigned URL, not optimisable */}
              <img
                src={shot.data.url}
                alt={`Payment screenshot uploaded by ${reg.name}`}
                className="max-h-[60vh] w-full object-contain"
              />
            </a>
            <a
              href={shot.data.url}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-xs text-muted underline hover:text-ink"
            >
              Open full size
            </a>
          </>
        )}
      </div>
    </div>
  );
}
