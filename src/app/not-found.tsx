import type { Metadata } from "next";
import Link from "next/link";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Sahifa topilmadi · UstaYosh",
};

/** Fallback for paths outside the locale segment. Renders its own html/body. */
export default function GlobalNotFound() {
  return (
    <html lang="uz-Latn">
      <body>
        <div className="wrap flex min-h-dvh flex-col items-center justify-center py-16 text-center">
          <p className="text-meta font-extrabold tracking-[0.22em] text-muted">404</p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">Sahifa topilmadi</h1>
          <p className="mt-3 max-w-md text-body leading-relaxed text-muted">
            Bu sahifa mavjud emas yoki boshqa manzilga ko&apos;chirilgan.
          </p>
          <Link href="/uz-Latn" className="btn btn-primary btn-lg mt-7">
            Bosh sahifaga qaytish
          </Link>
        </div>
      </body>
    </html>
  );
}
