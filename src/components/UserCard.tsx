"use client";

import { Id } from "@/../convex/_generated/dataModel";
import { authClient } from "@/lib/auth/auth-client";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Mail } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSidebar } from "@/components/ui/sidebar";
import { useShopRole } from "@/hooks/use-shop-role";
import { ROLE_LABELS, type AccessRole } from "@/../convex/lib/roles";

type UserCardProps = {
  restaurantId?: Id<"restaurants">;
  showSuperAdmin?: boolean;
  inSidebar?: boolean;
};

function roleLabel(role: AccessRole | null | undefined, showSuperAdmin?: boolean) {
  if (showSuperAdmin) return ROLE_LABELS.super_admin;
  return role ? ROLE_LABELS[role] : null;
}

const isLeadRole = (role: AccessRole | null | undefined, showSuperAdmin?: boolean) =>
  showSuperAdmin || role === "super_admin" || role === "owner" || role === "manager";

function useSession() {
  const [session, setSession] = useState<any>(null);
  useEffect(() => {
    authClient.getSession().then(({ data }) => setSession(data));
  }, []);
  return session;
}

const initialsOf = (name?: string) =>
  name?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

// Internal component that uses useSidebar (only for sidebar context)
function SidebarUserCard({ restaurantId, showSuperAdmin }: Omit<UserCardProps, "inSidebar">) {
  const session = useSession();
  const role = useShopRole(restaurantId);
  const { state } = useSidebar();

  if (!session?.user) return null;
  const label = roleLabel(role, showSuperAdmin);

  if (state === "collapsed") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex justify-center p-2">
            <Avatar className="h-8 w-8 border-muted-foreground/20">
              <AvatarImage src={session.user.image || ""} alt={session.user.name} />
              <AvatarFallback className="text-xs">{initialsOf(session.user.name)}</AvatarFallback>
            </Avatar>
          </div>
        </TooltipTrigger>
        <TooltipContent side="right" className="flex flex-col gap-1">
          <p className="font-semibold">{session.user.name}</p>
          <p className="text-xs text-muted-foreground">{session.user.email}</p>
          {label && (
            <Badge variant={isLeadRole(role, showSuperAdmin) ? "default" : "secondary"} className="w-fit mt-1">
              {label}
            </Badge>
          )}
        </TooltipContent>
      </Tooltip>
    );
  }

  return <UserCardContent session={session} role={role} showSuperAdmin={showSuperAdmin} />;
}

// Shared content component
function UserCardContent({ session, role, showSuperAdmin }: { session: any; role: AccessRole | null | undefined; showSuperAdmin?: boolean }) {
  const label = roleLabel(role, showSuperAdmin);

  return (
    <div className="flex items-center gap-3 w-full p-3 rounded-xl border bg-card text-card-foreground shadow-sm hover:bg-muted/50 transition-colors">
      <Avatar className="h-9 w-9 border-muted-foreground/20 shrink-0">
        <AvatarImage src={session.user.image || ""} alt={session.user.name} />
        <AvatarFallback>{initialsOf(session.user.name)}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0 text-left">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold truncate">{session.user.name}</p>
          {label && (
            <Badge variant={isLeadRole(role, showSuperAdmin) ? "default" : "secondary"} className="h-5 px-2 text-[10px] rounded-full shrink-0">
              {label}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-1 text-muted-foreground">
          <Mail className="h-3 w-3 opacity-70 shrink-0" />
          <p className="text-xs truncate opacity-80">{session.user.email}</p>
        </div>
      </div>
    </div>
  );
}

// Main export - routes to correct component based on context
export default function UserCard({ restaurantId, showSuperAdmin, inSidebar = false }: UserCardProps) {
  const session = useSession();
  const role = useShopRole(restaurantId);

  // For sidebar, use the sidebar-aware component
  if (inSidebar) {
    return <SidebarUserCard restaurantId={restaurantId} showSuperAdmin={showSuperAdmin} />;
  }

  // Regular card (outside sidebar)
  if (!session?.user) return null;
  return <UserCardContent session={session} role={role} showSuperAdmin={showSuperAdmin} />;
}
