import type { ErrorComponentProps } from "@tanstack/react-router";
import { House, RotateCcw } from "lucide-react";

import { Button, buttonVariants } from "@/client/components/shadcn/ui/button";
import { StatusMessage } from "@/client/components/StatusMessage";

/**
 * For a page that broke. It can stand in for the whole site, so it can't use
 * the auction, and both ways on load everything again.
 */
export function ErrorPage({ error }: ErrorComponentProps) {
  // Anything can be thrown, not only errors
  const details = error instanceof Error ? error.message : String(error);

  return (
    <StatusMessage
      title="Flag on the play"
      description={
        <div role="alert" className="flex flex-col gap-4">
          <p>
            Something went wrong on this page. Bids and picks that were already
            sent are safe. Loading it again usually fixes it.
          </p>
          {details && (
            <details className="text-sm">
              <summary className="cursor-pointer rounded-md outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                Details for the commissioner
              </summary>
              <p className="mt-2 rounded-lg border bg-card p-3 text-start break-words">
                {details}
              </p>
            </details>
          )}
        </div>
      }
    >
      <Button size="lg" onClick={() => window.location.reload()}>
        <RotateCcw />
        Try again
      </Button>
      <a
        href="/"
        className={buttonVariants({ size: "lg", variant: "secondary" })}
      >
        <House />
        Go to free agency
      </a>
    </StatusMessage>
  );
}
