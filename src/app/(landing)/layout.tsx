import { FloatingNav } from "@/components/navigation/FloatingNav";
import { Home, Stethoscope, Heart, Phone } from "lucide-react";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { ServiceWorkerRegister } from "@/components/service-worker-register";

const navItems = [
  { name: "Home", link: "/", icon: <Home size={18} /> },
  { name: "Doctors", link: "/doctors", icon: <Stethoscope size={18} /> },
  { name: "Services", link: "/services", icon: <Heart size={18} /> },
  { name: "Contact", link: "/contact", icon: <Phone size={18} /> },
];

export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* <FloatingNav navItems={navItems} /> */}
      <ServiceWorkerRegister />
      <PWAInstallPrompt />
      {children}
    </>
  );
}