import logoAsset from "@/assets/tayo-logo.png.asset.json";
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
      src={logoAsset.url}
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

export const logoUrl = logoAsset.url;
