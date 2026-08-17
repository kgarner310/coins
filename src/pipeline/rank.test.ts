import { describe, expect, it } from "vitest";
import { bandForScore, rank } from "@/pipeline/rank";
import type { NumistaSearchType, NumistaTypeDetail } from "@/pipeline/numista";
import type { Observations } from "@/pipeline/schema";
import fixture from "@/fixtures/numista-us-cents.json";

const results = fixture.types as NumistaSearchType[];
const details = fixture.details as unknown as Record<string, NumistaTypeDetail>;
const fetchDetail = async (id: number) => details[String(id)] ?? null;

const obs1972d: Observations = {
  country: "United States",
  denomination: "1 cent",
  year: 1972,
  mint_mark: "D",
  obverse_subject: "Abraham Lincoln",
  reverse_subject: "Lincoln Memorial",
  obverse_text: ["IN GOD WE TRUST", "LIBERTY", "1972 D"],
  reverse_text: ["UNITED STATES OF AMERICA", "E PLURIBUS UNUM", "ONE CENT"],
  metal_appearance: "copper",
};

describe("bandForScore", () => {
  it("maps scores to the documented bands", () => {
    expect(bandForScore(100)).toBe("strong");
    expect(bandForScore(90)).toBe("strong");
    expect(bandForScore(89)).toBe("likely");
    expect(bandForScore(75)).toBe("likely");
    expect(bandForScore(74)).toBe("needs_confirmation");
    expect(bandForScore(50)).toBe("needs_confirmation");
    expect(bandForScore(49)).toBe("weak");
  });
});

describe("rank", () => {
  it("scores a clean 1972-D cent 100/100 against the Memorial type", async () => {
    const ranked = await rank(obs1972d, results, fetchDetail);
    expect(ranked[0].name).toContain("Lincoln Memorial");
    expect(ranked[0].score).toBe(100);
    expect(ranked[0].band).toBe("strong");
    // Full breakdown adds to the documented maximum.
    const total = ranked[0].breakdown.reduce((sum, c) => sum + c.max, 0);
    expect(total).toBe(100);
  });

  it("gives no year points when the year is outside the type's range", async () => {
    const ranked = await rank({ ...obs1972d, year: 1990 }, results, fetchDetail);
    const memorial = ranked.find((c) => c.name.includes("Memorial"))!;
    const year = memorial.breakdown.find((c) => c.criterion === "year")!;
    expect(year.points).toBe(0);
  });

  it("never lets a wrong-denomination type outrank the right one", async () => {
    const ranked = await rank(obs1972d, results, fetchDetail);
    const dimeIndex = ranked.findIndex((c) => c.name.includes("Dime"));
    expect(dimeIndex).toBeGreaterThan(0);
  });

  it("scores mint mark 0 with a note when the mark was not read", async () => {
    const ranked = await rank({ ...obs1972d, mint_mark: null }, results, fetchDetail);
    const mint = ranked[0].breakdown.find((c) => c.criterion === "mint_mark")!;
    expect(mint.points).toBe(0);
    expect(mint.note).toContain("not read");
  });

  it("survives detail fetch failures by scoring on search fields only", async () => {
    const ranked = await rank(obs1972d, results, async () => null);
    expect(ranked[0].score).toBe(65); // country + denomination + year only
    expect(ranked[0].band).toBe("needs_confirmation");
  });
});
