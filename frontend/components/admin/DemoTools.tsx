"use client";

/**
 * Demo mode only (NEXT_PUBLIC_USE_MOCK_API): fill the desk with sample
 * registrations to try the review flow, or wipe this browser's demo data.
 * Never rendered against the real API.
 */
import { useState } from "react";
import { toast } from "@/components/ui/Toast";
import { Button, Modal } from "@/components/ui/ui";
import { notifyEventChanged } from "@/hooks/useEvent";
import { request } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";

export default function DemoTools({ onChanged }: { onChanged: () => void }) {
  const [busy, setBusy] = useState<"seed" | "reset" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  async function seed() {
    setBusy("seed");
    try {
      const { added } = await request<{ added: number }>("POST", "/mock/sample-registrations", { body: { count: 24 } });
      onChanged();
      toast.success(
        added ? `Added ${added} sample registrations` : "Sample registrations are already loaded",
        added ? "A mix of pending, approved, rejected and checked-in." : undefined,
      );
    } catch (err) {
      toast.error("Couldn't add sample data", getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    setBusy("reset");
    try {
      const { resetMockData } = await import("@/lib/mock-backend");
      await resetMockData();
      setConfirmReset(false);
      onChanged();
      notifyEventChanged();
      toast.success("Demo data reset", "Back to the starting event with no registrations.");
    } catch (err) {
      toast.error("Couldn't reset", getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <aside className="mt-14 flex flex-col gap-4 rounded-2xl border border-dashed border-mist px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted">
        <span className="font-semibold text-ink-soft">Demo mode.</span> Everything here lives in this browser only. Sample
        screenshots are marked as fake.
      </p>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button size="sm" variant="secondary" loading={busy === "seed"} disabled={!!busy} onClick={seed}>
          Add sample registrations
        </Button>
        <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => setConfirmReset(true)}>
          Reset demo data
        </Button>
      </div>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset demo data?"
        description="Deletes every registration, screenshot and staff change in this browser, and restores the original event details."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)} disabled={busy === "reset"}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy === "reset"} onClick={reset}>
              Reset everything
            </Button>
          </>
        }
      />
    </aside>
  );
}
