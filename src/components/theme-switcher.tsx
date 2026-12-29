"use client";

import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  THEME_STORAGE_KEY,
  isThemePreference,
  resolveTheme,
  type ThemePreference,
} from "@/lib/theme";

type ThemeLabelKey = "themeSystem" | "themeWarm" | "themeDark";

interface ThemeOption {
  value: ThemePreference;
  labelKey: ThemeLabelKey;
  icon: LucideIcon;
  swatch: string;
}

const OPTION_META: Record<ThemePreference, Omit<ThemeOption, "value">> = {
  system: {
    labelKey: "themeSystem",
    icon: Monitor,
    swatch: "bg-gradient-to-br from-swatch-warm via-swatch-white to-swatch-dark",
  },
  warm: { labelKey: "themeWarm", icon: Sun, swatch: "bg-swatch-warm" },
  dark: { labelKey: "themeDark", icon: Moon, swatch: "bg-swatch-dark" },
};

const OPTIONS: ReadonlyArray<ThemeOption> = ["warm", "dark"].map((value) => ({
  value: value as ThemePreference,
  ...OPTION_META[value as ThemePreference],
}));

function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function applyTheme(preference: ThemePreference) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = resolveTheme(preference, prefersDark);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-theme-pref", preference);

  const paper = window.getComputedStyle(root).getPropertyValue("--paper").trim();
  if (paper) {
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute("content", paper));
  }
}

export function ThemeSwitcher({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const preferenceRef = useRef<ThemePreference>("system");

  useEffect(() => {
    const stored = readStoredPreference();
    preferenceRef.current = stored;
    setPreference(stored);
    applyTheme(stored);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function onMediaChange() {
      if (preferenceRef.current === "system") applyTheme("system");
    }
    function onStorage(event: StorageEvent) {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next = isThemePreference(event.newValue) ? event.newValue : "system";
      preferenceRef.current = next;
      setPreference(next);
      applyTheme(next);
    }

    media.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function selectTheme(next: ThemePreference) {
    preferenceRef.current = next;
    setPreference(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable in private or sandboxed contexts.
    }
    applyTheme(next);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(
      panelRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [],
    );
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex = 0;
    if (event.key === "End") nextIndex = items.length - 1;
    else if (event.key === "ArrowDown") nextIndex = current < 0 ? 0 : (current + 1) % items.length;
    else if (event.key === "ArrowUp")
      nextIndex = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
    items[nextIndex]?.focus();
  }

  const TriggerIcon = OPTION_META[preference].icon;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        className={cn("icon-btn", open && "bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]")}
        aria-label={t("themeLabel")}
        title={t("theme")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => {
              panelRef.current
                ?.querySelector<HTMLButtonElement>('[role="menuitemradio"][aria-checked="true"]')
                ?.focus();
            });
          }
        }}
      >
        <TriggerIcon size={19} strokeWidth={2} aria-hidden="true" />
      </button>

      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="menu"
          aria-label={t("themeLabel")}
          onKeyDown={handleMenuKeyDown}
          className="menu-surface fade-in fixed inset-x-4 top-[calc(var(--header-h)+0.5rem)] z-50 rounded-3xl p-1.5 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.625rem)] sm:w-52"
        >
          {OPTIONS.map((option) => {
            const active = preference === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => selectTheme(option.value)}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2.5 rounded-2xl px-3 text-left text-meta font-semibold transition-colors",
                  active
                    ? "bg-accent-50 text-accent-ink"
                    : "text-ink-2 hover:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] hover:text-ink",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-swatch shrink-0 rounded-full border border-ink-muted",
                    option.swatch,
                  )}
                />
                <span>{t(option.labelKey)}</span>
                {active ? (
                  <Check size={15} strokeWidth={2.6} aria-hidden="true" className="ml-auto" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
