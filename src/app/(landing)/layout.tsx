import { Fraunces } from "next/font/google";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { ServiceWorkerRegister } from "@/components/service-worker-register";

// Display serif for the landing page headlines.
const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={fraunces.variable}>
      <ServiceWorkerRegister />
      <PWAInstallPrompt />
      {children}
    </div>
  );
}
