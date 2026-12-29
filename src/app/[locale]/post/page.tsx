import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LoginGate } from "@/components/login-gate";
import { PostListingForm } from "@/components/post-listing-form";
import { getViewer } from "@/server/viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "post" });
  return { title: t("title") };
}

export default async function PostPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [viewer, t] = await Promise.all([getViewer(), getTranslations("post")]);

  if (!viewer) {
    return (
      <LoginGate
        title={t("loginRequiredTitle")}
        desc={t("loginRequiredDesc")}
        cta={t("loginCta")}
        nextPath="/post"
      />
    );
  }

  return (
    <div className="hero-backdrop">
      <div className="wrap max-w-3xl py-8 md:py-12">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 className="display mt-3 text-3xl sm:text-4xl lg:text-display">{t("title")}</h1>
        <p className="mt-3 max-w-2xl text-body leading-relaxed text-muted">{t("subtitle")}</p>
        <div className="mt-7">
          <PostListingForm defaultRegion={viewer.region} />
        </div>
      </div>
    </div>
  );
}
