import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { safeNextPath } from "@/lib/time";
import { getViewer } from "@/server/viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("loginTitle") };
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const search = await searchParams;
  const rawNext = typeof search.next === "string" ? search.next : undefined;
  const nextPath = safeNextPath(rawNext, "/tasks");

  const viewer = await getViewer();
  if (viewer) redirect(`/${locale}${nextPath}`);

  return (
    <div className="hero-backdrop">
      <div className="wrap py-10 md:py-16">
        <AuthForm nextPath={nextPath} />
      </div>
    </div>
  );
}
