import type { Metadata } from "next";
import { GetStartedForm } from "./GetStartedForm";

export const metadata: Metadata = {
  title: "Get started - Taalbe",
  description: "Bring your cafe to Taalbe: QR ordering, kitchen display, billing and more.",
  icons: { icon: "/brand/taalbe-icon.png", apple: "/apple-icon.png" },
};

export default async function GetStartedPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[]; view?: string | string[]; email?: string | string[] }>;
}) {
  const { plan, view, email } = await searchParams;
  return (
    <GetStartedForm
      planId={typeof plan === "string" ? plan : undefined}
      previewPublic={view === "public"}
      // From the email box on the landing page hero.
      email={typeof email === "string" ? email.slice(0, 120) : undefined}
    />
  );
}
