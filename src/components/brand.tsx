import { TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";

export function BrandMark({
  className,
  compactWordmark = false,
}: {
  className?: string;
  compactWordmark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-700 text-white shadow-[0_8px_18px_-10px_rgba(4,120,87,0.9)]">
        <TrendingUp size={18} strokeWidth={2.6} aria-hidden="true" />
      </span>
      <span
        className={cn(
          "text-title font-extrabold tracking-[-0.03em] text-ink",
          compactWordmark && "brand-word",
        )}
      >
        Usta<span className="text-accent-ink">Yosh</span>
      </span>
    </span>
  );
}
