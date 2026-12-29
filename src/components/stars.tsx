import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

interface StarsProps {
  value: number;
  size?: number;
  className?: string;
}

/** Read-only star row (decorative; numeric rating is always shown as text nearby). */
export function Stars({ value, size = 14, className }: StarsProps) {
  const rounded = Math.round(value);
  return (
    <span
      className={cn("inline-flex items-center gap-0.5 text-[var(--star)]", className)}
      aria-hidden="true"
    >
      {[1, 2, 3, 4, 5].map((position) => (
        <Star
          key={position}
          size={size}
          strokeWidth={1.8}
          className={position <= rounded ? "fill-[var(--star)]" : "opacity-35"}
        />
      ))}
    </span>
  );
}
