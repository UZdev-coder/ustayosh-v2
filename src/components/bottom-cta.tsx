import { ArrowRight, Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function BottomCta() {
  const t = await getTranslations("cta");
  const tTrust = await getTranslations("trust");

  const points = [tTrust("escrowTitle"), tTrust("portfolioTitle"), tTrust("commissionTitle")];

  return (
    <section className="wrap pt-4 pb-16 md:pt-6 md:pb-24">
      <div className="cta-panel px-6 py-9 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
        <div className="grid items-center gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12">
          <div>
            <p className="inline-flex items-center gap-2.5 text-caption font-bold tracking-[0.18em] text-white uppercase">
              <span aria-hidden="true" className="block h-[var(--panel-rule)] w-6 rounded bg-panel-accent" />
              {t("eyebrow")}
            </p>
            <h2 className="display mt-4 max-w-xl text-3xl text-white sm:text-4xl lg:text-display-lg">
              {t("title")}
            </h2>
            <p className="mt-4 max-w-xl text-body leading-relaxed text-panel-text">
              {t("subtitle")}
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-meta font-semibold text-white">
              {points.map((point) => (
                <li key={point} className="inline-flex items-center gap-1.5">
                  <Check size={15} strokeWidth={2.6} aria-hidden="true" className="text-panel-accent" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            <Link href="/post" className="btn btn-inverse btn-lg w-full sm:w-auto lg:w-full">
              {t("button")}
              <ArrowRight size={17} strokeWidth={2.3} aria-hidden="true" />
            </Link>
            <a
              href={"#feed" /* ds-allow-hardcode: anchor fragment, not a colour */}
              className="btn btn-lg w-full border border-white/40 bg-white/5 text-white hover:bg-white/10 sm:w-auto lg:w-full"
            >
              {t("secondary")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
