import { BadgeCheck, Percent, ShieldCheck, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { TrustStatsDTO } from "@/lib/dto";

function formatCount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
}

export async function TrustStrip({ stats }: { stats: TrustStatsDTO }) {
  const t = await getTranslations("trust");

  const features = [
    { icon: ShieldCheck, title: t("escrowTitle"), desc: t("escrowDesc") },
    { icon: BadgeCheck, title: t("portfolioTitle"), desc: t("portfolioDesc") },
    { icon: Percent, title: t("commissionTitle"), desc: t("commissionDesc") },
  ];

  return (
    <section className="wrap py-4 md:py-6" aria-label={t("eyebrow")}>
      <div className="glass-surface rounded-panel p-3 sm:p-4 md:p-5">
        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-4 lg:gap-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.title} className="flex items-start gap-3.5 rounded-2xl px-2.5 py-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-50 text-accent-ink">
                  <Icon size={20} strokeWidth={2} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-body font-extrabold tracking-[-0.01em] text-ink">
                    {feature.title}
                  </h2>
                  <p className="mt-1 text-meta leading-relaxed text-muted">{feature.desc}</p>
                </div>
              </div>
            );
          })}

          <div className="relative overflow-hidden rounded-2xl bg-accent-700 px-4 py-4 text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-white/10"
            />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-caption font-bold tracking-[0.14em] text-white uppercase">
                <span className="live-dot" aria-hidden="true" />
                {t("live")}
              </span>
              <Users size={18} strokeWidth={2} aria-hidden="true" className="text-white" />
            </div>
            <p className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl leading-none font-extrabold tracking-[-0.03em] tabular-nums">
                {formatCount(stats.activeToday)}
              </span>
              <span className="text-xs font-bold text-white">{t("counterSuffix")}</span>
            </p>
            <p className="mt-1.5 text-meta font-medium text-white">{t("counterLabel")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
