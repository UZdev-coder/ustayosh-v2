import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["uz-Latn", "uz-Cyrl", "ru"],
  defaultLocale: "uz-Latn",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];
