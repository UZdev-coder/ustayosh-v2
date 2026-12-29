import { setRequestLocale } from "next-intl/server";
import { BottomCta } from "@/components/bottom-cta";
import { Feed } from "@/components/feed";
import { FeedFilterProvider } from "@/components/feed-filters";
import { Hero } from "@/components/hero";
import { TrustStrip } from "@/components/trust-strip";
import { getTrustStats, listFeed } from "@/server/services/listings";

export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const initialFeed = listFeed({}, null);
  const stats = getTrustStats();

  return (
    <FeedFilterProvider>
      <Hero />
      <TrustStrip stats={stats} />
      <Feed initialFeed={initialFeed} />
      <BottomCta />
    </FeedFilterProvider>
  );
}
