"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogOut } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const initialsOf = (name?: string | null) =>
    name?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

// Avatar button that opens the signed-in person's profile and a sign-out
// option. Used in the header of the cafes list (/manage).
export function ProfileMenu({ roleLabel }: { roleLabel?: string | null }) {
    const router = useRouter();
    const { data: session } = authClient.useSession();
    const [signingOut, setSigningOut] = useState(false);
    const user = session?.user;
    if (!user) return null;

    const signOut = async () => {
        setSigningOut(true);
        try {
            await authClient.signOut();
            router.push("/login");
        } finally {
            setSigningOut(false);
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Profile and sign out"
                    className="rounded-full outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                    <Avatar className="h-9 w-9 border">
                        <AvatarImage src={user.image || ""} alt={user.name} />
                        <AvatarFallback className="text-xs font-semibold">{initialsOf(user.name)}</AvatarFallback>
                    </Avatar>
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="font-normal">
                    <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 border">
                            <AvatarImage src={user.image || ""} alt={user.name} />
                            <AvatarFallback className="text-sm font-semibold">{initialsOf(user.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                            {roleLabel && (
                                <Badge className="mt-1 h-5 rounded-full px-2 text-[10px]">{roleLabel}</Badge>
                            )}
                        </div>
                    </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={(e) => {
                        e.preventDefault();
                        void signOut();
                    }}
                    disabled={signingOut}
                    className="text-red-600 focus:bg-red-50 focus:text-red-600 dark:text-red-400 dark:focus:bg-red-500/10"
                >
                    {signingOut ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                    Sign out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
