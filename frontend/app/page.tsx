"use client";

import { useAuth } from "@/hooks/useAuth";
import { useEvent } from "@/hooks/useEvent";
import { useRegistration } from "@/hooks/useRegistration";
import { getErrorMessage } from "@/lib/errors";
import { ROLE_HOME } from "@/lib/config";
import { formatDate, formatPrice, formatTime } from "@/lib/utils";
import { Alert, Badge, Button, ButtonLink, Card, Container, Skeleton, StatusBadge } from "@/components/ui/ui";
import type { Event } from "@/types";

const STEPS = [
  { title: "Sign in", body: "Use your college Google account." },
  { title: "Register & pay", body: "Fill a short form and upload your payment screenshot." },
  { title: "Get approved", body: "We verify your payment, usually within a day." },
  { title: "Show your QR", body: "Your ticket appears on your dashboard. Scan in at the gate." },
];

export default function HomePage() {
  const { event, loading, error, refresh } = useEvent();

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_80%_-10%,var(--color-primary-light),transparent_70%)]"
        />
        <Container className="relative py-14 sm:py-20">
          {loading && !event ? (
            <HeroSkeleton />
          ) : error || !event ? (
            <Alert
              tone="danger"
              title="Couldn't load the event"
              action={
                <Button size="sm" variant="secondary" onClick={() => refresh()}>
                  Retry
                </Button>
              }
            >
              {getErrorMessage(error)}
            </Alert>
          ) : (
            <Hero event={event} />
          )}
        </Container>
      </section>

      <Container className="py-12 sm:py-16">
        <h2 className="text-xl font-semibold text-ink">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full p-5">
                <span className="grid size-8 place-items-center rounded-full bg-primary-light text-sm font-semibold text-primary">
                  {i + 1}
                </span>
                <p className="mt-3 font-semibold text-ink">{s.title}</p>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </Container>
    </>
  );
}

function Hero({ event }: { event: Event }) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">DSC presents</Badge>
          {event.registration_open ? (
            <Badge tone="success">Registrations open</Badge>
          ) : (
            <Badge tone="danger">Registrations closed</Badge>
          )}
        </div>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-ink sm:text-6xl">{event.name}</h1>
        {event.description && <p className="mt-4 max-w-xl text-lg text-muted">{event.description}</p>}
        <div className="mt-8">
          <HeroAction event={event} />
        </div>
      </div>

      <Card className="divide-y divide-line">
        <Fact label="Date" value={formatDate(event.date)} />
        <Fact label="Time" value={formatTime(event.date)} />
        <Fact label="Venue" value={event.venue} />
        <Fact label="Entry fee" value={formatPrice(event.price)} />
      </Card>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-right font-semibold text-ink">{value}</span>
    </div>
  );
}

/** The main call to action, which depends on who is looking. */
function HeroAction({ event }: { event: Event }) {
  const { status, user } = useAuth();
  const { registration, loading } = useRegistration();

  if (status === "loading" || (user?.role === "student" && loading)) {
    return <Skeleton className="h-12 w-44" />;
  }

  if (user && user.role !== "student") {
    return (
      <ButtonLink href={ROLE_HOME[user.role]} size="lg">
        {user.role === "admin" ? "Open admin dashboard" : "Open scanner"}
      </ButtonLink>
    );
  }

  if (registration) {
    return (
      <div className="flex flex-wrap items-center gap-4">
        <ButtonLink href="/dashboard" size="lg">
          {registration.status === "APPROVED" ? "View my QR ticket" : "View my registration"}
        </ButtonLink>
        <StatusBadge status={registration.status} />
      </div>
    );
  }

  if (!event.registration_open) {
    return (
      <p className="text-muted">Registration is closed. Follow DSC for updates.</p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <ButtonLink href="/register" variant="accent" size="lg">
        Register now
      </ButtonLink>
      {!user && <span className="text-sm text-muted">You&apos;ll sign in with your college Google account.</span>}
    </div>
  );
}

function HeroSkeleton() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="h-5 w-full max-w-lg" />
        <Skeleton className="h-5 w-2/3 max-w-md" />
        <Skeleton className="mt-4 h-12 w-44" />
      </div>
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}
