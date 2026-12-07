import type { Metadata } from "next";
import { GetStartedForm } from "./GetStartedForm";

export const metadata: Metadata = {
  title: "Get started - Taalbe",
  description: "Bring your cafe to Taalbe: QR ordering, kitchen display, billing and more.",
  icons: { icon: "/images/taalbe-logo.png", apple: "/images/taalbe-logo.png" },
};

export default async function GetStartedPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[]; view?: string | string[] }>;
}) {
  const { plan, view } = await searchParams;
  return <GetStartedForm planId={typeof plan === "string" ? plan : undefined} previewPublic={view === "public"} />;
}
