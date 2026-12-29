import { getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/brand";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const tNav = await getTranslations("nav");

  return (
    <footer className="border-t border-line bg-paper-2">
      <div className="wrap grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1.1fr] md:py-14">
        <div className="max-w-xs">
          <BrandMark />
          <p className="mt-4 text-sm leading-relaxed text-muted">{t("tagline")}</p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-caption font-semibold text-ink-2">
            <span className="live-dot" aria-hidden="true" />
            {t("note")}
          </p>
        </div>

        <div>
          <p className="text-caption font-bold tracking-[0.16em] text-muted uppercase">
            {t("marketplace")}
          </p>
          <ul className="mt-4 space-y-2.5 text-sm font-medium text-ink-2">
            <li>
              <Link href="/" className="inline-flex min-h-6 items-center rounded transition-colors hover:text-accent-ink">
                {tNav("feed")}
              </Link>
            </li>
            <li>
              <Link href="/post" className="inline-flex min-h-6 items-center rounded transition-colors hover:text-accent-ink">
                {tNav("post")}
              </Link>
            </li>
            <li>
              <Link href="/tasks" className="inline-flex min-h-6 items-center rounded transition-colors hover:text-accent-ink">
                {tNav("tasks")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-caption font-bold tracking-[0.16em] text-muted uppercase">
            {t("community")}
          </p>
          <ul className="mt-4 space-y-2.5 text-sm font-medium text-ink-2">
            <li>
              <Link href="/profile" className="inline-flex min-h-6 items-center rounded transition-colors hover:text-accent-ink">
                {tNav("profile")}
              </Link>
            </li>
            <li>
              <Link href="/login" className="inline-flex min-h-6 items-center rounded transition-colors hover:text-accent-ink">
                {tNav("login")}
              </Link>
            </li>
            <li>
              <Link href={"/#feed" /* ds-allow-hardcode: anchor fragment, not a colour */} className="inline-flex min-h-6 items-center rounded transition-colors hover:text-accent-ink">
                {tNav("feed")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-caption font-bold tracking-[0.16em] text-muted uppercase">
            {t("trustTitle")}
          </p>
          <ul className="mt-4 space-y-2.5 text-sm font-medium text-ink-2">
            <li>{t("trustEscrow")}</li>
            <li>{t("trustRatings")}</li>
            <li>{t("trustPro")}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="wrap flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{t("rights")}</p>
          <p>{t("note")}</p>
        </div>
      </div>
    </footer>
  );
}
