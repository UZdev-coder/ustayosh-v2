"use client";

import { Globe } from "lucide-react";
import { hasLocale, useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { SelectMenu } from "@/components/select-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

const LOCALE_LABELS: Record<AppLocale, string> = {
  "uz-Latn": "O'z",
  "uz-Cyrl": "Ўз",
  ru: "Ру",
};

export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleChange(value: string) {
    if (!hasLocale(routing.locales, value) || value === locale) return;
    const search = typeof window !== "undefined" ? window.location.search : "";
    startTransition(() => {
      router.replace(`${pathname}${search}`, { locale: value });
    });
  }

  return (
    <div
      className={cn(
        "relative inline-flex items-center rounded-full border border-line-strong bg-surface text-ink-2 transition-opacity",
        pending && "opacity-60",
        className,
      )}
    >
      <Globe
        size={14}
        strokeWidth={2.2}
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 hidden text-ink-muted sm:block"
      />
      <SelectMenu
        ariaLabel={t("languageLabel")}
        value={locale}
        onChange={handleChange}
        options={routing.locales.map((code) => ({ value: code, label: LOCALE_LABELS[code] }))}
        variant="compact"
        hideChevron
      />
    </div>
  );
}
