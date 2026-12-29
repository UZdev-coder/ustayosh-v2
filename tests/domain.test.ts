import { describe, expect, it } from "vitest";
import { filterListings, normalizeSearchText } from "@/lib/filters";
import {
  calculateCommission,
  calculatePerformerPayout,
  formatRating,
  formatUzs,
  ratingAvgTenthsFromSum,
  somToTiyin,
  tiyinToSom,
} from "@/lib/money";
import type { Listing } from "@/lib/types";

function makeListing(overrides: Partial<Listing> & { id: string }): Listing {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    authorId: "user_x",
    type: "ISH_BOR",
    title: "Test listing",
    description: "Test description for filtering",
    category: "IT",
    region: "TASHKENT",
    status: "OPEN",
    priceTiyin: 5_000_000,
    skillOffered: null,
    skillWanted: null,
    mxikCode: "",
    vatRateBps: 0,
    avgRatingTenths: 0,
    reviewCount: 0,
    viewCount: 0,
    hiddenByAdmin: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("money helpers", () => {
  it("converts between so'm and tiyin without floats", () => {
    expect(somToTiyin(50_000)).toBe(5_000_000);
    expect(tiyinToSom(5_000_000)).toBe(50_000);
    expect(tiyinToSom(199)).toBe(1);
  });

  it("formats tiyin as so'm with non-breaking space grouping", () => {
    expect(formatUzs(5_000_000)).toBe("50\u00A0000 so'm");
    expect(formatUzs(0)).toBe("0 so'm");
    expect(formatUzs(-100)).toBe("0 so'm");
    expect(formatUzs(125_050)).toBe("1\u00A0250,5 so'm");
  });

  it("computes commission in integer tiyin within 5-10% bounds", () => {
    expect(calculateCommission(5_000_000, 500)).toBe(250_000);
    expect(calculateCommission(5_000_000, 1000)).toBe(500_000);
    expect(calculatePerformerPayout(5_000_000, 500)).toBe(4_750_000);
    expect(calculateCommission(5_000_000, 500) + calculatePerformerPayout(5_000_000, 500)).toBe(
      5_000_000,
    );
  });

  it("rejects out-of-range commission and invalid amounts", () => {
    expect(() => calculateCommission(1_000_000, 499)).toThrow();
    expect(() => calculateCommission(1_000_000, 1001)).toThrow();
    expect(() => calculateCommission(-1, 500)).toThrow();
    expect(() => calculateCommission(10.5, 500)).toThrow();
  });

  it("formats ratings stored in tenths", () => {
    expect(formatRating(48)).toBe("4,8");
    expect(formatRating(0)).toBe("-");
    expect(ratingAvgTenthsFromSum(24, 5)).toBe(48);
    expect(ratingAvgTenthsFromSum(0, 0)).toBe(0);
  });
});

describe("feed filtering", () => {
  const base = new Date("2026-01-01T00:00:00.000Z");
  const listings: Listing[] = [
    makeListing({
      id: "a",
      title: "Instagram post matni",
      region: "TASHKENT",
      category: "SMM",
      priceTiyin: 5_000_000,
      createdAt: new Date(base.getTime() + 3000),
    }),
    makeListing({
      id: "b",
      title: "English speaking ↔ Python",
      type: "ALMASHUV",
      region: "SAMARKAND",
      category: "IT",
      priceTiyin: null,
      skillOffered: ["Python"],
      skillWanted: ["English speaking"],
      createdAt: new Date(base.getTime() + 2000),
    }),
    makeListing({
      id: "c",
      title: "Next.js landing sahifa",
      region: "TASHKENT",
      category: "IT",
      priceTiyin: 30_000_000,
      avgRatingTenths: 49,
      createdAt: new Date(base.getTime() + 1000),
    }),
    makeListing({
      id: "closed",
      status: "ASSIGNED",
      title: "Yopilgan e'lon",
      region: "TASHKENT",
    }),
  ];

  it("normalizes apostrophes and whitespace", () => {
    expect(normalizeSearchText("  O‘zbek  tili  ")).toBe("o'zbek tili");
    expect(normalizeSearchText("Oʻzbek")).toBe("o'zbek");
  });

  it("filters by type, region, category and query tokens", () => {
    expect(filterListings(listings, { type: "ALMASHUV" }).map((l) => l.id)).toEqual(["b"]);
    expect(filterListings(listings, { region: "SAMARKAND" }).map((l) => l.id)).toEqual(["b"]);
    expect(filterListings(listings, { category: "IT" }).map((l) => l.id)).toEqual(["b", "c"]);
    expect(filterListings(listings, { q: "python" }).map((l) => l.id)).toEqual(["b"]);
    expect(filterListings(listings, { q: "nextjs" })).toHaveLength(0);
    expect(filterListings(listings, { q: "next.js sahifa" }).map((l) => l.id)).toEqual(["c"]);
  });

  it("never returns non-OPEN listings", () => {
    const ids = filterListings(listings, {}).map((l) => l.id);
    expect(ids).not.toContain("closed");
  });

  it("sorts by newest, price asc/desc and rating", () => {
    expect(filterListings(listings, { sort: "newest" }).map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(filterListings(listings, { sort: "price_asc" }).map((l) => l.id)).toEqual(["a", "c", "b"]);
    expect(filterListings(listings, { sort: "price_desc" }).map((l) => l.id)).toEqual(["c", "a", "b"]);
    expect(filterListings(listings, { sort: "rating" }).map((l) => l.id)[0]).toBe("c");
  });
});
