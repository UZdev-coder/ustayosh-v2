import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LoginGate } from "@/components/login-gate";
import { TasksView } from "@/components/tasks-view";
import { getViewer } from "@/server/viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tasks" });
  return { title: t("title") };
}

export default async function TasksPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [viewer, t] = await Promise.all([getViewer(), getTranslations("tasks")]);

  if (!viewer) {
    return (
      <LoginGate
        title={t("loginRequiredTitle")}
        desc={t("loginRequiredDesc")}
        cta={t("loginCta")}
        nextPath="/tasks"
      />
    );
  }

  return (
    <div className="wrap py-8 md:py-12">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1 className="display mt-3 text-3xl sm:text-4xl lg:text-display">{t("title")}</h1>
      <p className="mt-3 max-w-2xl text-body leading-relaxed text-muted">{t("subtitle")}</p>
      <div className="mt-7">
        <TasksView />
      </div>
    </div>
  );
}
