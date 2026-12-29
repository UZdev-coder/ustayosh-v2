import { ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminPanel } from "@/components/admin-panel";
import { LoginGate } from "@/components/login-gate";
import { Link } from "@/i18n/navigation";
import { getAdminOverview } from "@/server/services/admin";
import { getViewer } from "@/server/viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin" });
  return { title: t("title") };
}

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");
  const viewer = await getViewer();

  if (!viewer) {
    return (
      <LoginGate
        title={t("loginRequiredTitle")}
        desc={t("loginRequiredDesc")}
        cta={t("loginCta")}
        nextPath="/admin"
      />
    );
  }

  if (viewer.role !== "ADMIN") {
    return (
      <div className="wrap flex items-center justify-center py-14 md:py-20">
        <div className="glass-surface w-full max-w-lg rounded-panel p-7 text-center sm:p-9">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger-bg text-danger">
            <ShieldAlert size={26} strokeWidth={2} aria-hidden="true" />
          </span>
          <h1 className="display mt-5 text-2xl sm:text-3xl">{t("forbiddenTitle")}</h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted sm:text-body">
            {t("forbiddenDesc")}
          </p>
          <Link href="/" className="btn btn-primary btn-lg mt-6">
            {t("forbiddenHome")}
          </Link>
        </div>
      </div>
    );
  }

  const overview = getAdminOverview(viewer.id);

  return (
    <div className="wrap py-8 md:py-12">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1 className="display mt-3 text-3xl sm:text-4xl lg:text-display">{t("title")}</h1>
      <p className="mt-3 max-w-2xl text-body leading-relaxed text-muted">{t("subtitle")}</p>
      <div className="mt-7">
        <AdminPanel initialOverview={overview} viewerId={viewer.id} />
      </div>
    </div>
  );
}
