"use client";

/**
 * Registrations: filter, search, export, and open one to review its payment.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import ReviewModal from "@/components/admin/ReviewModal";
import { toast } from "@/components/ui/Toast";
import {
  Alert,
  Button,
  Card,
  CheckedInBadge,
  EmptyState,
  Input,
  Select,
  Skeleton,
  StatusBadge,
} from "@/components/ui/ui";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { cn, downloadFile, formatDateTime } from "@/lib/utils";
import { exportToExcel, exportToPdf } from "@/lib/exporters"; // <-- Import new helpers
import type { AdminStats, Paginated, Registration, RegistrationStatus } from "@/types";

export type StatusFilter = RegistrationStatus | "ALL";
export type CheckedFilter = "any" | "in" | "out";

const PAGE_SIZE = 20;

const STATUS_TABS: Array<{ id: StatusFilter; label: string; count?: keyof AdminStats }> = [
  { id: "ALL", label: "All", count: "total" },
  { id: "PENDING", label: "To review", count: "pending" },
  { id: "APPROVED", label: "Approved", count: "approved" },
  { id: "REJECTED", label: "Rejected", count: "rejected" },
];

export default function RegistrationsPanel({
  status,
  onStatusChange,
  checked,
  onCheckedChange,
  stats,
  version,
  onCountsChanged,
}: {
  status: StatusFilter;
  onStatusChange: (s: StatusFilter) => void;
  checked: CheckedFilter;
  onCheckedChange: (c: CheckedFilter) => void;
  stats: AdminStats | undefined;
  version: number;
  onCountsChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [filterKey, setFilterKey] = useState(`${status}|${checked}|${query}`);
  
  // Bulk selection state
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  
  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const nextKey = `${status}|${checked}|${query}`;
  if (nextKey !== filterKey) {
    setFilterKey(nextKey);
    setPage(1);
    setSelected(new Set());
  }

  const list = useApi<Paginated<Registration>>(
    () =>
      api.registrations.list({
        status,
        search: query || undefined,
        checked_in: checked === "any" ? undefined : checked === "in",
        page,
        page_size: PAGE_SIZE,
      }),
    [status, checked, query, page, version],
  );

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const reviewIndex = reviewId ? items.findIndex((r) => r.id === reviewId) : -1;
  const reviewing = reviewIndex >= 0 ? items[reviewIndex] : null;
  const filtered = status !== "ALL" || checked !== "any" || !!query;

  const allVisibleSelected = items.length > 0 && items.every((r) => selected.has(r.id));
  const someVisibleSelected = items.some((r) => selected.has(r.id)) && !allVisibleSelected;

  function toggleAll() {
    if (allVisibleSelected) setSelected(new Set());
    else setSelected(new Set(items.map((r) => r.id)));
  }

  function toggleOne(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function handleBulkApprove() {
    if (selected.size === 0) return;
    setBulkLoading(true);
    try {
      await Promise.all(Array.from(selected).map((id) => api.registrations.approve(id)));
      toast.success(`Approved ${selected.size} registration${selected.size === 1 ? "" : "s"}`);
      setSelected(new Set());
      void list.refresh();
      onCountsChanged();
    } catch (err) {
      toast.error("Couldn't approve selection", getErrorMessage(err));
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleExport(format: "csv" | "excel" | "pdf") {
    setExporting(true);
    setExportMenuOpen(false);
    try {
      const csv = await api.admin.exportCsv(status);
      const stamp = new Date().toLocaleDateString("en-CA");
      const baseName = `xenith-${status.toLowerCase()}-${stamp}`;

      if (format === "csv") {
        downloadFile(csv, `${baseName}.csv`, "text/csv");
        toast.success("CSV downloaded");
      } else if (format === "excel") {
        await exportToExcel(csv, `${baseName}.xlsx`);
        toast.success("Excel downloaded", "Styled with Xenith colors.");
      } else if (format === "pdf") {
        exportToPdf(csv, `${baseName}.pdf`);
        toast.success("PDF downloaded", "Styled with Xenith colors.");
      }
    } catch (err) {
      toast.error(`Couldn't export ${format.toUpperCase()}`, getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  function handleUpdated(reg: Registration) {
    list.setData((prev) => (prev ? { ...prev, items: prev.items.map((r) => (r.id === reg.id ? reg : r)) } : prev));
    onCountsChanged();
  }

  function handleDeleted(id: string) {
    const idx = items.findIndex((r) => r.id === id);
    const next = items[idx + 1] ?? items[idx - 1];
    setReviewId(next?.id ?? null);
    list.setData((prev) =>
      prev ? { ...prev, items: prev.items.filter((r) => r.id !== id), total: prev.total - 1 } : prev,
    );
    onCountsChanged();
  }

  return (
    <div className="relative">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => {
            const active = status === t.id;
            const n = t.count && stats ? stats[t.count] : undefined;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => onStatusChange(t.id)}
                className={cn(
                  "caps inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[0.6875rem] transition-colors",
                  active ? "border-neon bg-neon/15 text-ink" : "border-mist text-muted hover:border-rain hover:text-ink",
                )}
              >
                {t.label}
                {n !== undefined && <span className="tabular text-ink-soft">{n}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:w-72">
            <label htmlFor="reg-search" className="sr-only">
              Search registrations
            </label>
            <Input
              id="reg-search"
              type="search"
              placeholder="Search name, reg no, phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-10"
            />
            <svg
              viewBox="0 0 20 20"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
              fill="none"
              aria-hidden
            >
              <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
          <div className="sm:w-44">
            <label htmlFor="reg-checked" className="sr-only">
              Check-in
            </label>
            <Select
              id="reg-checked"
              value={checked}
              onChange={(e) => onCheckedChange(e.target.value as CheckedFilter)}
              className="h-10"
            >
              <option value="any">Any check-in</option>
              <option value="in">Checked in</option>
              <option value="out">Not checked in</option>
            </Select>
          </div>

          {/* Export Dropdown */}
          <div className="relative">
            <Button
              variant="secondary"
              size="sm"
              className="h-10"
              loading={exporting}
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
            >
              {!exporting && (
                <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden>
                  <path d="M10 3v10m0 0l-4-4m4 4l4-4M4 16h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              )}
              Export
            </Button>

            <AnimatePresence>
              {exportMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setExportMenuOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="absolute right-0 top-12 z-50 w-48 overflow-hidden rounded-xl border border-mist bg-surface py-1 shadow-xl"
                  >
                    <button
                      onClick={() => handleExport("csv")}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink hover:bg-fog"
                    >
                      <span className="font-mono text-xs text-muted">CSV</span> Raw data
                    </button>
                    <button
                      onClick={() => handleExport("excel")}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink hover:bg-fog"
                    >
                      <span className="font-mono text-xs text-success">XLSX</span> Styled Excel
                    </button>
                    <button
                      onClick={() => handleExport("pdf")}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink hover:bg-fog"
                    >
                      <span className="font-mono text-xs text-signal">PDF</span> Styled PDF
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Bulk Action Bar */}
      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -10, height: 0 }}
            className="mt-4 flex items-center justify-between rounded-xl border border-neon bg-neon/10 px-4 py-3"
          >
            <span className="text-sm font-semibold text-ink">
              {selected.size} registration{selected.size === 1 ? "" : "s"} selected
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())} disabled={bulkLoading}>
                Clear
              </Button>
              <Button size="sm" loading={bulkLoading} onClick={handleBulkApprove}>
                Approve Selected
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results ... [REST OF THE TABLE CODE IS IDENTICAL TO PREVIOUS MESSAGE] ... */}
      <div className="mt-6">
        {list.error && !list.data ? (
          <Alert
            tone="danger"
            title="Couldn't load registrations"
            action={
              <Button size="sm" variant="secondary" onClick={() => void list.refresh()}>
                Retry
              </Button>
            }
          >
            {getErrorMessage(list.error)}
          </Alert>
        ) : !list.data ? (
          <Card className="divide-y divide-mist">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-6 px-5 py-4">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="ml-auto h-6 w-20 rounded-full" />
              </div>
            ))}
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              title={filtered ? "Nothing matches" : "No registrations yet"}
              description={
                filtered
                  ? "Try another status, clear the search or change the check-in filter."
                  : "When students register and upload their payment, they show up here for review."
              }
              action={
                filtered ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      onStatusChange("ALL");
                      onCheckedChange("any");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </Card>
        ) : (
          <Card className={cn("overflow-hidden transition-opacity", list.loading && "opacity-60")}>
            {/* Desktop table */}
            <table className="hidden w-full text-left text-sm md:table">
              <thead>
                <tr className="border-b border-mist">
                  <th scope="col" className="w-12 px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      className="size-4 cursor-pointer rounded border-mist bg-surface accent-neon"
                      checked={allVisibleSelected}
                      ref={(input) => {
                        if (input) input.indeterminate = someVisibleSelected;
                      }}
                      onChange={toggleAll}
                      aria-label="Select all"
                    />
                  </th>
                  {["Student", "Reg no", "Stay", "Submitted", "Status", "Check-in", ""].map((h) => (
                    <th key={h} scope="col" className="caps px-5 py-3 text-[0.625rem] font-semibold text-muted">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {items.map((r) => (
                    <motion.tr
                      key={r.id}
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className={cn(
                        "group border-b border-mist/70 last:border-b-0 hover:bg-fog/60",
                        selected.has(r.id) && "bg-fog/30"
                      )}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          className="size-4 cursor-pointer rounded border-mist bg-surface accent-neon"
                          checked={selected.has(r.id)}
                          onChange={() => toggleOne(r.id)}
                          aria-label={`Select ${r.name}`}
                        />
                      </td>
                      <td className="max-w-64 px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => setReviewId(r.id)}
                          className="block max-w-full truncate text-left font-semibold text-ink hover:text-neon-hot"
                        >
                          {r.name}
                        </button>
                        <span className="block truncate text-xs text-muted">{r.email}</span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[0.8125rem] text-ink-soft">{r.reg_number}</td>
                      <td className="px-5 py-3.5 text-ink-soft">
                        <span className="caps text-[0.625rem]">
                          {r.stay_type === "HOSTELLER" ? "Hosteller" : r.stay_type === "DAY_SCHOLAR" ? "Day scholar" : "—"}
                        </span>
                      </td>
                      <td className="tabular whitespace-nowrap px-5 py-3.5 text-ink-soft">{formatDateTime(r.created_at)}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        {r.status === "APPROVED" ? <CheckedInBadge checkedIn={r.checked_in} /> : <span className="text-muted">-</span>}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant={r.status === "PENDING" ? "secondary" : "ghost"}
                          onClick={() => setReviewId(r.id)}
                        >
                          {r.status === "PENDING" ? "Review" : "Open"}
                        </Button>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>

            {/* Phone list */}
            <ul className="divide-y divide-mist/70 md:hidden">
              {items.map((r) => (
                <li key={r.id} className="flex items-start gap-3 px-4 py-4 hover:bg-fog/60">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0 cursor-pointer rounded border-mist bg-surface accent-neon"
                    checked={selected.has(r.id)}
                    onChange={() => toggleOne(r.id)}
                    aria-label={`Select ${r.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => setReviewId(r.id)}
                    className="flex w-full items-start justify-between gap-4 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.name}</span>
                      <span className="mt-0.5 block font-mono text-xs text-muted">{r.reg_number}</span>
                      <span className="tabular mt-0.5 block text-xs text-muted">{formatDateTime(r.created_at)}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      <StatusBadge status={r.status} />
                      {r.checked_in && <CheckedInBadge checkedIn />}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mist px-5 py-3">
              <p className="tabular text-xs text-muted">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
              </p>
              {pages > 1 && (
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <span className="tabular text-xs text-ink-soft">
                    Page {page} of {pages}
                  </span>
                  <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              )}
            </div>
          </Card>
        )}
      </div>

      <ReviewModal
        registration={reviewing}
        position={reviewing ? { index: reviewIndex, count: items.length } : null}
        onClose={() => setReviewId(null)}
        onPrev={reviewIndex > 0 ? () => setReviewId(items[reviewIndex - 1].id) : undefined}
        onNext={reviewIndex >= 0 && reviewIndex < items.length - 1 ? () => setReviewId(items[reviewIndex + 1].id) : undefined}
        onUpdated={handleUpdated}
        onDeleted={handleDeleted}
      />
    </div>
  );
}