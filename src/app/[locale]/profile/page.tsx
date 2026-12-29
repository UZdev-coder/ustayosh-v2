import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { LoginGate } from "@/components/login-gate";
import { ProfileView } from "@/components/profile-view";
import type { ProfileDTO } from "@/lib/dto";
import { isAppError } from "@/server/errors";
import { getProfile } from "@/server/services/profile";
import { getViewer } from "@/server/viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "profile" });
  return { title: t("title") };
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const search = await searchParams;
  const viewer = await getViewer();
  const t = await getTranslations("profile");

  const requestedId = typeof search.id === "string" && search.id.length > 0 ? search.id : null;
  const targetId = requestedId ?? viewer?.id ?? null;

  if (!targetId) {
    return (
      <LoginGate
        title={t("loginRequiredTitle")}
        desc={t("loginRequiredDesc")}
        cta={t("loginCta")}
        nextPath="/profile"
      />
    );
  }

  let profile: ProfileDTO;
  try {
    profile = getProfile(targetId, viewer?.id ?? null);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  return (
    <div className="wrap py-8 md:py-12">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1 className="display mt-3 text-3xl sm:text-4xl lg:text-display">
        {profile.isSelf ? t("title") : profile.user.name}
      </h1>
      <div className="mt-7">
        <ProfileView profile={profile} />
      </div>
    </div>
  );
}
