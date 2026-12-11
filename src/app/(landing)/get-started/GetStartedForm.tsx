"use client";

// /get-started: the single cafe onboarding page. Visitors send a request for
// approval; a signed-in super admin creates the cafe directly.
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/mode-toggle";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { BrandLogo } from "../components/BrandLogo";
import { isSuperAdminEmail } from "../../../../super-admin";

export function GetStartedForm({
  planId,
  previewPublic = false,
  email,
}: {
  planId?: string;
  previewPublic?: boolean;
  email?: string;
}) {
  const currentUser = useCurrentUser();
  // ?view=public lets a super admin see the page as a new cafe does.
  const isAdmin = isSuperAdminEmail(currentUser?.email) && !previewPublic;

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 pt-5">
        <Link href="/" aria-label="Taalbe">
          <BrandLogo size={30} />
        </Link>
        <div className="flex items-center gap-2">
          <ModeToggle />
          {currentUser ? (
            <Button asChild variant="ghost" className="rounded-full">
              <Link href="/manage">Dashboard</Link>
            </Button>
          ) : (
            <Button asChild variant="ghost" className="rounded-full">
              <Link href="/login">Log in</Link>
            </Button>
          )}
        </div>
      </header>

      {currentUser === undefined ? (
        <div className="flex justify-center py-24">
          <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : isAdmin ? (
        <OnboardingWizard key="admin" mode="admin" planId={planId} title="Add a new cafe" />
      ) : (
        <OnboardingWizard
          key="public"
          mode="public"
          planId={planId}
          email={email}
          title="Bring your cafe to Taalbe"
          subtitle="Tell us about your cafe and what you need in three short steps. We'll review it and set you up."
        />
      )}
    </div>
  );
}
