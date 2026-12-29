"use client";

import {
  CirclePlus,
  LayoutGrid,
  ListChecks,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

interface MobileNavItem {
  key: "feed" | "post" | "tasks" | "profile";
  href: string;
  icon: LucideIcon;
}

const ITEMS: ReadonlyArray<MobileNavItem> = [
  { key: "feed", href: "/", icon: LayoutGrid },
  { key: "post", href: "/post", icon: CirclePlus },
  { key: "tasks", href: "/tasks", icon: ListChecks },
  { key: "profile", href: "/profile", icon: UserRound },
];

/** Mobile-only fixed bottom glass navigation (strictly md:hidden). */
export function MobileNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  function isActive(href: string): boolean {
    if (href === "/") return pathname === "/" || pathname.startsWith("/listing");
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <nav
      aria-label={t("homeLabel")}
      className="mobile-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--glass-strong)] backdrop-blur-xl md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4 px-2">
        {ITEMS.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <li key={item.key} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-touch flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-caption font-semibold transition-colors",
                  active ? "text-accent-ink" : "text-muted hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full transition-colors",
                    active
                      ? "bg-accent-700 text-white shadow-[0_8px_16px_-8px_rgba(4,120,87,0.9)]"
                      : "",
                  )}
                >
                  <Icon size={19} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="leading-none">{t(item.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
