import { describe, expect, it } from "vitest";
import { calculate } from "@/pipeline/triage";
import { CoinObservationSchema, type CoinObservation } from "@/pipeline/schema";
import type { RankedCandidate } from "@/pipeline/rank";
import type { RarityRule, RuleHit, Severity } from "@/pipeline/rules";
import fixture1972d from "@/fixtures/vision-1972d-cent.json";

const observation: CoinObservation = CoinObservationSchema.parse(fixture1972d);

const strongCandidate: RankedCandidate = {
  source: "numista",
  sourceId: "900001",
  name: '1 Cent "Lincoln Memorial Cent"',
  score: 100,
  band: "strong",
  breakdown: [],
};

const hit = (severity: Severity): RuleHit => ({
  rule: {
    country: "US",
    denomination: "cent",
    yearStart: null,
    yearEnd: null,
    mintMark: null,
    requiredMetalAppearance: null,
    ruleType: "key_date",
    ruleName: `severity-${severity} rule`,
    severity,
    instructions: "Do the thing. Then the other thing.",
  } satisfies RarityRule,
  confidence: 0.9,
  reason: "test",
});

const base = {
  observation,
  topCandidate: strongCandidate,
  band: "strong" as const,
  ruleHits: [] as RuleHit[],
  catalogAvailable: true,
};

describe("triage.calculate", () => {
  it("clears a strongly identified coin with no rule hits as COMMON", () => {
    const result = calculate(base);
    expect(result.level).toBe("COMMON");
    expect(result.score).toBe(100);
    expect(result.why.some((w) => w.label.includes("Grade not determined"))).toBe(true);
  });

  it("maps rule severities to levels: 2-3 HOLD, 4 INSPECT, 5 PRIORITY", () => {
    expect(calculate({ ...base, ruleHits: [hit(2)] }).level).toBe("HOLD");
    expect(calculate({ ...base, ruleHits: [hit(3)] }).level).toBe("HOLD");
    expect(calculate({ ...base, ruleHits: [hit(4)] }).level).toBe("INSPECT");
    expect(calculate({ ...base, ruleHits: [hit(5)] }).level).toBe("PRIORITY");
  });

  it("takes the worst severity when several rules fire", () => {
    const result = calculate({ ...base, ruleHits: [hit(2), hit(5), hit(3)] });
    expect(result.level).toBe("PRIORITY");
    expect(result.reasons[0]).toContain("severity 2"); // all reasons surface
    expect(result.reasons.some((r) => r.includes("severity 5"))).toBe(true);
  });

  it("refuses to call an unidentified coin COMMON", () => {
    const weak = calculate({ ...base, topCandidate: null, band: "no_match" });
    expect(weak.level).toBe("HOLD");
    const noCatalog = calculate({
      ...base,
      topCandidate: null,
      band: "observation_only",
      catalogAvailable: false,
    });
    expect(noCatalog.level).toBe("HOLD");
    expect(noCatalog.reasons.join(" ")).toContain("Numista not configured");
  });

  it("raises anomalies to at least HOLD, strong anomalies to INSPECT", () => {
    const mild = calculate({
      ...base,
      observation: { ...observation, possible_anomalies: ["small rim nick"] },
    });
    expect(mild.level).toBe("HOLD");

    const strong = calculate({
      ...base,
      observation: { ...observation, possible_anomalies: ["possible doubling on LIBERTY"] },
    });
    expect(strong.level).toBe("INSPECT");
  });

  it("never lets an anomaly lower a rules-driven PRIORITY", () => {
    const result = calculate({
      ...base,
      ruleHits: [hit(5)],
      observation: { ...observation, possible_anomalies: ["small rim nick"] },
    });
    expect(result.level).toBe("PRIORITY");
  });
});
