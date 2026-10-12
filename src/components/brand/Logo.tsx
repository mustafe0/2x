// Official Tayto logo, served from /public so it loads on every host (Lovable, Vercel, etc.).
const LOGO_SRC = "/tayto-logo.webp";
import { cn } from "@/lib/utils";

const sizeMap = {
  sm: "h-8 w-8",
  md: "h-11 w-11",
  lg: "h-16 w-16",
  xl: "h-28 w-28",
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
      alt="Tayto"
      width={512}
      height={512}
      className={cn(sizeMap[size], "shrink-0 object-contain", className)}
    />
  );
}

export function LogoWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <Logo size="sm" />
      <span className="truncate text-lg font-black tracking-tight text-gradient-brand">
        Tayto
      </span>
    </span>
  );
}

export const logoUrl = LOGO_SRC;
