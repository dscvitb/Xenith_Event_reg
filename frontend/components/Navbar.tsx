"use client";

/**
 * App shell navigation: a sticky top bar over the club.
 * Desktop: wordmark, presenters, links with a sliding neon underline, the
 * "registration" sign and the account. Phones: wordmark + a menu sheet.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DscLogo, VitBhopalLogo } from "@/components/Presenters";
import { useAuth } from "@/hooks/useAuth";
import { useEvent } from "@/hooks/useEvent";
import { config } from "@/lib/config";
import { cn, formatPrice } from "@/lib/utils";
import type { Role } from "@/types";

const LINKS: Array<{ href: string; label: string; roles: Role[] | "all" }> = [
  { href: "/", label: "The show", roles: "all" },
  { href: "/dashboard", label: "My ticket", roles: ["student"] },
  { href: "/scan", label: "Scan", roles: ["volunteer", "admin"] },
  { href: "/admin", label: "Admin", roles: ["admin"] },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** The event's own wordmark, lit in neon. */
export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  return (
    <Link
      href="/"
      aria-label="Xenith 2.0 home"
      className={cn("inline-flex items-baseline gap-1.5 whitespace-nowrap", className)}
    >
      <span className={cn("neon", size === "lg" ? "text-5xl" : "text-[1.875rem]")}>Xenith</span>
      <span className={cn("font-display text-spot", size === "lg" ? "text-2xl" : "text-lg")}>2.0</span>
    </Link>
  );
}

/** Little "on air" style sign: lit pink when registration is open. */
function RegistrationSign({ open, price }: { open: boolean; price: number }) {
  return (
    <div className="flex items-center gap-2.5" title={`${formatPrice(price)} entry`}>
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          open ? "bg-neon shadow-[0_0_8px_2px_rgb(255_62_154/0.65)]" : "bg-rain",
        )}
      />
      <span className={cn("caps text-[0.6875rem]", open ? "text-ink" : "text-muted")}>
        Registration {open ? "open" : "closed"}
      </span>
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, signOut } = useAuth();
  const { event } = useEvent();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Close the phone menu on navigation.
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  if (pathname === "/login") return null;

  const links = LINKS.filter((l) => l.roles === "all" || (user && l.roles.includes(user.role)));
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;

  async function handleSignOut() {
    setMenuOpen(false);
    await signOut();
    router.replace("/login");
  }

  const account =
    status === "authenticated" && user ? (
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className="font-display grid size-9 shrink-0 place-items-center rounded-full border border-mist bg-surface text-lg text-spot"
        >
          {(user.name || user.email).trim().charAt(0)}
        </span>
        <div className="min-w-0 leading-tight">
          <p className="max-w-40 truncate text-sm font-semibold">{user.name || user.email}</p>
          <button
            type="button"
            onClick={handleSignOut}
            className="caps text-[0.625rem] text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {user.role} · Sign out
          </button>
        </div>
      </div>
    ) : status === "unauthenticated" ? (
      <Link
        href={loginHref}
        className="caps inline-flex h-10 items-center justify-center rounded-full border border-neon/70 px-5 text-[0.75rem] text-ink transition-[background-color,box-shadow,color] duration-300 hover:bg-neon hover:text-paper hover:shadow-[0_0_24px_-2px_rgb(255_62_154/0.7)]"
      >
        Sign in
      </Link>
    ) : (
      <div className="h-10 w-28 animate-pulse rounded-full bg-fog" aria-hidden />
    );

  return (
    <header className="sticky top-0 z-40 border-b border-mist/70 bg-paper/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8">
        <Logo />

        <div className="hidden items-center gap-3 border-l border-mist pl-6 lg:flex" aria-label="Presented by DSC and VIT Bhopal">
          <DscLogo size={32} />
          <VitBhopalLogo height={30} />
        </div>

        <nav aria-label="Main" className="ml-auto hidden md:block">
          <ul className="flex items-center gap-1">
            {links.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <li key={l.href} className="relative">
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
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-6 md:ml-0">
          {event && (
            <div className="hidden xl:block">
              <RegistrationSign open={event.registration_open} price={event.price} />
            </div>
          )}
          <div className="hidden md:block">{account}</div>
          <button
            type="button"
            className="caps -mr-2 flex h-10 items-center gap-2 px-2 text-[0.75rem] md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? "Close" : "Menu"}
            <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden>
              <motion.path
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                animate={{ d: menuOpen ? "M5 5L15 15" : "M3 7L17 7" }}
              />
              <motion.path
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                animate={{ d: menuOpen ? "M15 5L5 15" : "M3 13L17 13" }}
              />
            </svg>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.div
            id="mobile-menu"
            key="menu"
            initial={{ clipPath: "inset(0 0 100% 0)", opacity: 0.4 }}
            animate={{ clipPath: "inset(0 0 0% 0)", opacity: 1 }}
            exit={{ clipPath: "inset(0 0 100% 0)", opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-x-0 top-full border-b border-mist bg-paper px-5 pb-8 pt-4 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] md:hidden"
          >
            <nav aria-label="Main">
              <ul className="flex flex-col">
                {links.map((l, i) => {
                  const active = isActive(pathname, l.href);
                  return (
                    <motion.li
                      key={l.href}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.06 + i * 0.05 }}
                    >
                      <Link
                        href={l.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center justify-between border-b border-mist/60 py-3.5",
                          active ? "neon text-[2.5rem]" : "font-display text-[2.5rem] text-silver",
                        )}
                      >
                        {l.label}
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            </nav>
            <div className="mt-6 flex flex-col gap-6">
              {event && <RegistrationSign open={event.registration_open} price={event.price} />}
              {account}
              <div className="flex items-center gap-3 border-t border-mist pt-5">
                <DscLogo size={30} />
                <VitBhopalLogo height={24} />
                <span className="caps text-[0.625rem] text-muted">present</span>
              </div>
              {config.useMockApi && (
                <p className="text-xs text-muted">Demo mode. Data stays in this browser.</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
