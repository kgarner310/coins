import { describe, expect, it } from "vitest";
import { buildQueries } from "@/pipeline/queries";
import type { Observations } from "@/pipeline/schema";

const base: Observations = {
  country: "United States",
  denomination: "1 cent",
  year: 1972,
  mint_mark: "D",
  obverse_subject: "Abraham Lincoln",
  reverse_subject: "Lincoln Memorial",
  obverse_text: ["IN GOD WE TRUST", "LIBERTY", "1972 D"],
  reverse_text: ["UNITED STATES OF AMERICA", "ONE CENT"],
  metal_appearance: "copper",
};

describe("buildQueries", () => {
  it("builds 3-5 deduplicated queries, most specific first", () => {
    const queries = buildQueries(base);
    expect(queries.length).toBeGreaterThanOrEqual(3);
    expect(queries.length).toBeLessThanOrEqual(5);
    expect(queries[0]).toBe("United States 1 cent 1972 D Abraham Lincoln");
    expect(new Set(queries).size).toBe(queries.length);
  });

  it("skips layout words in subjects", () => {
    const queries = buildQueries({
      ...base,
      year: 1955,
      mint_mark: null,
      reverse_subject: "Wheat ears flanking denomination",
    });
    expect(queries.join(" | ")).toContain("Wheat ears");
    expect(queries.join(" | ")).not.toContain("denomination");
  });

  it("still produces queries when most fields are null", () => {
    const queries = buildQueries({
      ...base,
      country: null,
      year: null,
      mint_mark: null,
      obverse_subject: null,
      reverse_subject: null,
    });
    expect(queries.length).toBeGreaterThan(0);
    expect(queries.every((q) => q.includes(" "))).toBe(true);
  });
});
