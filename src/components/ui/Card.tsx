import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "lowest" | "low";
  padding?: "none" | "sm" | "md" | "lg";
  children: ReactNode;
}

const paddingClasses = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6 sm:p-8",
};

export function Card({
  tone = "lowest",
  padding = "md",
  className = "",
  children,
  ...props
}: CardProps) {
  const bg =
    tone === "low" ? "bg-surface-container-low" : "bg-surface-container-lowest";

  return (
    <div
      className={`${bg} border border-outline-variant rounded-lg ${paddingClasses[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
