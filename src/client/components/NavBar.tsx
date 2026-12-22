import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Gavel, LogOut, ShieldCheck, Users, Wallet } from "lucide-react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { Button } from "@/client/components/shadcn/ui/button";
import { SignInDialog } from "@/client/components/SignInDialog";
import { TeamLogo } from "@/client/components/TeamLogo";
import { useAuction } from "@/client/context/auction";
import { trpc } from "@/client/router/trpc";

const LINKS = [
  { to: "/", label: "Free agency", icon: Gavel },
  { to: "/players", label: "Players", icon: Users },
  { to: "/cap", label: "Cap tracker", icon: Wallet },
] as const;

export function NavBar() {
  const { isLive, isSignedIn, isCommissioner, myTeamId, getTeam } =
    useAuction();
  const signOut = useMutation(
    trpc.session.signOut.mutationOptions({
      onSuccess: () => window.location.reload(),
    }),
  );
  const links = isCommissioner
    ? [
        ...LINKS,
        {
          to: "/commissioner",
          label: "Commissioner",
          icon: ShieldCheck,
        } as const,
      ]
    : LINKS;

  return (
    <header className="sticky top-0 z-40 border-b bg-card">
      <div className="mx-auto flex h-14 max-w-400 items-center gap-2 px-page sm:gap-4">
        <nav className="flex h-full items-center gap-1" aria-label="Pages">
          {links.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              aria-label={label}
              className="flex h-full items-center gap-2 border-b-2 border-transparent px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:px-3"
              activeProps={{ className: "border-primary text-navy-50" }}
            >
              <Icon className="size-5 lg:size-4" />
              <span className="hidden lg:inline">{label}</span>
            </Link>
          ))}
        </nav>
        <span
          role="status"
          className={cn(
            "ms-auto flex items-center gap-2 text-xs font-medium text-highlight",
            { "text-success": isLive },
          )}
        >
          <span
            className={cn("size-2 rounded-full bg-highlight", {
              "animate-pulse bg-success": isLive,
            })}
          />
          <span className="hidden sm:inline">
            {isLive ? "Live" : "Reconnecting"}
          </span>
        </span>
        {isSignedIn ? (
          <div className="flex items-center gap-2">
            {myTeamId && <TeamLogo teamId={myTeamId} className="size-9" />}
            <span className="hidden font-medium sm:inline">
              {myTeamId ? getTeam(myTeamId)?.name : "Commissioner"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              onClick={() => signOut.mutate()}
            >
              <LogOut />
            </Button>
          </div>
        ) : (
          <SignInDialog />
        )}
      </div>
    </header>
  );
}
