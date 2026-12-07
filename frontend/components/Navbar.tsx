"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { config } from "@/lib/config";
import { cn } from "@/lib/utils";
import { Badge, ButtonLink, Container } from "@/components/ui/ui";
import type { Role } from "@/types";

const LINKS: Array<{ href: string; label: string; roles: Role[] | "all" }> = [
  { href: "/", label: "Event", roles: "all" },
  { href: "/dashboard", label: "My ticket", roles: ["student"] },
  { href: "/scan", label: "Scan", roles: ["volunteer", "admin"] },
  { href: "/admin", label: "Admin", roles: ["admin"] },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 font-bold tracking-tight text-ink", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-black text-white" aria-hidden>
        X
      </span>
      <span>
        Xenith <span className="text-primary">2.0</span>
      </span>
    </Link>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Close the mobile menu on navigation.
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  const links = LINKS.filter((l) => l.roles === "all" || (user && l.roles.includes(user.role)));

  async function handleSignOut() {
    setMenuOpen(false);
    await signOut();
    router.replace("/login");
  }

  if (pathname === "/login") return null;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/75">
      <Container className="flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(pathname, l.href) ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive(pathname, l.href) ? "bg-primary-light text-primary" : "text-muted hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {config.useMockApi && <Badge tone="info">Demo mode</Badge>}
          {status === "authenticated" && user ? (
            <>
              <UserChip name={user.name} email={user.email} role={user.role} />
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:bg-canvas hover:text-ink"
              >
                Sign out
              </button>
            </>
          ) : status === "unauthenticated" ? (
            <ButtonLink href={`/login?next=${encodeURIComponent(pathname)}`} size="sm">
              Sign in
            </ButtonLink>
          ) : (
            <div className="h-8 w-24 animate-pulse rounded-md bg-line/60" aria-hidden />
          )}
        </div>

        <button
          type="button"
          className="-mr-2 rounded-md p-2 text-ink hover:bg-canvas md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden>
            {menuOpen ? (
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </Container>

      {menuOpen && (
        <div id="mobile-menu" className="border-t border-line bg-surface md:hidden">
          <Container className="flex flex-col gap-1 py-3">
            {user && (
              <div className="mb-2 border-b border-line pb-3">
                <UserChip name={user.name} email={user.email} role={user.role} />
              </div>
            )}
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(pathname, l.href) ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-2.5 text-base font-medium",
                  isActive(pathname, l.href) ? "bg-primary-light text-primary" : "text-ink hover:bg-canvas",
                )}
              >
                {l.label}
              </Link>
            ))}
            {status === "authenticated" ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-md px-3 py-2.5 text-left text-base font-medium text-danger hover:bg-red-50"
              >
                Sign out
              </button>
            ) : status === "unauthenticated" ? (
              <ButtonLink href={`/login?next=${encodeURIComponent(pathname)}`} className="mt-2" fullWidth>
                Sign in
              </ButtonLink>
            ) : null}
            {config.useMockApi && <p className="mt-2 px-3 text-xs text-muted">Demo mode: data is stored in this browser.</p>}
          </Container>
        </div>
      )}
    </header>
  );
}

function UserChip({ name, email, role }: { name: string; email: string; role: Role }) {
  const initial = (name || email).trim().charAt(0).toUpperCase();
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-light text-sm font-semibold text-primary"
        aria-hidden
      >
        {initial}
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium text-ink">{name || email}</p>
        <p className="truncate text-xs capitalize text-muted">{role}</p>
      </div>
    </div>
  );
}
