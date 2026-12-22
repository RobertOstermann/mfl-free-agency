import { cn } from "@/client/components/shadcn/lib/utils";

type SkeletonTextProps = {
  /** Text about as long as what is loading. It is never seen or read out */
  children: string;
  className?: string;
};

/** Stands in for text that is loading, at exactly the size of the text. */
export function SkeletonText({ children, className }: SkeletonTextProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "animate-pulse rounded-md bg-accent text-transparent select-none",
        className,
      )}
    >
      {children}
    </span>
  );
}
