import { describe, expect, it } from "vitest";
import { evaluate, type RuleEvaluationInput } from "@/pipeline/rules";
import { US_RULES } from "@/rules/us-rules";

const input = (overrides: Partial<RuleEvaluationInput>): RuleEvaluationInput => ({
  country: "United States",
  denomination: "1 cent",
  year: null,
  mintMark: null,
  metalAppearance: null,
  anomalies: [],
  ...overrides,
});

const hitNames = (i: RuleEvaluationInput) => evaluate(i, US_RULES).map((h) => h.rule.ruleName);

describe("rules.evaluate — the coffee-can cases", () => {
  it("flags a copper-looking 1943 cent as the priority transitional, not the steel rule", () => {
    const hits = evaluate(input({ year: 1943, metalAppearance: "copper" }), US_RULES);
    const names = hits.map((h) => h.rule.ruleName);
    expect(names).toContain("1943 bronze cent");
    expect(names).not.toContain("1943 steel cent");
    expect(hits.find((h) => h.rule.ruleName === "1943 bronze cent")!.rule.severity).toBe(5);
  });

  it("treats a steel-looking 1943 cent as the common informational keeper", () => {
    const names = hitNames(input({ year: 1943, metalAppearance: "silver-gray steel" }));
    expect(names).toContain("1943 steel cent");
    expect(names).not.toContain("1943 bronze cent");
  });

  it("fires the 1909-S key date only when the S was actually read", () => {
    expect(hitNames(input({ year: 1909, mintMark: "S" }))).toContain("1909-S Lincoln cent");
    // Mint mark unread -> the generic 1909 alert still fires, the key claim doesn't.
    const unread = hitNames(input({ year: 1909 }));
    expect(unread).not.toContain("1909-S Lincoln cent");
    expect(unread).toContain("1909 first-year Lincoln cent");
  });

  it("does not fire Philadelphia-only rules for a Denver coin", () => {
    expect(hitNames(input({ year: 1972, mintMark: "D" }))).not.toContain(
      "1972 doubled die obverse",
    );
  });

  it("fires no-mark rules at reduced confidence when the mark was not read", () => {
    const certain = evaluate(input({ year: 1972, mintMark: "none" }), US_RULES);
    const uncertain = evaluate(input({ year: 1972 }), US_RULES);
    const ddoCertain = certain.find((h) => h.rule.ruleName === "1972 doubled die obverse")!;
    const ddoUncertain = uncertain.find((h) => h.rule.ruleName === "1972 doubled die obverse")!;
    expect(ddoCertain.confidence).toBeGreaterThan(ddoUncertain.confidence);
    expect(ddoUncertain.reason).toContain("verify none is present");
  });

  it("boosts confidence when an AI anomaly matches what the rule hunts", () => {
    const quiet = evaluate(input({ year: 1955, mintMark: "none" }), US_RULES);
    const flagged = evaluate(
      input({ year: 1955, mintMark: "none", anomalies: ["possible doubling on date"] }),
      US_RULES,
    );
    const name = "1955 doubled die obverse";
    expect(flagged.find((h) => h.rule.ruleName === name)!.confidence).toBeGreaterThan(
      quiet.find((h) => h.rule.ruleName === name)!.confidence,
    );
  });

  it("never claims a year-bounded rule when the date was unreadable", () => {
    expect(hitNames(input({ year: null, mintMark: "S" }))).toEqual([]);
  });

  it("knows silver from clad on quarters", () => {
    expect(hitNames(input({ denomination: "quarter dollar", year: 1964 }))).toContain(
      "Silver Washington quarter",
    );
    const y1965 = hitNames(input({ denomination: "quarter dollar", year: 1965 }));
    expect(y1965).not.toContain("Silver Washington quarter");
    expect(y1965).toContain("1965 silver transitional quarter");
  });

  it("catches silver war nickels and the 1950-D", () => {
    expect(hitNames(input({ denomination: "5 cents", year: 1944 }))).toContain(
      "Wartime silver nickel",
    );
    expect(hitNames(input({ denomination: "nickel", year: 1950, mintMark: "D" }))).toContain(
      "1950-D Jefferson nickel",
    );
  });

  it("flags escaped proofs by mint mark on modern coins", () => {
    expect(hitNames(input({ denomination: "dime", year: 1999, mintMark: "S" }))).toContain(
      "S-mint proof dime in circulation",
    );
    expect(hitNames(input({ denomination: "dime", year: 1999, mintMark: "D" }))).toEqual([]);
  });

  it("ignores non-US coins entirely (V1 scope)", () => {
    expect(hitNames(input({ country: "Canada", year: 1943, metalAppearance: "copper" }))).toEqual([]);
  });

  it("sorts hits by severity, highest first", () => {
    const hits = evaluate(input({ year: 1909, mintMark: "S" }), US_RULES);
    const severities = hits.map((h) => h.rule.severity);
    expect(severities).toEqual([...severities].sort((a, b) => b - a));
    expect(severities[0]).toBe(5);
  });
});

describe("rule set sanity", () => {
  it("has 50+ enabled US rules with unique names per denomination", () => {
    expect(US_RULES.length).toBeGreaterThanOrEqual(50);
    const keys = US_RULES.map((r) => `${r.country}|${r.denomination}|${r.ruleName}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps severities in range and instructions non-empty", () => {
    for (const rule of US_RULES) {
      expect(rule.severity).toBeGreaterThanOrEqual(1);
      expect(rule.severity).toBeLessThanOrEqual(5);
      expect(rule.instructions.length).toBeGreaterThan(20);
    }
  });
});
