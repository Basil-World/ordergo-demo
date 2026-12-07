"use client";

// Super admin: cafes that asked to join from /get-started. Approve to create
// the cafe and let the owner sign up; reject to tell them no.
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "convex/react";
import { ArrowLeft, LoaderCircle, ShieldX } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CafeRequestList, type RequestStatus } from "@/components/admin/cafe-requests";
import { ModeToggle } from "@/components/mode-toggle";
import { isSuperAdminEmail } from "../../../../super-admin";

export default function OnboardingsPage() {
    const currentUser = useCurrentUser();
    const isAdmin = isSuperAdminEmail(currentUser?.email);
    const pending = useQuery(api.functions.applications.pendingCount, isAdmin ? {} : "skip");
    const [status, setStatus] = useState<RequestStatus>("pending");

    if (currentUser === undefined) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }
    if (!isAdmin) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
                <ShieldX className="h-10 w-10 text-muted-foreground" />
                <p className="font-semibold">Only super admins can see new onboardings</p>
                <Button asChild variant="outline">
                    <Link href="/manage">Back to cafes</Link>
                </Button>
            </div>
        );
    }

    return (
        <div className="container mx-auto px-4 py-10 sm:px-6">
            <div className="flex items-center justify-between gap-3">
                <Link href="/manage" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" /> All cafes
                </Link>
                <ModeToggle />
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">New onboardings</h1>
            <p className="text-muted-foreground">
                Cafes that applied from the Get started page. Approve to create the cafe; the owner then signs up with
                their email.
            </p>

            <Tabs value={status} onValueChange={(v) => setStatus(v as RequestStatus)} className="mt-6">
                <TabsList>
                    <TabsTrigger value="pending">
                        Waiting
                        {!!pending && (
                            <span className="ml-1.5 rounded-full bg-orange-500 px-1.5 text-[11px] font-bold leading-5 text-white">
                                {pending}
                            </span>
                        )}
                    </TabsTrigger>
                    <TabsTrigger value="approved">Approved</TabsTrigger>
                    <TabsTrigger value="rejected">Rejected</TabsTrigger>
                </TabsList>
            </Tabs>

            <div className="mt-6">
                <CafeRequestList status={status} />
            </div>
        </div>
    );
}
