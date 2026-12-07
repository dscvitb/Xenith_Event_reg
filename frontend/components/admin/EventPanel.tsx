"use client";

/**
 * Event settings: the details students see, and the registration switch.
 * Times are edited in India time (IST, +05:30), whatever the admin's device says.
 */
import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "@/components/ui/Toast";
import { Button, Card, CardBody, CardHeader, Field, Input, Modal, Textarea } from "@/components/ui/ui";
import { notifyEventChanged } from "@/hooks/useEvent";
import { api } from "@/lib/api";
import { getErrorMessage, isApiError } from "@/lib/errors";
import { formatDateTime, formatPrice } from "@/lib/utils";
import type { Event, UpdateEventInput } from "@/types";

const IST_OFFSET = "+05:30";

/** ISO -> "YYYY-MM-DDTHH:mm" in IST, for <input type="datetime-local">. */
function toIstInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function fromIstInput(value: string): string {
  return `${value}:00${IST_OFFSET}`;
}

interface FormState {
  name: string;
  date: string;
  venue: string;
  price: string;
  payment_info: string;
  description: string;
}

function formFrom(ev: Event): FormState {
  return {
    name: ev.name,
    date: toIstInput(ev.date),
    venue: ev.venue,
    price: String(ev.price),
    payment_info: ev.payment_info ?? "",
    description: ev.description ?? "",
  };
}

export default function EventPanel({ event, onSaved }: { event: Event; onSaved: (ev: Event) => void }) {
  const [form, setForm] = useState<FormState>(() => formFrom(event));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const initial = formFrom(event);
  const dirtyKeys = (Object.keys(form) as Array<keyof FormState>).filter((k) => form[k] !== initial[k]);
  const dirty = dirtyKeys.length > 0;

  function set<K extends keyof FormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate(): Partial<Record<keyof FormState, string>> {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) e.name = "The event needs a name.";
    if (!form.date || Number.isNaN(new Date(fromIstInput(form.date)).getTime())) e.date = "Pick a date and start time.";
    if (!form.venue.trim()) e.venue = "Where is it happening?";
    const price = Number(form.price);
    if (form.price.trim() === "" || !Number.isFinite(price) || price < 0 || !Number.isInteger(price))
      e.price = "Whole rupees, 0 or more (0 makes it free).";
    return e;
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    const input: UpdateEventInput = {};
    for (const k of dirtyKeys) {
      if (k === "price") input.price = Number(form.price);
      else if (k === "date") input.date = fromIstInput(form.date);
      else if (k === "payment_info" || k === "description") input[k] = form[k].trim() || null;
      else input[k] = form[k].trim();
    }

    setSaving(true);
    try {
      const updated = await api.events.update(event.id, input);
      onSaved(updated);
      setForm(formFrom(updated));
      notifyEventChanged();
      toast.success("Event saved", "Students see the new details straight away.");
    } catch (err) {
      if (isApiError(err) && err.details && typeof err.details === "object") {
        setErrors(err.details as Partial<Record<keyof FormState, string>>);
      }
      toast.error("Couldn't save the event", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function setOpen(open: boolean) {
    setSwitching(true);
    try {
      const updated = await api.events.setRegistrationOpen(event.id, open);
      onSaved(updated);
      notifyEventChanged();
      setConfirmClose(false);
      toast.success(open ? "Registration is open" : "Registration is closed", open ? "Students can register again." : "New registrations are blocked. Existing ones are untouched.");
    } catch (err) {
      toast.error("Couldn't change registration", getErrorMessage(err));
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <Card>
        <CardHeader title="Event details" description="Shown on the home page, the register page and every ticket." />
        <CardBody>
          <form onSubmit={handleSave} noValidate className="space-y-5">
            <Field label="Event name" required error={errors.name}>
              {(p) => <Input {...p} value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={80} />}
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Date and start time" required error={errors.date} hint="India time (IST)">
                {(p) => (
                  <Input {...p} type="datetime-local" value={form.date} onChange={(e) => set("date", e.target.value)} />
                )}
              </Field>
              <Field label="Entry fee (₹)" required error={errors.price} hint="0 makes it free">
                {(p) => (
                  <Input
                    {...p}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={form.price}
                    onChange={(e) => set("price", e.target.value)}
                    className="tabular"
                  />
                )}
              </Field>
            </div>

            <Field label="Venue" required error={errors.venue}>
              {(p) => <Input {...p} value={form.venue} onChange={(e) => set("venue", e.target.value)} maxLength={120} />}
            </Field>

            <Field
              label="Payment instructions"
              error={errors.payment_info}
              hint="Shown on the register page: the UPI id to pay and anything students must include."
            >
              {(p) => (
                <Textarea
                  {...p}
                  value={form.payment_info}
                  onChange={(e) => set("payment_info", e.target.value)}
                  maxLength={500}
                  className="min-h-24"
                />
              )}
            </Field>

            <Field label="Description" error={errors.description}>
              {(p) => (
                <Textarea
                  {...p}
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  maxLength={1000}
                />
              )}
            </Field>

            <div className="flex flex-wrap items-center gap-3 border-t border-mist pt-5">
              <Button type="submit" loading={saving} disabled={!dirty || saving}>
                Save changes
              </Button>
              <Button
                variant="ghost"
                disabled={!dirty || saving}
                onClick={() => {
                  setForm(formFrom(event));
                  setErrors({});
                }}
              >
                Discard
              </Button>
              <span className="text-xs text-muted" aria-live="polite">
                {dirty ? `${dirtyKeys.length} unsaved change${dirtyKeys.length === 1 ? "" : "s"}` : "All saved"}
              </span>
            </div>
          </form>
        </CardBody>
      </Card>

      <div className="space-y-8">
        <Card>
          <CardHeader title="Registration" />
          <CardBody>
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className={
                  event.registration_open
                    ? "size-3 rounded-full bg-neon shadow-[0_0_10px_2px_rgb(255_62_154/0.6)]"
                    : "size-3 rounded-full border-[1.5px] border-rain"
                }
              />
              <p className="font-display text-4xl">{event.registration_open ? "Open" : "Closed"}</p>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              {event.registration_open
                ? "Students can register and upload payments. Close it when seats run out or on the day."
                : "Nobody can register. Students already registered keep their status and tickets."}
            </p>
            <div className="mt-5">
              {event.registration_open ? (
                <Button variant="danger" fullWidth disabled={switching} onClick={() => setConfirmClose(true)}>
                  Close registration
                </Button>
              ) : (
                <Button variant="success" fullWidth loading={switching} onClick={() => setOpen(true)}>
                  Open registration
                </Button>
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Live now" description="What students currently see." />
          <CardBody>
            <dl>
              <div className="flex items-baseline justify-between gap-6 border-b border-mist py-3 text-sm">
                <dt className="caps text-[0.6875rem] text-muted">Starts</dt>
                <dd className="tabular text-right font-semibold">{formatDateTime(event.date)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-6 border-b border-mist py-3 text-sm">
                <dt className="caps text-[0.6875rem] text-muted">Venue</dt>
                <dd className="text-right font-semibold">{event.venue}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-6 py-3 text-sm">
                <dt className="caps text-[0.6875rem] text-muted">Entry</dt>
                <dd className="tabular text-right font-semibold text-spot">{formatPrice(event.price)}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>
      </div>

      <Modal
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        title="Close registration?"
        description="New students won't be able to register or upload a payment. Everyone already registered keeps their status, and approved tickets still scan at the door."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmClose(false)} disabled={switching}>
              Keep it open
            </Button>
            <Button variant="danger" loading={switching} onClick={() => setOpen(false)}>
              Close registration
            </Button>
          </>
        }
      />
    </div>
  );
}
