import { Client } from "pg";
import { US_RULES } from "../src/rules/us-rules";

/**
 * Seed (upsert) the rarity rules. Safe to re-run: rules are keyed by
 * (country, denomination, rule_name), and edits to instructions/severity in
 * src/rules/us-rules.ts flow into the database on the next seed.
 */

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    let inserted = 0;
    let updated = 0;
    for (const rule of US_RULES) {
      const result = await client.query<{ inserted: boolean }>(
        `INSERT INTO rarity_rules
           (country, denomination, year_start, year_end, mint_mark,
            required_metal_appearance, rule_type, rule_name, severity,
            instructions, reference_source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (country, denomination, rule_name) DO UPDATE SET
           year_start = EXCLUDED.year_start,
           year_end = EXCLUDED.year_end,
           mint_mark = EXCLUDED.mint_mark,
           required_metal_appearance = EXCLUDED.required_metal_appearance,
           rule_type = EXCLUDED.rule_type,
           severity = EXCLUDED.severity,
           instructions = EXCLUDED.instructions,
           reference_source = EXCLUDED.reference_source,
           updated_at = now()
         RETURNING (xmax = 0) AS inserted`,
        [
          rule.country,
          rule.denomination,
          rule.yearStart,
          rule.yearEnd,
          rule.mintMark,
          rule.requiredMetalAppearance,
          rule.ruleType,
          rule.ruleName,
          rule.severity,
          rule.instructions,
          rule.referenceSource ?? null,
        ],
      );
      if (result.rows[0]?.inserted) inserted += 1;
      else updated += 1;
    }
    const { rows } = await client.query<{ n: string }>(`SELECT count(*)::text AS n FROM rarity_rules`);
    console.log(`rarity_rules: ${inserted} inserted, ${updated} updated, ${rows[0].n} total`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
