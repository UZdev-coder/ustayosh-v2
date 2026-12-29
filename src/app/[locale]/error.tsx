"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errorPage");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="wrap flex min-h-[58vh] flex-col items-center justify-center py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-danger-bg text-danger">
        <AlertTriangle size={28} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h1 className="display mt-6 text-4xl sm:text-5xl">{t("title")}</h1>
      <p className="mt-3 max-w-md text-body leading-relaxed text-muted">{t("desc")}</p>
      <button type="button" onClick={reset} className="btn btn-primary btn-lg mt-7">
        <RotateCcw size={17} aria-hidden="true" />
        {t("cta")}
      </button>
    </div>
  );
}
