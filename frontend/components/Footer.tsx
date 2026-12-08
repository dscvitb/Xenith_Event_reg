"use client";

/**
 * Site footer: sign, presenters, show links, the club, and the night's facts.
 * Hidden on the admin desk and the door scanner, which are working screens.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/Navbar";
import Presenters from "@/components/Presenters";
import { useEvent } from "@/hooks/useEvent";
import { config } from "@/lib/config";
import { formatDateTime, formatPrice } from "@/lib/utils";

const DSC_URL = "https://dsc-vitb.vercel.app";
const DSC_EMAIL = "dsc.vitb@vitbhopal.ac.in";
const VIT_URL = "https://vitbhopal.ac.in";

const SHOW_LINKS = [
  { href: "/", label: "The show" },
  { href: "/#how", label: "How you get in" },
  { href: "/register", label: "Register" },
  { href: "/dashboard", label: "My ticket" },
];

const CLUB_LINKS = [
  { href: DSC_URL, label: "DSC website" },
  { href: `${DSC_URL}/about`, label: "About the club" },
  { href: `${DSC_URL}/events`, label: "Club events" },
  { href: `${DSC_URL}/join`, label: "Join DSC" },
  { href: VIT_URL, label: "VIT Bhopal" },
];

const HIDDEN_ON = ["/admin", "/scan"];

const LINK = "inline-block py-1 text-sm text-ink-soft transition-colors hover:text-neon-hot";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="caps text-[0.6875rem] text-spot">{title}</h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export default function Footer() {
  const pathname = usePathname();
  const { event } = useEvent();

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  return (
    <footer className="border-t border-mist bg-surface">
      <div aria-hidden className="flex justify-between overflow-hidden px-5 pt-3 sm:px-8">
        {Array.from({ length: 32 }, (_, i) => (
          <span key={i} className={i >= 16 ? "bulb is-lit max-sm:hidden" : "bulb is-lit"} />
        ))}
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="min-w-0">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-soft">
            A stand-up comedy night at VIT Bhopal, organised by DSC, the Data Science Club.
          </p>
          <Presenters size="sm" label={false} className="mt-6" />
        </div>

        <nav aria-label="The show">
          <Column title="The show">
            <ul>
              {SHOW_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={LINK}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </Column>
        </nav>

        <nav aria-label="The club">
          <Column title="The club">
            <ul>
              {CLUB_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer" className={LINK}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </Column>
        </nav>

        <Column title="On the night">
          {event && (
            <dl className="space-y-3 text-sm">
              {[
                ["When", formatDateTime(event.date)],
                ["Where", event.venue],
                ["Entry", formatPrice(event.price)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="caps text-[0.625rem] text-muted">{label}</dt>
                  <dd className="tabular mt-0.5 text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {config.useMockApi && event && <p className="mt-3 text-xs text-muted">Sample details, to be confirmed.</p>}
          <p className="mt-5 text-sm text-muted">Questions? Write to us:</p>
          <a href={`mailto:${DSC_EMAIL}`} className={`${LINK} break-all underline`}>
            {DSC_EMAIL}
          </a>
        </Column>
      </div>

      <div className="border-t border-mist">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Xenith 2.0 · DSC, VIT Bhopal. Every payment is checked by an organiser; every ticket scans once.</p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="caps shrink-0 self-start text-[0.6875rem] text-ink-soft transition-colors hover:text-neon-hot sm:self-auto"
          >
            Back to top ↑
          </button>
        </div>
      </div>
    </footer>
  );
}
