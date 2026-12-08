"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { getErrorMessage } from "@/lib/errors";
import { cn, formatDateTime } from "@/lib/utils";
import { toast } from "@/components/ui/Toast";
import { Alert, Button, Card, CardBody, CardHeader, Input, Select, Skeleton } from "@/components/ui/ui";
import type { Volunteer } from "@/types";
import { useAuth } from "@/hooks/useAuth";

export default function StaffPanel() {
  const { user: currentUser } = useAuth();
  const list = useApi<Volunteer[]>(() => api.admin.volunteers.list(), []);
  
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"volunteer" | "admin">("volunteer");
  const [busy, setBusy] = useState(false);

  const volunteers = list.data?.filter((v) => v.role === "volunteer") ?? [];
  const admins = list.data?.filter((v) => v.role === "admin") ?? [];

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail) return;

    // Check if the user is already in the list
    const existing = list.data?.find((u) => u.email.toLowerCase() === targetEmail);
    if (existing) {
      if (existing.role === "admin") {
        toast.info("Already an admin", "This person already has full desk access.");
        return;
      }
      if (existing.role === "volunteer" && role === "volunteer") {
        toast.info("Already on staff", "This person is already a volunteer.");
        return;
      }
      // If existing.role === "volunteer" and role === "admin", we let it pass to the API to promote them.
    }

    setBusy(true);
    try {
      await api.admin.volunteers.add(targetEmail, role);
      toast.success(
        role === "admin" ? "Admin added" : "Volunteer added", 
        "They can sign in with this email."
      );
      setEmail("");
      void list.refresh();
    } catch (err) {
      toast.error("Couldn't add", getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(id: string) {
    try {
      await api.admin.volunteers.remove(id);
      toast.success("Removed");
      void list.refresh();
    } catch (err) {
      toast.error("Couldn't remove", getErrorMessage(err));
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      {/* Add Staff Form */}
      <Card className="self-start">
        <CardHeader
          title="Add staff"
          description="Admins get full desk access (including the scanner). Volunteers only get the scanner."
        />
        <CardBody>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <label htmlFor="staff-email" className="caps mb-2 block text-[0.6875rem] text-muted">
                College email
              </label>
              <Input
                id="staff-email"
                type="email"
                placeholder="name@vitbhopal.ac.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="staff-role" className="caps mb-2 block text-[0.6875rem] text-muted">
                Role
              </label>
              <Select
                id="staff-role"
                value={role}
                onChange={(e) => setRole(e.target.value as "volunteer" | "admin")}
              >
                <option value="volunteer">Volunteer (scanner only)</option>
                <option value="admin">Admin (full desk + scanner)</option>
              </Select>
            </div>

            <Button type="submit" fullWidth loading={busy} disabled={!email.trim()}>
              Add {role === "admin" ? "admin" : "volunteer"}
            </Button>
          </form>
        </CardBody>
      </Card>

      {/* Team List */}
      <Card className="self-start">
        <CardHeader
          title="Team"
          description={
            list.data
              ? `${volunteers.length} volunteer${volunteers.length === 1 ? "" : "s"}, ${admins.length} admin${admins.length === 1 ? "" : "s"}`
              : "Loading…"
          }
        />
        <CardBody className="p-0">
          {list.error ? (
            <div className="p-5">
              <Alert tone="danger" title="Couldn't load staff">
                {getErrorMessage(list.error)}
              </Alert>
            </div>
          ) : !list.data ? (
            <div className="space-y-4 p-5">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="size-10 rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          ) : list.data.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">No staff added yet.</div>
          ) : (
            <ul className="divide-y divide-mist">
              {list.data.map((v) => {
                const isMe = v.id === currentUser?.id;
                return (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-fog/30">
                    <div className="flex items-center gap-4">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-mist bg-surface font-display text-lg text-spot">
                        {v.name.charAt(0)}
                      </span>
                      <div>
                        <p className="font-semibold text-ink">
                          {v.name} {isMe && <span className="text-xs font-normal text-muted">(you)</span>}
                        </p>
                        <p className="font-mono text-xs text-muted">{v.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span
                        className={cn(
                          "caps rounded-full px-3 py-1 text-[0.625rem]",
                          v.role === "admin"
                            ? "bg-neon/15 text-neon"
                            : "border border-mist text-ink-soft",
                        )}
                      >
                        {v.role === "admin" ? "Admin" : "Volunteer"}
                      </span>
                      <span className="hidden tabular text-xs text-muted sm:block">
                        {formatDateTime(v.created_at)}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isMe}
                        onClick={() => void handleRemove(v.id)}
                        className="text-signal hover:bg-signal/10 hover:text-signal disabled:opacity-30"
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}