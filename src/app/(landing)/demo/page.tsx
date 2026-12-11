import type { Metadata } from "next";
import { DemoClient } from "./DemoClient";

export const metadata: Metadata = {
  title: "Try the demo - Taalbe",
  description: "Scan a QR code and order from a demo café, just like your guests would. No sign-up needed.",
  icons: { icon: "/brand/taalbe-icon.png", apple: "/apple-icon.png" },
};

export default function DemoPage() {
  return <DemoClient />;
}
