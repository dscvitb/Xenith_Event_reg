"use client";

/**
 * Client-side role guard. Wrap a page's content:
 *
 *   <ProtectedRoute roles={["admin"]}>...</ProtectedRoute>
 *
 * - While auth loads: spinner.
 * - Not signed in: redirects to /login?next=<current path>.
 * - Wrong role: "no access" message with a link to the user's own home.
 *
 * proxy.ts already redirects logged-out users before the page loads; this
 * handles roles and expired sessions. The Go API enforces roles for real.
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME } from "@/lib/config";
import { ButtonLink, Container, EmptyState, PageLoader } from "@/components/ui/ui";
import type { Role } from "@/types";

export default function ProtectedRoute({
  roles,
  children,
}: {
  /** Allowed roles. Omit to allow any signed-in user. */
  roles?: Role[];
  children: ReactNode;
}) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname]);

  if (status !== "authenticated" || !user) return <PageLoader />;

  if (roles && !roles.includes(user.role)) {
    return (
      <Container className="py-16">
        <EmptyState
          title="You don't have access to this page"
          description={`You're signed in as ${user.email} (${user.role}).`}
          action={<ButtonLink href={ROLE_HOME[user.role]}>Go to my page</ButtonLink>}
        />
      </Container>
    );
  }

  return <>{children}</>;
}
