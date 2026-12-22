import type * as React from "react";

import { cn } from "@/client/components/shadcn/lib/utils";

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 ps-2 pb-1 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-60 peer-disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
