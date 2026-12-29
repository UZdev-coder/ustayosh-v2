import { Compass } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function LocaleNotFound() {
  const t = await getTranslations("notFound");

  return (
    <div className="wrap flex min-h-[58vh] flex-col items-center justify-center py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-accent-50 text-accent-ink">
        <Compass size={28} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <p className="mt-6 text-meta font-extrabold tracking-[0.22em] text-muted">404</p>
      <h1 className="display mt-2 text-4xl sm:text-5xl">{t("title")}</h1>
      <p className="mt-3 max-w-md text-body leading-relaxed text-muted">{t("desc")}</p>
      <Link href="/" className="btn btn-primary btn-lg mt-7">
        {t("cta")}
      </Link>
    </div>
  );
}
