"use client";

import { Bell, ShieldCheck, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export function NotificationsMenu({ isLoggedIn }: { isLoggedIn: boolean }) {
  const t = useTranslations("notifications");
  const tNav = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className={cn("icon-btn", open && "bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]")}
        aria-label={tNav("notifications")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={19} strokeWidth={2} aria-hidden="true" />
        <span
          aria-hidden="true"
          className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent ring-2 ring-[var(--surface)]"
        />
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={t("title")}
          className="menu-surface fade-in fixed inset-x-4 top-[calc(var(--header-h)+0.5rem)] z-50 rounded-3xl p-4 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.625rem)] sm:w-80 sm:max-w-[calc(100vw-2rem)]"
        >
          <p className="px-1 text-sm font-extrabold tracking-tight text-ink">{t("title")}</p>
          {isLoggedIn ? (
            <ul className="mt-3 space-y-2">
              <li className="card-soft flex gap-3 p-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-50 text-accent-ink">
                  <ShieldCheck size={16} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-meta font-bold text-ink">{t("item1Title")}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                    {t("item1Body")}
                  </span>
                </span>
              </li>
              <li className="card-soft flex gap-3 p-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sand-50 text-sand-ink">
                  <Sparkles size={16} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-meta font-bold text-ink">{t("item2Title")}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                    {t("item2Body")}
                  </span>
                </span>
              </li>
            </ul>
          ) : (
            <p className="mt-2 rounded-2xl bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] px-3 py-3 text-meta leading-relaxed text-muted">
              {t("loginHint")}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
