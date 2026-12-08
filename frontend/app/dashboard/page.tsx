"use client";

/**
 * Student dashboard: registration status and, once approved, the QR ticket.
 * The QR sits on a white tile (scanners need dark on light), never on the night ground.
 */
import { useEffect } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import StoryCard from "@/components/StoryCard";
import {
  Alert,
  Arrow,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  CheckedInBadge,
  Container,
  DetailRow,
  EmptyState,
  PageHeader,
  PageLoader,
  Skeleton,
  StatusBadge,
} from "@/components/ui/ui";
import { useEvent } from "@/hooks/useEvent";
import { useQrTicket, useRegistration } from "@/hooks/useRegistration";
import { getErrorMessage } from "@/lib/errors";
import { downloadDataUrl, formatDateTime, formatPrice } from "@/lib/utils";
import type { Registration } from "@/types";

export default function DashboardPage() {
  return (
    <ProtectedRoute roles={["student", "admin"]}>
      <Dashboard />
    </ProtectedRoute>
  );
}

function Dashboard() {
  const { registration, loading, error, refresh } = useRegistration();
  const { event } = useEvent();

  // Keep an eye on things while we're waiting for an organiser or the door.
  const waiting =
    !!registration && (registration.status === "PENDING" || (registration.status === "APPROVED" && !registration.checked_in));
  
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => void refresh(), 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [waiting, refresh]);

  if (registration === undefined) {
    if (error) {
      return (
        <Container className="py-16">
          <Alert
            tone="danger"
            title="Couldn't load your registration"
            action={
              <Button size="sm" variant="secondary" onClick={() => void refresh()}>
                Retry
              </Button>
            }
          >
            {getErrorMessage(error)}
          </Alert>
        </Container>
      );
    }
    return <PageLoader />;
  }

  if (registration === null) {
    return (
      <Container className="py-16">
        <EmptyState
          title="No ticket yet"
          description={
            event?.registration_open === false
              ? "Registration is closed."
              : "Register, pay by UPI and upload the screenshot to get your QR ticket."
          }
          action={
            event?.registration_open === false ? undefined : (
              <ButtonLink href="/register" size="lg">
                Register now
                <Arrow />
              </ButtonLink>
            )
          }
        />
      </Container>
    );
  }

  const reg = registration;
  return (
    <Container className="py-10 sm:py-14">
      <PageHeader
        title="My ticket"
        description={event ? `${event.name} · ${formatDateTime(event.date)} · ${event.venue}` : undefined}
        action={<StatusBadge status={reg.status} className="h-8 px-4 text-[0.6875rem]" />}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-6">
          {reg.status === "APPROVED" && <TicketCard reg={reg} />}

          {reg.status === "APPROVED" && event && (
            <StoryCard
              name={reg.name}
              eventName={event.name}
              date={formatDateTime(event.date)}
              venue={event.venue}
            />
          )}

          {reg.status === "PENDING" && (
            <Alert tone="warning" title="With an organiser">
              An organiser checks every payment by hand. Your QR ticket appears here as soon as it&apos;s approved. This
              page checks for updates by itself.
            </Alert>
          )}

          {reg.status === "REJECTED" && (
            <>
              <Alert tone="danger" title="Rejected because">
                {reg.reject_reason || "The organisers couldn't verify your payment."}
              </Alert>
              {event?.registration_open === false ? (
                <p className="text-sm text-muted">Registration is closed, so you can&apos;t submit again.</p>
              ) : (
                <ButtonLink href="/register" size="lg">
                  Fix it and submit again
                  <Arrow />
                </ButtonLink>
              )}
            </>
          )}
        </div>

        <Card className="self-start">
          <CardHeader title="Your registration" description={`Submitted ${formatDateTime(reg.created_at)}`} />
          <CardBody className="py-2">
            <dl>
              <DetailRow label="Name">{reg.name}</DetailRow>
              <DetailRow label="Email">
                <span className="break-all text-right">{reg.email}</span>
              </DetailRow>
              <DetailRow label="Reg no">
                <span className="font-mono">{reg.reg_number}</span>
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
              {event && <DetailRow label="Entry">{formatPrice(event.price)}</DetailRow>}
            </dl>
          </CardBody>
        </Card>
      </div>
    </Container>
  );
}

function TicketCard({ reg }: { reg: Registration }) {
  const { ticket, error, loading, refresh } = useQrTicket(true);

  return (
    <Card>
      <CardHeader
        title="Show this at the door"
        description="It scans once. Keep your screen bright."
        action={<CheckedInBadge checkedIn={reg.checked_in} />}
      />
      <CardBody className="flex flex-col items-center gap-6">
        {error ? (
          <Alert
            tone="danger"
            title="Couldn't load your QR"
            className="w-full"
            action={
              <Button size="sm" variant="secondary" onClick={() => void refresh()}>
                Retry
              </Button>
            }
          >
            {getErrorMessage(error)}
          </Alert>
        ) : loading || !ticket ? (
          <Skeleton className="size-72 rounded-xl" />
        ) : (
          <>
            {/* White tile with a quiet zone: black on white only, never tinted */}
            <div className="rounded-2xl bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- data: URL from the API */}
              <img
                src={ticket.image}
                alt={`QR ticket for ${reg.name}`}
                width={288}
                height={288}
                className={reg.checked_in ? "size-72 opacity-40" : "size-72"}
              />
            </div>
            {reg.checked_in ? (
              <p className="text-center text-ink-soft">
                Already scanned{reg.checked_in_at ? ` at ${formatDateTime(reg.checked_in_at)}` : ""}. Enjoy the show.
              </p>
            ) : (
              <Button variant="secondary" onClick={() => downloadDataUrl(ticket.image, `xenith-ticket-${reg.reg_number}.png`)}>
                Download QR
              </Button>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}
