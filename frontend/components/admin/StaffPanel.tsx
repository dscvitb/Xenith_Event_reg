"use client";

/**
 * Staff: who can scan tickets (volunteers) and who can run this desk (admins).
 * Adding an email gives that college account the role the next time it signs in.
 */
import { useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "@/components/ui/Toast";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
} from "@/components/ui/ui";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { config } from "@/lib/config";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, isCollegeEmail, isValidEmail } from "@/lib/utils";
import type { Volunteer } from "@/types";

export default function StaffPanel() {
  const { user } = useAuth();
  const staff = useApi<Volunteer[]>(() => api.admin.volunteers.list(), []);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Volunteer["role"]>("volunteer");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Volunteer | null>(null);
  const [busyRemove, setBusyRemove] = useState(false);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!isValidEmail(value)) return setEmailError("Enter a valid email address.");
    if (!isCollegeEmail(value)) return setEmailError(`Must be an @${config.collegeDomain} email.`);
    setEmailError(null);
    setAdding(true);
    try {
      const added = await api.admin.volunteers.add(value, role);
      staff.setData((prev) => [...(prev ?? []), added]);
      setEmail("");
      toast.success(`${added.email} is now ${added.role === "admin" ? "an admin" : "a volunteer"}`, "The role applies the next time they sign in.");
    } catch (err) {
      setEmailError(getErrorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove() {
    if (!removing) return;
    setBusyRemove(true);
    try {
      await api.admin.volunteers.remove(removing.id);
      staff.setData((prev) => prev?.filter((s) => s.id !== removing.id));
      toast.success(`Removed ${removing.email}`, "They're a regular student account again.");
      setRemoving(null);
    } catch (err) {
      toast.error("Couldn't remove", getErrorMessage(err));
    } finally {
      setBusyRemove(false);
    }
  }

  const list = staff.data ?? [];
  const admins = list.filter((s) => s.role === "admin").length;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Card className="self-start">
        <CardHeader
          title="Add staff"
          description="Volunteers scan tickets at the door. Admins get this whole desk."
        />
        <CardBody>
          <form onSubmit={handleAdd} noValidate className="space-y-4">
            <Field label="College email" error={emailError}>
              {(p) => (
                <Input
                  {...p}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder={`name@${config.collegeDomain}`}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                />
              )}
            </Field>
            <Field label="Role">
              {(p) => (
                <Select {...p} value={role} onChange={(e) => setRole(e.target.value as Volunteer["role"])}>
                  <option value="volunteer">Volunteer (scanner only)</option>
                  <option value="admin">Admin (full access)</option>
                </Select>
              )}
            </Field>
            <Button type="submit" fullWidth loading={adding}>
              Add {role}
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Team"
          description={
            staff.data ? `${list.length - admins} volunteer${list.length - admins === 1 ? "" : "s"}, ${admins} admin${admins === 1 ? "" : "s"}` : undefined
          }
        />
        {staff.error && !staff.data ? (
          <CardBody>
            <Alert
              tone="danger"
              title="Couldn't load staff"
              action={
                <Button size="sm" variant="secondary" onClick={() => void staff.refresh()}>
                  Retry
                </Button>
              }
            >
              {getErrorMessage(staff.error)}
            </Alert>
          </CardBody>
        ) : !staff.data ? (
          <div className="divide-y divide-mist">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="size-9 rounded-full" />
                <Skeleton className="h-4 w-48" />
              </div>
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState title="No staff yet" description="Add the volunteers who'll scan tickets at the entrance." />
        ) : (
          <ul className="divide-y divide-mist/70">
            <AnimatePresence initial={false}>
              {[...list]
                .sort((a, b) => (a.role === b.role ? a.email.localeCompare(b.email) : a.role === "admin" ? -1 : 1))
                .map((s) => {
                  const isMe = s.id === user?.id || s.email === user?.email;
                  return (
                    <motion.li
                      key={s.id}
                      layout
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-center gap-4 px-5 py-3.5">
                        <span
                          aria-hidden
                          className="font-display grid size-9 shrink-0 place-items-center rounded-full border border-mist bg-fog text-lg text-spot"
                        >
                          {(s.name || s.email).charAt(0)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {s.name}
                            {isMe && <span className="ml-2 text-xs font-normal text-muted">(you)</span>}
                          </p>
                          <p className="truncate font-mono text-xs text-muted">{s.email}</p>
                        </div>
                        <Badge tone={s.role === "admin" ? "primary" : "info"}>{s.role}</Badge>
                        <span className="tabular hidden w-24 text-right text-xs text-muted sm:block">
                          {formatDate(s.created_at)}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="hover:text-signal"
                          disabled={isMe}
                          title={isMe ? "You can't remove yourself" : undefined}
                          onClick={() => setRemoving(s)}
                        >
                          Remove
                        </Button>
                      </div>
                    </motion.li>
                  );
                })}
            </AnimatePresence>
          </ul>
        )}
      </Card>

      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove from staff?"
        description={
          removing
            ? `${removing.email} goes back to a regular student account and loses ${removing.role === "admin" ? "admin access" : "the scanner"}.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setRemoving(null)} disabled={busyRemove}>
              Cancel
            </Button>
            <Button variant="danger" loading={busyRemove} onClick={handleRemove}>
              Remove
            </Button>
          </>
        }
      />
    </div>
  );
}
