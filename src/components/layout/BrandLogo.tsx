import Link from "next/link";

export interface BrandLogoProps {
  href?: string;
  subtitle?: string;
  size?: "sm" | "md";
}

export function BrandLogo({
  href = "/",
  subtitle,
  size = "md",
}: BrandLogoProps) {
  const boxSize = size === "sm" ? "w-6 h-6 text-mono-sm" : "w-8 h-8 text-mono-md";
  const content = (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <span
        className={`${boxSize} rounded bg-primary text-on-primary flex items-center justify-center font-mono font-bold`}
        aria-hidden="true"
      >
        Q
      </span>
      <span className="flex flex-col">
        <span className="font-headline text-headline-sm text-on-surface leading-none tracking-tight">
          QFLOW
        </span>
        {subtitle ? (
          <span className="font-mono text-mono-sm text-on-surface-variant mt-0.5">
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {content}
    </Link>
  );
}
