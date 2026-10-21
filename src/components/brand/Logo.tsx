// Official supplied Navos logo, served locally on every hosting target.
const LOGO_SRC = "/navos-logo.webp";
import { cn } from "@/lib/utils";

const sizeMap = {
  sm: "h-9 w-14",
  md: "h-12 w-16",
  lg: "h-20 w-28",
  xl: "h-28 w-40",
} as const;

export function Logo({
  size = "md",
  className,
}: {
  size?: keyof typeof sizeMap;
  className?: string;
}) {
  return (
    <img
      src={LOGO_SRC}
      alt="Navos"
      width={1692}
      height={1123}
      className={cn(sizeMap[size], "shrink-0 object-contain", className)}
    />
  );
}

export function LogoWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <Logo size="sm" className="h-10 w-20" />
    </span>
  );
}

export const logoUrl = LOGO_SRC;
