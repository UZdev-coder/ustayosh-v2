import { REGIONS, type Region } from "./types";

export const REGION_CODES: readonly Region[] = [
  REGIONS.TASHKENT,
  REGIONS.SAMARKAND,
  REGIONS.BUKHARA,
  REGIONS.ANDIJAN,
  REGIONS.FERGANA,
  REGIONS.NAMANGAN,
  REGIONS.KHOREZM,
  REGIONS.NAVOIY,
  REGIONS.KASHKADARYA,
  REGIONS.SURKHANDARYA,
  REGIONS.JIZZAKH,
  REGIONS.SYRDARYA,
  REGIONS.KARAKALPAKSTAN,
];

export interface RegionNames {
  uzLatn: string;
  uzCyrl: string;
  ru: string;
}

export const REGION_NAMES: Record<Region, RegionNames> = {
  TASHKENT: { uzLatn: "Toshkent", uzCyrl: "Тошкент", ru: "Ташкент" },
  SAMARKAND: { uzLatn: "Samarqand", uzCyrl: "Самарқанд", ru: "Самарканд" },
  BUKHARA: { uzLatn: "Buxoro", uzCyrl: "Бухоро", ru: "Бухара" },
  ANDIJAN: { uzLatn: "Andijon", uzCyrl: "Андижон", ru: "Андижан" },
  FERGANA: { uzLatn: "Farg'ona", uzCyrl: "Фарғона", ru: "Фергана" },
  NAMANGAN: { uzLatn: "Namangan", uzCyrl: "Наманган", ru: "Наманган" },
  KHOREZM: { uzLatn: "Xorazm", uzCyrl: "Хоразм", ru: "Хорезм" },
  NAVOIY: { uzLatn: "Navoiy", uzCyrl: "Навоий", ru: "Навои" },
  KASHKADARYA: { uzLatn: "Qashqadaryo", uzCyrl: "Қашқадарё", ru: "Кашкадарья" },
  SURKHANDARYA: { uzLatn: "Surxondaryo", uzCyrl: "Сурхондарё", ru: "Сурхандарья" },
  JIZZAKH: { uzLatn: "Jizzax", uzCyrl: "Жиззах", ru: "Джизак" },
  SYRDARYA: { uzLatn: "Sirdaryo", uzCyrl: "Сирдарё", ru: "Сырдарья" },
  KARAKALPAKSTAN: { uzLatn: "Qoraqalpog'iston", uzCyrl: "Қорақалпоғистон", ru: "Каракалпакстан" },
};

export function getRegionDisplayName(region: Region): string {
  return REGION_NAMES[region].uzLatn;
}

export function getRegionName(region: Region, locale: string): string {
  if (locale === "ru") return REGION_NAMES[region].ru;
  if (locale === "uz-Cyrl") return REGION_NAMES[region].uzCyrl;
  return REGION_NAMES[region].uzLatn;
}
