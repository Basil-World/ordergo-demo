import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, ChefHat, QrCode, Smartphone, Users } from "lucide-react";

import { ModeToggle } from "@/components/mode-toggle";

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="px-6 h-16 flex items-center justify-between border-b">
        <div className="flex items-center gap-2 font-bold text-xl">
          <ChefHat className="w-6 h-6 text-orange-500" />
          <span>OrderGo</span>
        </div>
        <nav className="flex gap-4 items-center">
          <ModeToggle />
          <Link href="/manage">
            <Button variant="ghost">Login</Button>
          </Link>
          <Link href="/manage">
            <Button>Get Started</Button>
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-20 px-6 text-center max-w-4xl mx-auto space-y-6">
          <h1 className="text-5xl font-bold tracking-tight">
            Streamline Your Restaurant with <span className="text-orange-500">OrderGo</span>
          </h1>
          <p className="text-xl text-muted-foreground">
            The all-in-one management platform. QR code ordering, menu management, and real-time order tracking.
          </p>
          <div className="flex justify-center gap-4 pt-4">
            <Link href="/manage">
              <Button size="lg" className="h-12 px-8">
                Start Managing <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </div>
        </section>

        {/* Features */}
        <section className="py-20 bg-muted/50">
          <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-3 gap-8">
            <div className="bg-background p-6 rounded-xl border shadow-sm space-y-4">
              <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/20 rounded-lg flex items-center justify-center text-orange-600 dark:text-orange-500">
                <QrCode className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold">QR Code Ordering</h3>
              <p className="text-muted-foreground">
                Generate unique QR codes for each table. Customers scan, order, and track status instantly without downloading an app.
              </p>
            </div>
            <div className="bg-background p-6 rounded-xl border shadow-sm space-y-4">
              <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-500">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold">Real-time Dashboard</h3>
              <p className="text-muted-foreground">
                Kitchen and staff get instant updates. Manage order status from &ldquo;Preparing&rdquo; to &ldquo;Served&rdquo; with a click.
              </p>
            </div>
            <div className="bg-background p-6 rounded-xl border shadow-sm space-y-4">
              <div className="w-12 h-12 bg-green-100 dark:bg-green-900/20 rounded-lg flex items-center justify-center text-green-600 dark:text-green-500">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold">Multi-Role Access</h3>
              <p className="text-muted-foreground">
                Dedicated views for Admins, Staff, and Kitchen. Secure role-based access control for every staff role.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-6 text-center text-sm text-muted-foreground border-t">
        © 2025 OrderGo. All rights reserved.
      </footer>
    </div>
  );
}
