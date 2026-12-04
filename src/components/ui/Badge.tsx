import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "error"
  | "info";

const variantClasses: Record<BadgeVariant, string> = {
  neutral:
    "bg-surface-container-low text-on-surface border border-outline-variant",
  primary: "bg-primary-container text-on-primary-container",
  secondary: "bg-secondary-container text-on-secondary-container",
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
  error: "bg-error-container text-on-error-container",
  info: "bg-info-container text-on-info-container",
};

export interface BadgeProps {
  variant?: BadgeVariant;
  mono?: boolean;
  dotColor?: "success" | "warning" | "error" | "primary";
  children: ReactNode;
  className?: string;
}

const dotClasses = {
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
  primary: "bg-primary",
};

export function Badge({
  variant = "neutral",
  mono = false,
  dotColor,
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full whitespace-nowrap ${mono ? "font-mono text-mono-sm" : "font-label text-label-md"} ${variantClasses[variant]} ${className}`}
    >
      {dotColor ? (
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${dotClasses[dotColor]}`}
          aria-hidden="true"
        />
      ) : null}
      {children}
    </span>
  );
}
