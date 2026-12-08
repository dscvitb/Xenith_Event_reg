"use client";

import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";

import Presenters from "@/components/Presenters";
import { MicStand, NeonSign, Reveal, Spotlight } from "@/components/Stage";
import { Alert, Arrow, Button, ButtonLink, Skeleton } from "@/components/ui/ui";
import { useAuth } from "@/hooks/useAuth";
import { useEvent } from "@/hooks/useEvent";
import { useRegistration } from "@/hooks/useRegistration";
import { ROLE_HOME, config } from "@/lib/config";
import { getErrorMessage } from "@/lib/errors";
import { cn, formatPrice, formatTime } from "@/lib/utils";
import type { Event, Registration } from "@/types";

const EASE = [0.16, 1, 0.3, 1] as const;

export default function HomePage() {
  const { event, loading, error, refresh } = useEvent();

  return (
    <>
      <Hero event={event} loading={loading && !event} error={error && !event ? error : null} onRetry={refresh} />
      <RunningOrder event={event} />
      <Closing event={event} />
      <Footer />
    </>
  );
}

// ---------- Hero: the stage ----------

function Hero({
  event,
  loading,
  error,
  onRetry,
}: {
  event: Event | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <section className="brick-wall relative isolate overflow-hidden">
      <Spotlight restX={0.74} restY={0.7} />

      <div className="relative mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl grid-rows-[1fr_auto] px-5 sm:px-8">
        <div className="grid items-end gap-10 pb-10 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:pb-14 lg:pt-16">
          <div className="min-w-0">
            <motion.div
              initial={{ opacity: 0.4, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE }}
            >
              <Presenters size="md" />
            </motion.div>

            <h1 className="mt-10 sm:mt-14">
              <NeonSign className="text-[clamp(5rem,21vw,10.5rem)]" delay={0.1} duration={1.2}>
                Xenith
              </NeonSign>
              <motion.span
                className="font-display ml-3 inline-block align-top text-[clamp(2.5rem,9vw,5rem)] text-spot sm:ml-5"
                initial={{ opacity: 0.3, y: 12, rotate: -10 }}
                animate={{ opacity: 1, y: 0, rotate: -4 }}
                transition={{ delay: 0.9, type: "spring", stiffness: 260, damping: 12 }}
              >
                2.0
              </motion.span>
            </h1>

            <motion.p
              className="font-display mt-4 text-[clamp(1.75rem,5vw,3rem)] text-silver"
              initial={{ opacity: 0.35, letterSpacing: "0.2em" }}
              animate={{ opacity: 1, letterSpacing: "0.04em" }}
              transition={{ delay: 0.35, duration: 1.1, ease: EASE }}
            >
              A stand-up comedy night
            </motion.p>

            <motion.div
              className="mt-7 flex max-w-2xl flex-col gap-8"
              initial={{ opacity: 0.4, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.8, ease: EASE }}
            >
              <p className="max-w-[36rem] text-lg leading-relaxed text-ink-soft">
                The lights go down, the mic goes live, and VIT Bhopal gets an evening of stand-up, brought to you by
                DSC, the Data Science Club. Register, pay the entry fee and upload your screenshot. Once an organiser
                checks it, your QR ticket is ready.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-4">
                {error ? (
                  <Alert
                    tone="danger"
                    title="Couldn't load the show"
                    className="w-full max-w-md"
                    action={
                      <Button size="sm" variant="secondary" onClick={onRetry}>
                        Retry
                      </Button>
                    }
                  >
                    {getErrorMessage(error)}
                  </Alert>
                ) : loading || !event ? (
                  <Skeleton className="h-14 w-56 rounded-full" />
                ) : (
                  <HeroAction event={event} />
                )}
              </div>
            </motion.div>
          </div>

          {/* Stage right: the mystery headliner next to the mic */}
          <motion.div
            className="pointer-events-none hidden items-end justify-center gap-2 self-end lg:flex"
            initial={{ opacity: 0.3, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 1.2, ease: EASE }}
          >
            
            <MicStand className="h-[min(56vh,30rem)] w-auto drop-shadow-[0_30px_40px_rgb(0_0_0/0.6)]" />
          </motion.div>
        </div>

        <Marquee event={event} loading={loading} />
      </div>
    </section>
  );
}

/** The main action, depending on who is looking. */
function HeroAction({ event }: { event: Event }) {
  const { status, user } = useAuth();
  const { registration, loading } = useRegistration();

  if (status === "loading" || (user?.role === "student" && loading)) {
    return <Skeleton className="h-14 w-56 rounded-full" />;
  }

  if (user && user.role !== "student") {
    return (
      <ButtonLink href={ROLE_HOME[user.role]} size="lg">
        {user.role === "admin" ? "Open admin" : "Open scanner"}
        <Arrow />
      </ButtonLink>
    );
  }

  if (registration) {
    return (
      <ButtonLink href="/dashboard" size="lg">
        {registration.status === "APPROVED" ? "Show my QR ticket" : "See my registration"}
        <Arrow />
      </ButtonLink>
    );
  }

  if (!event.registration_open) {
    return <p className="font-display text-4xl text-muted">Registration is closed</p>;
  }

  return (
    <>
      <ButtonLink id="hero-register" href="/register" size="lg">
        Register now
        <Arrow />
      </ButtonLink>
      <ButtonLink href="#how" size="lg" variant="secondary">
        How it works
      </ButtonLink>
    </>
  );
}

// ---------- Marquee: the show's facts on a bulb-lit board ----------

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const weekdayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "long" });
const BULBS = 28;

function BulbRow({ lit, offset = 0 }: { lit: boolean; offset?: number }) {
  return (
    <div aria-hidden className="flex justify-between px-4">
      {Array.from({ length: BULBS }, (_, i) => (
        <span
          key={i}
          className={cn("bulb", lit && "is-lit", i >= 14 && "max-sm:hidden")}
          style={{ transitionDelay: `${(i + offset) * 35}ms` }}
        />
      ))}
    </div>
  );
}

function Marquee({ event, loading }: { event: Event | undefined; loading: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const lit = useInView(ref, { once: true, amount: 0.4 });
  const date = event ? new Date(event.date) : null;
  const valid = date && !Number.isNaN(date.getTime());
  const cells = event
    ? [
        { label: "Date", value: valid ? dayFmt.format(date) : "-", sub: valid ? `${weekdayFmt.format(date)}, ${date.getFullYear()}` : "" },
        { label: "Starts", value: formatTime(event.date), sub: "Bring your QR" },
        { label: "Venue", value: event.venue.replace(/-/g, "‑"), sub: "" },
        { label: "Entry", value: formatPrice(event.price), sub: "Pay by UPI, upload proof" },
      ]
    : [];

  return (
    <div ref={ref} className="pb-8">
      <div className="rounded-[1.25rem] border border-mist bg-surface/85 py-3 shadow-[0_30px_70px_-30px_rgb(0_0_0/0.9)] backdrop-blur-md">
        <BulbRow lit={lit} />
        <dl className="grid grid-cols-2 md:grid-cols-4">
          {loading || !event
            ? Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="px-5 py-5 sm:px-7">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="mt-3 h-8 w-28" />
                </div>
              ))
            : cells.map((c, i) => (
                <motion.div
                  key={c.label}
                  className={cn(
                    "min-w-0 px-5 py-4 sm:px-7",
                    i % 2 === 1 && "border-l border-mist",
                    i > 1 && "border-t border-mist md:border-t-0",
                    i === 2 && "md:border-l",
                  )}
                  initial={{ opacity: 0.2 }}
                  animate={lit ? { opacity: 1 } : undefined}
                  transition={{ delay: 0.25 + i * 0.12, duration: 0.5 }}
                >
                  <dt className="caps text-[0.625rem] text-muted">{c.label}</dt>
                  <dd
                    className={cn(
                      "font-display tabular mt-2 text-ink",
                      c.label === "Venue"
                        ? "line-clamp-2 text-[clamp(1.5rem,2.4vw,2.125rem)] leading-[0.95]"
                        : "truncate text-[clamp(1.875rem,3.2vw,2.75rem)]",
                      c.label === "Entry" && "text-spot",
                    )}
                  >
                    {c.value}
                  </dd>
                  {c.sub && <dd className="mt-1.5 truncate text-xs text-muted">{c.sub}</dd>}
                </motion.div>
              ))}
        </dl>
        <BulbRow lit={lit} offset={BULBS} />
      </div>
      {config.useMockApi && event && (
        <p className="mt-3 px-2 text-xs text-muted">
          Sample details: date, venue and fee are to be confirmed by the organisers.
        </p>
      )}
    </div>
  );
}

// ---------- Running order: how you get in ----------

type MarkState = "done" | "waiting" | "rejected" | "todo";

function stepStates(signedIn: boolean, reg: Registration | null | undefined): MarkState[] {
  return [
    signedIn ? "done" : "todo",
    reg ? "done" : "todo",
    !reg ? "todo" : reg.status === "APPROVED" ? "done" : reg.status === "REJECTED" ? "rejected" : "waiting",
    reg?.checked_in ? "done" : "todo",
  ];
}

const MARK_LABEL: Record<MarkState, string> = {
  done: "Done",
  waiting: "With an organiser",
  rejected: "Rejected",
  todo: "Not yet",
};

function Mark({ state }: { state: MarkState }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden
        className={cn(
          "relative size-3 shrink-0 rounded-full",
          state === "done" && "bg-success shadow-[0_0_8px_1px_rgb(99_242_196/0.55)]",
          state === "waiting" && "border-[1.5px] border-dashed border-spot",
          state === "rejected" &&
            "border-[1.5px] border-signal after:absolute after:left-1/2 after:top-[-3px] after:h-[calc(100%+6px)] after:w-[1.5px] after:-translate-x-1/2 after:rotate-45 after:bg-signal",
          state === "todo" && "border-[1.5px] border-rain",
        )}
      />
      <span
        className={cn(
          "caps text-[0.625rem]",
          state === "rejected" ? "text-signal" : state === "waiting" ? "text-spot" : state === "done" ? "text-success" : "text-muted",
        )}
      >
        {MARK_LABEL[state]}
      </span>
    </span>
  );
}

function RunningOrder({ event }: { event: Event | undefined }) {
  const { status, user } = useAuth();
  const { registration } = useRegistration();
  const isStudent = user?.role === "student";
  const states = stepStates(status === "authenticated", registration);
  const listRef = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: listRef, offset: ["start 75%", "end 55%"] });
  const tube = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  const steps = [
    { word: "Sign in", body: `With your @${config.collegeDomain} Google account. That's how we know it's you.` },
    {
      word: "Pay & upload",
      body: `Pay ${event ? formatPrice(event.price) : "the entry fee"} by UPI, then upload the screenshot here. JPG or PNG, up to 5 MB.`,
    },
    {
      word: "Get checked",
      body:
        registration?.status === "REJECTED" && registration.reject_reason
          ? `Rejected: ${registration.reject_reason}. You can submit again.`
          : "An organiser checks every payment by hand before a ticket is issued.",
    },
    { word: "Walk in", body: "Your QR ticket appears on your dashboard. Show it at the door; it scans once." },
  ];

  return (
    <section id="how" className="relative scroll-mt-20 overflow-x-clip">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-20 lg:py-32">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Reveal>
            <h2 className="font-display text-[clamp(3rem,6vw,5rem)] text-balance text-ink">
              How you get <span className="neon">in</span>
            </h2>
            <p className="mt-5 max-w-xs leading-relaxed text-ink-soft">
              Four steps, and no ticket is issued until a real person has seen your payment.
              {isStudent && " Your own progress is marked on each step."}
            </p>
          </Reveal>
        </div>

        <ol ref={listRef} className="relative pl-10 sm:pl-14">
          {/* The tube that lights down the running order as you scroll */}
          <span aria-hidden className="absolute bottom-6 left-[0.6875rem] top-6 w-[2px] rounded-full bg-mist sm:left-[1.1875rem]" />
          <motion.span
            aria-hidden
            style={{ scaleY: tube }}
            className="absolute bottom-6 left-[0.6875rem] top-6 w-[2px] origin-top rounded-full bg-neon shadow-[0_0_12px_2px_rgb(255_62_154/0.7)] sm:left-[1.1875rem]"
          />
          {steps.map((s, i) => (
            <Step key={s.word} index={i} total={steps.length} progress={tube}>
              <div className="grid gap-x-10 gap-y-3 border-b border-mist/70 py-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] sm:items-end">
                <p
                  className={cn(
                    "font-display text-[clamp(2.75rem,5vw,4.75rem)] sm:whitespace-nowrap",
                    isStudent && states[i] !== "done" ? "text-rain" : "text-ink",
                    isStudent && states[i] === "rejected" && "text-signal line-through decoration-[0.06em]",
                  )}
                >
                  {s.word}
                </p>
                <div className="space-y-3 sm:pb-2">
                  {isStudent && <Mark state={states[i]} />}
                  <p className="text-[0.9375rem] leading-relaxed text-ink-soft">{s.body}</p>
                </div>
              </div>
            </Step>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** One running-order line; its bulb lights when the tube reaches it. */
function Step({
  index,
  total,
  progress,
  children,
}: {
  index: number;
  total: number;
  progress: MotionValue<number>;
  children: ReactNode;
}) {
  const at = index / (total - 1);
  const glow = useTransform(progress, [Math.max(0, at - 0.12), at], [0, 1]);
  const scale = useTransform(glow, [0, 1], [0.7, 1]);
  return (
    <li className="relative">
      <span
        aria-hidden
        className="absolute -left-10 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full border border-mist bg-paper sm:-left-14 sm:size-10"
      >
        <motion.span
          style={{ opacity: glow, scale }}
          className="absolute inset-0 rounded-full border border-neon shadow-[0_0_16px_2px_rgb(255_62_154/0.6)]"
        />
        <span className="font-display relative text-sm text-ink sm:text-xl">{index + 1}</span>
      </span>
      <Reveal delay={0.05} y={14}>
        {children}
      </Reveal>
    </li>
  );
}

// ---------- Closing: the ticket ----------

function Closing({ event }: { event: Event | undefined }) {
  return (
    <section className="brick-wall relative isolate overflow-hidden border-y border-mist">
      <Spotlight restX={0.3} restY={0.55} />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-24 sm:px-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:py-32">
        <div className="flex justify-center">
          <TicketStub event={event} />
        </div>
        <div>
          <Reveal>
            <p className="font-display text-[clamp(3.5rem,10vw,8rem)] text-ink">
              One QR.
              <br />
              <span className="neon">One entry.</span>
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-8 max-w-md leading-relaxed text-ink-soft">
              Every ticket is tied to one college account and stops working the moment it is scanned. A screenshot of
              someone else&apos;s QR won&apos;t get a second person in.
            </p>
            {event?.registration_open && (
              <ButtonLink href="/register" size="lg" className="mt-9">
                Register now
                <Arrow />
              </ButtonLink>
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/** Deterministic dot pattern: an illustration of a QR, not a real code. */
const QR_CELLS = (() => {
  let seed = 20270123;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: 121 }, (_, i) => {
    const r = Math.floor(i / 11);
    const c = i % 11;
    const finder = (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
    return finder || rand() > 0.52;
  });
})();

function TicketStub({ event }: { event: Event | undefined }) {
  const reduce = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 150, damping: 18 });
  const rotateY = useSpring(ry, { stiffness: 150, damping: 18 });

  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 16);
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 12);
  }

  return (
    <motion.div
      aria-hidden
      className="relative w-full max-w-[22rem] [perspective:900px]"
      initial={{ opacity: 0, y: 40, rotate: -6 }}
      whileInView={{ opacity: 1, y: 0, rotate: -3 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ type: "spring", stiffness: 90, damping: 16 }}
      onPointerMove={onMove}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      <motion.div
        style={{ rotateX, rotateY }}
        className="relative overflow-hidden rounded-[1.5rem] bg-ink text-paper shadow-[0_40px_80px_-30px_rgb(0_0_0/0.95),0_0_70px_-25px_rgb(255_62_154/0.55)]"
      >
        <div className="flex items-start justify-between gap-4 px-7 pt-7">
          <div>
            <p className="font-display text-[2.75rem] leading-none">Admit one</p>
            <p className="caps mt-2 text-[0.625rem] text-paper/75">Xenith 2.0 · Stand-up night</p>
          </div>
          <span className="font-display rounded-full bg-neon px-3 py-1 text-lg text-paper">2.0</span>
        </div>
        {/* perforation with punched notches */}
        <div className="relative my-6">
          <span className="absolute -left-4 top-1/2 size-8 -translate-y-1/2 rounded-full bg-paper" />
          <span className="absolute -right-4 top-1/2 size-8 -translate-y-1/2 rounded-full bg-paper" />
          <div className="mx-6 border-t-2 border-dashed border-paper/25" />
        </div>
        <div className="flex items-end gap-6 px-7 pb-7">
          <div className="grid size-28 shrink-0 grid-cols-11 gap-[2px] rounded-lg bg-white p-2">
            {QR_CELLS.map((on, i) => (
              <span key={i} className={on ? "bg-paper" : "bg-transparent"} />
            ))}
          </div>
          <dl className="min-w-0 space-y-2 text-sm">
            <div>
              <dt className="caps text-[0.625rem] text-paper/70">Entry</dt>
              <dd className="font-display text-2xl">{event ? formatPrice(event.price) : "-"}</dd>
            </div>
            <div>
              <dt className="caps text-[0.625rem] text-paper/70">Scans</dt>
              <dd className="font-display text-2xl">Once</dd>
            </div>
          </dl>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ---------- Footer ----------

function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <Presenters size="sm" />
      <p className="text-sm text-muted">
        Xenith 2.0 is organised by{" "}
        <a
          href="https://dsc-vitb.vercel.app/"
          target="_blank"
          rel="noreferrer"
          className="text-ink-soft underline hover:text-neon-hot"
        >
          DSC, the Data Science Club
        </a>{" "}
        of VIT Bhopal.
      </p>
    </footer>
  );
}