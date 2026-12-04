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
  const heightClass = subtitle
    ? "h-6 w-auto"
    : size === "sm"
      ? "h-7 w-auto"
      : "h-8 w-auto";

  const content = (
    <span className="inline-flex flex-col items-start shrink-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 264 64"
        width="264"
        height="64"
        role="img"
        aria-label="QFLOW"
        className={heightClass}
      >
        <title>QFLOW</title>
        <path
          fill="#183B2B"
          d="M32 5A27 27 0 1 1 8.62 45.5A5 5 0 0 1 17.28 40.5A17 17 0 1 0 32 15A5 5 0 0 1 32 5Z"
        />
        <circle fill="#6A8D73" cx="10.34" cy="28.14" r="3.5" />
        <circle fill="#6A8D73" cx="17.36" cy="15.57" r="4.25" />
        <path
          fill="#183B2B"
          d="M43.54 36.46L57.54 50.46A5 5 0 0 1 50.46 57.54L36.46 43.54A5 5 0 0 1 43.54 36.46Z"
        />
        <g transform="translate(76 14) scale(.9)">
          <path
            fill="#183B2B"
            d="M20 0A20 20 0 1 1 20 40A20 20 0 1 1 20 0ZM20 7A13 13 0 1 0 20 33A13 13 0 1 0 20 7Z"
          />
          <path
            fill="#183B2B"
            d="M28.47 23.53L39.47 34.53A3.5 3.5 0 0 1 34.53 39.47L23.53 28.47A3.5 3.5 0 0 1 28.47 23.53Z"
          />
          <path
            fill="#183B2B"
            transform="translate(47)"
            d="M0 0H25V7H7V17H22V24H7V40H0Z"
          />
          <path
            fill="#183B2B"
            transform="translate(78)"
            d="M0 0H7V33H23V40H0Z"
          />
          <path
            fill="#183B2B"
            transform="translate(104)"
            d="M20.5 -.5A20.5 20.5 0 1 1 20.5 40.5A20.5 20.5 0 1 1 20.5 -.5ZM20.5 6.5A13.5 13.5 0 1 0 20.5 33.5A13.5 13.5 0 1 0 20.5 6.5Z"
          />
          <path
            fill="#183B2B"
            transform="translate(148)"
            d="M0 0H7.5L15 28L24 0H32L41 28L48.5 0H56L45 40H37.5L28 11L18.5 40H11Z"
          />
        </g>
      </svg>
      {subtitle ? (
        <span className="font-mono text-mono-sm text-on-surface-variant mt-1 leading-none">
          {subtitle}
        </span>
      ) : null}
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
