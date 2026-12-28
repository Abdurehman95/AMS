import { cn } from "@/lib/utils";

interface AssetraLogoProps {
  className?: string;
  size?: number;
  alt?: string;
}

/**
 * Shared Assetra brand logo mark (transparent cropped PNG), used consistently
 * across the public landing pages, login screen, launcher, and all 7 dashboards.
 */
export function AssetraLogo({
  className,
  size = 36,
  alt = "Assetra logo",
}: AssetraLogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/assetra-logo.png"
      alt={alt}
      width={size}
      height={size}
      className={cn("shrink-0 object-contain select-none", className)}
      draggable={false}
    />
  );
}

