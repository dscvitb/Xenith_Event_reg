"use client";

/**
 * The sticky night bar over the club.
 * - Neon wordmark (flickers on hover) + amber "2.0", and an "on air" light while
 *   registration is open. The DSC and VIT Bhopal marks sit beside it as presenters.
 * - Links: a soft lit pill follows the pointer; a pink tube sits under the active one.
 * - A string of marquee bulbs along the bottom edge, with a slow wave of light.
 * - Deepens and glows along its edge once the page scrolls.
 * - Role-aware links; a signed-in user gets an avatar with name, email, home and Sign out.
 * - Phones: a sheet that wipes down from the bar.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { DscLogo, VitBhopalLogo } from "@/components/Presenters";
import { useAuth } from "@/hooks/useAuth";
import { useEvent } from "@/hooks/useEvent";
import { ROLE_HOME } from "@/lib/config";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const EASE = [0.16, 1, 0.3, 1] as const;

type NavLink = { href: string; label: string };

const LINKS: Record<Role | "guest", NavLink[]> = {
  guest: [{ href: "/", label: "The show" }],
  student: [
    { href: "/", label: "The show" },
    { href: "/dashboard", label: "My ticket" },
  ],
  admin: [
    { href: "/", label: "The show" },
    { href: "/dashboard", label: "My ticket" },
    { href: "/admin", label: "Admin" },
    { href: "/scan", label: "Scanner" },
  ],
  volunteer: [
    { href: "/", label: "The show" },
    { href: "/scan", label: "Scanner" },
  ],
};

/** The event's own wordmark, lit in neon. The tube catches for a moment on hover. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <Link href="/" aria-label="Xenith 2.0 home" className="group inline-flex items-baseline gap-1.5">
      <span
        className={cn(
          "neon leading-[0.86] group-hover:animate-[neon-flicker_0.7s_linear]",
          small ? "text-2xl" : "text-[1.875rem]",
        )}
      >
        Xenith
      </span>
      <span className={cn("font-display text-spot", small ? "text-base" : "text-[1.125rem]")}>2.0</span>
    </Link>
  );
}

/** Best-effort display name: use user.name if present, else the email's local part. */
function displayName(email: string, name?: string): string {
  const n = name?.trim();
  if (n) return n;
  return email.split("@")[0] || email;
}

/** Round initial badge used in the desktop bar and the phone sheet. */
function Avatar({ label, active = false, size = "md" }: { label: string; active?: boolean; size?: "sm" | "md" }) {
  const initial = (label.trim()[0] ?? "?").toUpperCase();
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full border font-display leading-none transition-[border-color,box-shadow,background-color] duration-300",
        size === "sm" ? "size-9 text-sm" : "size-10 text-base",
        active
          ? "border-neon bg-fog text-ink shadow-[0_0_0_3px_rgb(255_62_154/0.18)]"
          : "border-mist bg-surface text-ink",
      )}
    >
      {initial}
    </span>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const { status, user, signOut } = useAuth();
  const { event } = useEvent();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);

  // Landing on a new route closes the phone sheet and the account menu.
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
    setMenuOpen(false);
  }

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 8));

  // While the phone sheet is open, don't scroll the page behind it.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Outside click + Escape close the avatar menu.
  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // Clear any pending hover-close timer on unmount.
  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    [],
  );

  // The sign-in page has its own stage; no bar there.
  if (pathname === "/login") return null;

  function openMenu() {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setMenuOpen(true);
  }

  // A small grace period on mouseleave, so brushing the gap between the
  // avatar and the popover doesn't dismiss it.
  function closeMenuSoon() {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setMenuOpen(false), 140);
  }

  const links = LINKS[user?.role ?? "guest"];
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const signedIn = status === "authenticated" && !!user;
  const name = user ? displayName(user.email, user.name) : "";
  const onAir = event?.registration_open === true;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 backdrop-blur-md transition-[background-color,box-shadow] duration-500",
        scrolled
          ? "bg-paper/92 shadow-[0_1px_0_0_rgb(255_62_154/0.35),0_10px_30px_-12px_rgb(255_62_154/0.35)]"
          : "bg-paper/75",
      )}
    >
      <nav aria-label="Primary" className="mx-auto flex h-16 max-w-7xl items-center gap-5 px-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <Logo />
          {onAir && (
            <span
              title="Registration is open"
              className="mb-3 size-2 rounded-full bg-neon animate-[on-air_2.4s_ease-out_infinite]"
            >
              <span className="sr-only">Registration is open</span>
            </span>
          )}
        </div>

        {/* Presenters */}
        <motion.div
          className="hidden items-center gap-3 border-l border-mist pl-5 md:flex"
          aria-label="Presented by DSC and VIT Bhopal"
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15, duration: 0.6, ease: EASE }}
        >
          <DscLogo size={28} className="transition-transform duration-300 hover:-rotate-6 hover:scale-110" />
          <VitBhopalLogo height={26} className="opacity-85 transition-opacity duration-300 hover:opacity-100" />
        </motion.div>

        {/* Desktop links */}
        <ul className="ml-auto hidden items-center gap-1 sm:flex" onMouseLeave={() => setHovered(null)}>
          {links.map((l) => {
            const active = isActive(l.href);
            return (
              <li key={l.href} className="relative" onMouseEnter={() => setHovered(l.href)}>
                {hovered === l.href && (
                  <motion.span
                    layoutId="nav-hover"
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-fog/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.04)]"
                    transition={SPRING}
                  />
                )}
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  onFocus={() => setHovered(l.href)}
                  onBlur={() => setHovered(null)}
                  className={cn(
                    "caps relative block rounded-full px-3.5 py-2 text-[0.75rem] transition-colors",
                    active ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  {l.label}
                  {active && (
                    <motion.span
                      layoutId="nav-tube"
                      aria-hidden
                      className="absolute inset-x-3.5 -bottom-[3px] h-[2px] rounded-full bg-neon shadow-[0_0_10px_1px_rgb(255_62_154/0.8)]"
                      transition={SPRING}
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Desktop auth */}
        <div className="hidden items-center gap-2 sm:flex">
          {status === "loading" ? (
            <span aria-hidden className="size-10 animate-pulse rounded-full bg-fog" />
          ) : signedIn && user ? (
            <div ref={menuRef} className="relative" onMouseEnter={openMenu} onMouseLeave={closeMenuSoon}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls="account-menu"
                aria-label={`Account: ${name}`}
                title={name}
                className="rounded-full outline-none transition-transform duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-spot"
              >
                <Avatar label={name} active={menuOpen} />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    id="account-menu"
                    role="menu"
                    aria-label="Account"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EASE }}
                    className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-xl border border-mist bg-surface shadow-[0_20px_50px_-18px_rgb(0_0_0/0.9)]"
                  >
                    <div className="flex items-center gap-3 px-3 py-3">
                      <Avatar label={name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{name}</p>
                        <p className="truncate text-xs text-muted" title={user.email}>
                          {user.email}
                        </p>
                      </div>
                    </div>

                    <div className="h-px bg-mist" />

                    <div className="p-1">
                      <Link
                        href={ROLE_HOME[user.role]}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-fog hover:text-ink"
                      >
                        {user.role === "student" ? "Open my ticket" : user.role === "admin" ? "Open admin desk" : "Open scanner"}
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          void signOut();
                        }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink-soft transition-colors hover:bg-fog hover:text-ink"
                      >
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              href="/login"
              className="caps inline-flex h-10 items-center rounded-full border border-neon/70 px-5 text-[0.75rem] text-ink transition-[background-color,color,box-shadow] duration-300 hover:bg-neon hover:text-paper hover:shadow-[0_0_24px_-2px_rgb(255_62_154/0.7)]"
            >
              Sign in
            </Link>
          )}
        </div>

        {/* Phone menu trigger */}
        <button
          type="button"
          className="ml-auto inline-flex size-10 items-center justify-center rounded-full border border-mist text-ink transition-colors hover:border-neon/60 sm:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span aria-hidden className="relative block h-3 w-5">
            <span
              className={cn(
                "absolute left-0 top-0 h-[2px] w-5 rounded bg-current transition-transform duration-300",
                open && "translate-y-[5px] rotate-45",
              )}
            />
            <span
              className={cn(
                "absolute left-0 top-[5px] h-[2px] w-5 rounded bg-current transition-opacity duration-200",
                open ? "opacity-0" : "opacity-100",
              )}
            />
            <span
              className={cn(
                "absolute left-0 top-[10px] h-[2px] w-5 rounded bg-current transition-transform duration-300",
                open && "-translate-y-[5px] -rotate-45",
              )}
            />
          </span>
        </button>
      </nav>

      {/* Marquee bulbs along the bottom edge */}
      <div aria-hidden className="bulb-edge pointer-events-none absolute inset-x-0 -bottom-[2px] h-1" />

      {/* Phone sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="mobile-menu"
            id="mobile-menu"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.45, ease: EASE }}
            className="fixed inset-x-0 top-16 z-40 border-b border-mist bg-surface/95 backdrop-blur-md sm:hidden"
          >
            <ul className="mx-auto max-w-7xl px-5 py-3">
              {links.map((l, i) => {
                const active = isActive(l.href);
                return (
                  <motion.li
                    key={l.href}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + i * 0.05, duration: 0.3 }}
                  >
                    <Link
                      href={l.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between border-b border-mist/60 py-4 text-xl font-semibold transition-colors",
                        active ? "text-ink" : "text-ink-soft hover:text-ink",
                      )}
                      onClick={() => setOpen(false)}
                    >
                      {l.label}
                      {active && (
                        <span aria-hidden className="size-2 rounded-full bg-neon shadow-[0_0_8px_2px_rgb(255_62_154/0.7)]" />
                      )}
                    </Link>
                  </motion.li>
                );
              })}

              <motion.li
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + links.length * 0.05, duration: 0.3 }}
                className="pb-2 pt-4"
              >
                {signedIn && user ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Avatar label={name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void signOut();
                      }}
                      className="caps inline-flex h-11 w-full items-center justify-center rounded-full border border-mist px-5 text-[0.75rem] text-ink"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="caps inline-flex h-12 w-full items-center justify-center rounded-full bg-neon px-6 text-[0.8125rem] text-paper shadow-[0_8px_24px_-10px_rgb(255_62_154/0.7)]"
                  >
                    Sign in
                  </Link>
                )}
              </motion.li>

              <motion.li
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 + links.length * 0.05, duration: 0.3 }}
                className="flex items-center gap-3 border-t border-mist/60 pb-3 pt-4"
                aria-label="Presented by DSC and VIT Bhopal"
              >
                <DscLogo size={28} />
                <VitBhopalLogo height={24} />
              </motion.li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
