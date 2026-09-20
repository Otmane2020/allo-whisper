import { cn } from "@/lib/utils";

export function LogoMark({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 34 34" className={cn("h-9 w-9 shrink-0", className)} aria-hidden="true">
      <rect width="34" height="34" rx="10" fill={inverted ? "#D2FF3F" : "#14201B"} />
      <g fill={inverted ? "#14201B" : "#D2FF3F"}>
        <rect x="7" y="13" width="3" height="8" rx="1.5" />
        <rect x="12.5" y="9" width="3" height="16" rx="1.5" />
        <rect x="18" y="6" width="3" height="22" rx="1.5" />
        <rect x="23.5" y="11" width="3" height="12" rx="1.5" />
      </g>
    </svg>
  );
}
