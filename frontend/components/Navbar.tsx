"use client";

/**
 * The sticky night bar.
 * - Neon wordmark + amber "2.0" (the sign).
 * - Caps links, pink tube underline under the active one (layoutId="nav-tube").
 * - Role-aware: students see "My ticket" → /dashboard; admin → /admin and /scan; volunteer → /scan.
 * - Signed in: a circle avatar (initial) instead of the email chip. Hover or click
 *   reveals name, email, home link and Sign out.
 * - Phone sheet slides down with a clip-path wipe (menu-wipe).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME } from "@/lib/config";
import { cn } from "@/lib/utils";

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
const EASE = [0.16, 1, 0.3, 1] as const;

type NavLink = { href: string; label: string };

const STUDENT_LINKS: NavLink[] = [
  { href: "/", label: "The show" },
  { href: "/dashboard", label: "My ticket" },
];
const ADMIN_LINKS: NavLink[] = [
  { href: "/", label: "The show" },
   { href: "/dashboard", label: "My ticket" },
  { href: "/admin", label: "Admin" },
  { href: "/scan", label: "Scanner" }, // <-- Added Scanner for Admins
];
const VOLUNTEER_LINKS: NavLink[] = [
  { href: "/", label: "The show" },
  { href: "/scan", label: "Scanner" },
];

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Xenith 2.0 — home"
      className="inline-flex items-baseline gap-1.5"
    >
      <span
        className={cn(
          "neon leading-[0.86]",
          small ? "text-2xl" : "text-[1.875rem]",
        )}
      >
        Xenith
      </span>
      <span
        className={cn(
          "font-display text-spot",
          small ? "text-base" : "text-[1.125rem]",
        )}
      >
        2.0
      </span>
    </Link>
  );
}

/** Best-effort display name: use user.name if present, else the email's local part. */
function displayName(email: string, name?: string): string {
  const n = name?.trim();
  if (n) return n;
  const local = email.split("@")[0] ?? email;
  return local || email;
}

/** Round initial badge used in the desktop navbar and the mobile sheet. */
function Avatar({
  label,
  active = false,
  size = "md",
}: {
  label: string;
  active?: boolean;
  size?: "sm" | "md";
}) {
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
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);

  // Close the phone sheet whenever we land on a new route.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close the account menu when the route changes too.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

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

  // Cleanup any lingering hover close timer.
  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    [],
  );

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

  const links: NavLink[] = !user
    ? [{ href: "/", label: "The show" }]
    : user.role === "admin"
      ? ADMIN_LINKS
      : user.role === "volunteer"
        ? VOLUNTEER_LINKS
        : STUDENT_LINKS;

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const signedIn = status === "authenticated" && !!user;
  const name = user ? displayName(user.email, (user as { name?: string }).name) : "";

  return (
    <header className="sticky top-0 z-50 border-b border-mist/70 bg-paper/80 backdrop-blur-md">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8"
      >
        <Logo />

        {/* Desktop links */}
        <ul className="ml-auto hidden items-center gap-1 sm:flex">
          {links.map((l) => {
            const active = isActive(l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "caps relative block px-3 py-2 text-[0.75rem] transition-colors",
                    active ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  {l.label}
                  {active && (
                    <motion.span
                      layoutId="nav-tube"
                      aria-hidden
                      className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-neon shadow-[0_0_10px_1px_rgb(255_62_154/0.8)]"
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
            <span
              aria-hidden
              className="h-10 w-10 animate-pulse rounded-full bg-fog"
            />
          ) : signedIn && user ? (
            <div
              ref={menuRef}
              className="relative"
              onMouseEnter={openMenu}
              onMouseLeave={closeMenuSoon}
            >
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls="account-menu"
                aria-label={`Account — ${name}`}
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
                        {user.role === "student"
                          ? "Open my ticket"
                          : user.role === "admin"
                            ? "Open admin desk"
                            : "Open scanner"}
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
          className="ml-auto inline-flex size-10 items-center justify-center rounded-full border border-mist text-ink sm:hidden"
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
                        "block border-b border-mist/60 py-4 text-xl font-semibold transition-colors",
                        active ? "text-ink" : "text-ink-soft hover:text-ink",
                      )}
                      onClick={() => setOpen(false)}
                    >
                      {l.label}
                    </Link>
                  </motion.li>
                );
              })}

              <motion.li
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + links.length * 0.05, duration: 0.3 }}
                className="pt-4 pb-2"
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
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}