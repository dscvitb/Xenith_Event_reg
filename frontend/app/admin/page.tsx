"use client";

/**
 * Admin desk: review registrations, edit the event, manage staff.
 * Operational surface: the kit's booths and pills, no stagecraft (DESIGN.md).
 */
import { useState } from "react";
import { motion } from "motion/react";
import DemoTools from "@/components/admin/DemoTools";
import EventPanel from "@/components/admin/EventPanel";
import RegistrationsPanel from "@/components/admin/RegistrationsPanel";
import type { CheckedFilter, StatusFilter } from "@/components/admin/RegistrationsPanel";
import StaffPanel from "@/components/admin/StaffPanel";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Alert, Button, Container, PageHeader, Skeleton } from "@/components/ui/ui";
import { useApi } from "@/hooks/useApi";
import { useEvent } from "@/hooks/useEvent";
import { api } from "@/lib/api";
import { config } from "@/lib/config";
import { getErrorMessage } from "@/lib/errors";
import { cn, formatDateTime } from "@/lib/utils";
import type { AdminStats } from "@/types";

type Tab = "registrations" | "event" | "staff";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "registrations", label: "Registrations" },
  { id: "event", label: "Event" },
  { id: "staff", label: "Staff" },
];

export default function AdminPage() {
  return (
    <ProtectedRoute roles={["admin"]}>
      <AdminDesk />
    </ProtectedRoute>
  );
}

function AdminDesk() {
  const { event, setEvent, error: eventError, refresh: refreshEvent } = useEvent();
  const stats = useApi<AdminStats>(() => api.admin.stats(), []);
  const [tab, setTab] = useState<Tab>("registrations");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [checked, setChecked] = useState<CheckedFilter>("any");
  const [version, setVersion] = useState(0);

  /** Something changed registrations: re-fetch the list and the counts. */
  function changed() {
    setVersion((v) => v + 1);
    void stats.refresh();
  }

  function showRegistrations(s: StatusFilter, c: CheckedFilter = "any") {
    setStatus(s);
    setChecked(c);
    setTab("registrations");
  }

  return (
    <Container className="max-w-7xl py-10 sm:py-14">
      <PageHeader
        title="Admin desk"
        description={
          event ? (
            <>
              {event.name} · {formatDateTime(event.date)} · {event.venue} ·{" "}
              <span className={event.registration_open ? "text-success" : "text-signal"}>
                registration {event.registration_open ? "open" : "closed"}
              </span>
            </>
          ) : (
            "Loading the event"
          )
        }
      />

      {eventError && !event ? (
        <Alert
          tone="danger"
          title="Couldn't load the event"
          className="mb-8"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refreshEvent()}>
              Retry
            </Button>
          }
        >
          {getErrorMessage(eventError)}
        </Alert>
      ) : null}

      <StatsStrip
        stats={stats.data}
        error={stats.error}
        onRetry={() => void stats.refresh()}
        active={tab === "registrations" ? { status, checked } : null}
        onPick={showRegistrations}
      />

      <div role="tablist" aria-label="Admin sections" className="mt-10 flex gap-1 border-b border-mist">
        {TABS.map((t) => {
          const selected = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={cn(
                "caps relative px-4 py-3 text-[0.75rem] transition-colors",
                selected ? "text-ink" : "text-muted hover:text-ink",
              )}
            >
              {t.label}
              {selected && (
                <motion.span
                  layoutId="admin-tab"
                  aria-hidden
                  className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-neon"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
            </button>
          );
        })}
      </div>

      <motion.div
        key={tab}
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="pt-8"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        {tab === "registrations" && (
          <RegistrationsPanel
            status={status}
            onStatusChange={setStatus}
            checked={checked}
            onCheckedChange={setChecked}
            stats={stats.data}
            version={version}
            onCountsChanged={() => void stats.refresh()}
          />
        )}
        {tab === "event" &&
          (event ? <EventPanel key={JSON.stringify(event)} event={event} onSaved={setEvent} /> : <Skeleton className="h-96 w-full rounded-2xl" />)}
        {tab === "staff" && <StaffPanel />}
      </motion.div>

      {config.useMockApi && <DemoTools onChanged={changed} />}
    </Container>
  );
}

// ---------- Stats ----------

const STAT_CELLS: Array<{
  key: keyof AdminStats;
  label: string;
  status: StatusFilter;
  checked: CheckedFilter;
  tone?: string;
}> = [
  { key: "total", label: "Registrations", status: "ALL", checked: "any" },
  { key: "pending", label: "To review", status: "PENDING", checked: "any", tone: "text-spot" },
  { key: "approved", label: "Approved", status: "APPROVED", checked: "any", tone: "text-success" },
  { key: "rejected", label: "Rejected", status: "REJECTED", checked: "any", tone: "text-signal" },
  { key: "checked_in", label: "Checked in", status: "ALL", checked: "in" },
];

function StatsStrip({
  stats,
  error,
  onRetry,
  active,
  onPick,
}: {
  stats: AdminStats | undefined;
  error: unknown;
  onRetry: () => void;
  active: { status: StatusFilter; checked: CheckedFilter } | null;
  onPick: (status: StatusFilter, checked: CheckedFilter) => void;
}) {
  if (error && !stats) {
    return (
      <Alert
        tone="danger"
        title="Couldn't load the counts"
        action={
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      >
        {getErrorMessage(error)}
      </Alert>
    );
  }

  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-mist bg-surface sm:grid-cols-3 lg:grid-cols-5">
      {STAT_CELLS.map((c, i) => {
        const isActive = active && active.status === c.status && active.checked === c.checked;
        const value = stats?.[c.key];
        return (
          <button
            key={c.key}
            type="button"
            onClick={() => onPick(c.status, c.checked)}
            aria-pressed={!!isActive}
            className={cn(
              "group relative min-w-0 border-mist px-5 py-5 text-left transition-colors hover:bg-fog",
              i > 0 && "border-l",
              i === 2 && "max-sm:border-l-0",
              i >= 2 && "max-sm:border-t",
              i === 3 && "sm:max-lg:border-l-0",
              i >= 3 && "sm:max-lg:border-t",
              isActive && "bg-fog",
            )}
          >
            <span className="caps block text-[0.625rem] text-muted group-hover:text-ink-soft">{c.label}</span>
            {value === undefined ? (
              <Skeleton className="mt-3 h-9 w-14" />
            ) : (
              <span className={cn("font-display tabular mt-2 block text-[2.75rem] leading-none", c.tone ?? "text-ink")}>
                {value}
              </span>
            )}
            {isActive && (
              <motion.span
                layoutId="admin-stat"
                aria-hidden
                className="absolute inset-x-5 bottom-0 h-[2px] rounded-full bg-neon"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
