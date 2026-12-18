"use client";

import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Alert, Container, LoadingState } from "@/components/ui/Primitives";
import { useAuth } from "@/providers/AppProviders";

/**
 * Client-side convenience guard only. The Django API remains authoritative:
 * every protected endpoint re-checks JWT and roles server-side.
 */
export function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { status, isAdmin, isModerator } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/dashboard")}`);
    }
  }, [status, router, pathname]);

  if (status === "loading" || status === "unauthenticated") {
    return (
      <Container className="py-16">
        <LoadingState label="Checking your session…" />
      </Container>
    );
  }

  if (adminOnly && !isAdmin && !isModerator) {
    return (
      <Container className="py-16">
        <Alert variant="warning" title="This area is restricted">
          Admin and moderator roles are required to view administrative data. Role permissions are enforced by the API.
          <div className="mt-3">
            <Link href="/dashboard" className="btn-secondary">Back to dashboard</Link>
          </div>
        </Alert>
      </Container>
    );
  }

  return <>{children}</>;
}

export function AccessDenied() {
  return (
    <Container className="py-10">
      <Alert variant="warning" title="Access denied">
        <span className="flex items-center gap-2"><LockKeyhole className="h-4 w-4" /> You don&apos;t have permission to view this resource.</span>
      </Alert>
    </Container>
  );
}
