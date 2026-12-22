import type { ReactNode } from "react";

type StatusMessageProps = {
  /** Small text above the title, such as an error code */
  label?: string;
  title: string;
  description: ReactNode;
  /** What the person can do next */
  children?: ReactNode;
};

/** Fills a page that has nothing else to show: what happened, and a way on. */
export function StatusMessage({
  label,
  title,
  description,
  children,
}: StatusMessageProps) {
  return (
    <main className="mx-auto flex min-h-[75svh] max-w-3xl flex-col items-center justify-center gap-6 p-page py-16 text-center">
      <div className="flex flex-col gap-3">
        {label && (
          <p className="font-display text-2xl font-bold text-highlight">
            {label}
          </p>
        )}
        <h1 className="font-display text-5xl font-bold text-balance text-navy-50 uppercase sm:text-7xl">
          {title}
        </h1>
      </div>
      <div className="max-w-lg text-lg text-pretty text-muted-foreground">
        {description}
      </div>
      {children && (
        <div className="flex flex-wrap justify-center gap-2">{children}</div>
      )}
    </main>
  );
}
