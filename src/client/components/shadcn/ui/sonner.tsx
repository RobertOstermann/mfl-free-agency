import type { ToasterProps } from "sonner";
import { Toaster as Sonner } from "sonner";

import { cn } from "@/client/components/shadcn/lib/utils";

/**
 * Site palette colors for each toast type: a `-950` background, `-800` border,
 * light text, and a `-400` icon. The app is dark only.
 *
 * Sonner styles each type through `--{type}-bg`, `--{type}-border`, and
 * `--{type}-text`, so setting them on the toast restyles both the toast and its
 * close button.
 */
const typeClassNames = {
  info: cn(
    "[--info-bg:var(--color-navy-900)] [--info-border:var(--color-navy-700)] [--info-text:var(--color-navy-100)] **:data-icon:text-navy-400",
  ),
  success: cn(
    "[--success-bg:var(--color-success-950)] [--success-border:var(--color-success-800)] [--success-text:var(--color-neutral-50)] **:data-icon:text-success-400",
  ),
  warning: cn(
    "[--warning-bg:var(--color-warning-950)] [--warning-border:var(--color-warning-800)] [--warning-text:var(--color-neutral-50)] **:data-icon:text-warning-400",
  ),
  error: cn(
    "[--error-bg:var(--color-error-950)] [--error-border:var(--color-error-800)] [--error-text:var(--color-neutral-50)] **:data-icon:text-error-400",
  ),
} satisfies NonNullable<
  NonNullable<ToasterProps["toastOptions"]>["classNames"]
>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"

      className="toaster group"
      richColors
      closeButton
      position="top-center"
      style={
        {
          // Plain and loading toasts use the popover colors.
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
      toastOptions={{
        ...props.toastOptions,
        classNames: {
          // Sonner's default is 13px; `!` beats its attribute selectors.
          toast: cn("text-sm!"),
          title: cn("text-base"),
          ...typeClassNames,
          ...props.toastOptions?.classNames,
        },
      }}
    />
  );
};

export { Toaster };
