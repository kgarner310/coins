import { describe, expect, it } from "vitest";
import {
  normalizeCountry,
  normalizeDenomination,
  normalizeMintMark,
} from "@/pipeline/normalize";

describe("normalizeCountry", () => {
  it("maps United States spellings to US", () => {
    expect(normalizeCountry("United States")).toBe("US");
    expect(normalizeCountry("United States of America")).toBe("US");
    expect(normalizeCountry("USA")).toBe("US");
    expect(normalizeCountry("U.S.A.")).toBe("US");
  });

  it("passes other countries through and handles null", () => {
    expect(normalizeCountry("Canada")).toBe("Canada");
    expect(normalizeCountry(null)).toBeNull();
  });
});

describe("normalizeDenomination", () => {
  it.each([
    ["1 cent", "cent"],
    ["one cent", "cent"],
    ["penny", "cent"],
    ["5 cents", "nickel"],
    ["nickel", "nickel"],
    ["10 cents", "dime"],
    ["1 Dime", "dime"],
    ["quarter dollar", "quarter"],
    ["25 cents", "quarter"],
    ["¼ Dollar", "quarter"],
    ["half dollar", "half_dollar"],
    ["50 cents", "half_dollar"],
    ["½ Dollar", "half_dollar"],
    ["1 dollar", "dollar"],
    ["half dime", "half_dime"],
  ] as const)("%s -> %s", (input, expected) => {
    expect(normalizeDenomination(input)).toBe(expected);
  });

  it("returns null for unknowns", () => {
    expect(normalizeDenomination("2 pesos")).toBeNull();
    expect(normalizeDenomination(null)).toBeNull();
  });
});

describe("normalizeMintMark", () => {
  it("keeps letters, canonicalizes case and periods", () => {
    expect(normalizeMintMark("d")).toBe("D");
    expect(normalizeMintMark("S.")).toBe("S");
    expect(normalizeMintMark("CC")).toBe("CC");
  });

  it("distinguishes 'observed none' from 'not observed'", () => {
    expect(normalizeMintMark("none")).toBe("");
    expect(normalizeMintMark("no mint mark")).toBe("");
    expect(normalizeMintMark("")).toBe("");
    expect(normalizeMintMark(null)).toBeNull();
    expect(normalizeMintMark("unknown")).toBeNull();
  });
});
