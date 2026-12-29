"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Avatar, avatarInitials } from "@/components/avatar";
import { BrandMark } from "@/components/brand";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { NotificationsMenu } from "@/components/notifications-menu";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { MeDTO } from "@/lib/dto";
import { trpc } from "@/lib/trpc";

const NAV_ITEMS = [
  { key: "feed", href: "/" },
  { key: "post", href: "/post" },
  { key: "tasks", href: "/tasks" },
  { key: "profile", href: "/profile" },
] as const;

export function SiteHeader({ viewer }: { viewer: MeDTO | null }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const logout = trpc.auth.logout.useMutation();

  function isActive(href: string): boolean {
    if (href === "/") return pathname === "/" || pathname.startsWith("/listing");
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout.mutateAsync();
      router.push("/");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }

  return (
    <header className="glass-header">
      <div className="wrap flex h-16 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 lg:gap-6">
          <Link href="/" aria-label={t("homeLabel")} className="shrink-0 rounded-xl">
            <BrandMark compactWordmark />
          </Link>
          <nav aria-label={t("account")} className="hidden items-center gap-0.5 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative rounded-full px-2.5 py-2 text-meta font-semibold whitespace-nowrap transition-colors lg:px-3.5 lg:text-sm",
                    active
                      ? "bg-accent-50 text-accent-ink"
                      : "text-ink-2 hover:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] hover:text-ink",
                  )}
                >
                  {t(item.key)}
                </Link>
              );
            })}
            {viewer?.role === "ADMIN" ? (
              <Link
                href="/admin"
                aria-current={pathname === "/admin" || pathname.startsWith("/admin/") ? "page" : undefined}
                className={cn(
                  "relative hidden rounded-full px-2.5 py-2 text-meta font-semibold whitespace-nowrap transition-colors lg:inline-flex lg:px-3.5 lg:text-sm",
                  pathname === "/admin" || pathname.startsWith("/admin/")
                    ? "bg-accent-50 text-accent-ink"
                    : "text-ink-2 hover:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] hover:text-ink",
                )}
              >
                {t("admin")}
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          <ThemeSwitcher />
          <LocaleSwitcher />
          <NotificationsMenu isLoggedIn={Boolean(viewer)} />
          {viewer ? (
            <>
              <Link
                href="/profile"
                aria-label={`${t("profile")} ${viewer.name} ${avatarInitials(viewer.name)}`}
                className="ml-0.5 inline-flex items-center gap-2 rounded-full transition-transform hover:scale-[1.03] active:scale-95"
              >
                <Avatar name={viewer.name} image={viewer.image} size={36} className="ring-2 ring-[var(--line-strong)]" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="icon-btn"
                aria-label={t("logout")}
                title={t("logout")}
              >
                <LogOut size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </>
          ) : (
            <Link href="/login" className="btn btn-primary btn-sm ml-1">
              {t("login")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
