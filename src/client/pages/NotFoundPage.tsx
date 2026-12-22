import { Link, useLocation } from "@tanstack/react-router";
import { Gavel, Users, Wallet } from "lucide-react";

import { buttonVariants } from "@/client/components/shadcn/ui/button";
import { StatusMessage } from "@/client/components/StatusMessage";

/** For an address that has no page. */
export function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <StatusMessage
      label="404"
      title="Out of bounds"
      description={
        <p>
          There is no page at{" "}
          <span className="font-medium wrap-anywhere text-foreground">
            {pathname}
          </span>
          . Check the address, or pick up play from here.
        </p>
      }
    >
      <Link to="/" className={buttonVariants({ size: "lg" })}>
        <Gavel />
        Free agency
      </Link>
      <Link
        to="/players"
        className={buttonVariants({ size: "lg", variant: "secondary" })}
      >
        <Users />
        Players
      </Link>
      <Link
        to="/cap"
        className={buttonVariants({ size: "lg", variant: "secondary" })}
      >
        <Wallet />
        Cap tracker
      </Link>
    </StatusMessage>
  );
}
