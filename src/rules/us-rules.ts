import type { RarityRule } from "@/pipeline/rules";

/**
 * The first 60 U.S. rarity rules — the deterministic "stop, don't spend that"
 * layer. These target what actually shows up in coffee cans and pocket change,
 * weighted toward not missing the interesting 1%.
 *
 * Severity: 1 informational · 2 mildly interesting · 3 hold · 4 important ·
 * 5 priority inspection.
 *
 * Mint mark semantics: null = any mint; '' = no mint mark expected
 * (Philadelphia on classic coinage); letters = exact mark.
 *
 * Dollar values in instructions are rough retail for heavily circulated
 * examples — they exist to justify the severity, not to appraise.
 */

const rule = (r: Omit<RarityRule, "country">): RarityRule => ({ country: "US", ...r });

export const US_RULES: RarityRule[] = [
  // ───────────────────────── CENTS ─────────────────────────
  rule({
    denomination: "cent", yearStart: 1909, yearEnd: 1909, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1909-S Lincoln cent",
    severity: 5,
    instructions: "San Francisco 1909 Lincolns are the series keys. Check the bottom of the reverse for 'V.D.B.' initials: a 1909-S VDB (484,000 minted) brings roughly $700+ even well worn; a plain 1909-S is still a $75+ coin. Do not clean it; watch for added mint marks.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "cent", yearStart: 1909, yearEnd: 1909, mintMark: null,
    requiredMetalAppearance: null, ruleType: "date_alert", ruleName: "1909 first-year Lincoln cent",
    severity: 3,
    instructions: "First year of the Lincoln cent. Look under the date for an S mint mark and at the bottom of the reverse for V.D.B. initials. A Philadelphia VDB is a pleasant $10-15 keeper; any S makes it a key date.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "cent", yearStart: 1914, yearEnd: 1914, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1914-D Lincoln cent",
    severity: 5,
    instructions: "About 1.2 million minted; $150+ even heavily worn. A famous target for added-mint-mark counterfeits, so have any candidate authenticated.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "cent", yearStart: 1922, yearEnd: 1922, mintMark: null,
    requiredMetalAppearance: null, ruleType: "mintmark_alert", ruleName: "1922 plain / weak-D cent",
    severity: 4,
    instructions: "Every 1922 cent was struck at Denver. If the D is missing or barely visible you may have the 1922 'No D' variety ($500+ worn). Any 1922 cent deserves magnification before it goes anywhere.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1924, yearEnd: 1924, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "semi_key_date", ruleName: "1924-D Lincoln cent",
    severity: 3,
    instructions: "Semi-key date, roughly $30+ even well worn.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "cent", yearStart: 1926, yearEnd: 1926, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "semi_key_date", ruleName: "1926-S Lincoln cent",
    severity: 3,
    instructions: "Semi-key date, roughly $10+ worn and sharply more in higher grades.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "cent", yearStart: 1931, yearEnd: 1931, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1931-S Lincoln cent",
    severity: 4,
    instructions: "866,000 minted — the lowest-mintage circulation Lincoln. Worth $60+ in any grade.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "cent", yearStart: 1943, yearEnd: 1943, mintMark: null,
    requiredMetalAppearance: ["copper", "bronze", "brown", "red"],
    ruleType: "transitional_composition", ruleName: "1943 bronze cent",
    severity: 5,
    instructions: "1943 cents should be zinc-coated steel (silver-gray and magnetic). A copper-colored 1943 that does NOT stick to a magnet is a six-figure transitional rarity. Do not clean it, do not spend it — test with a magnet and get it authenticated. (Copper-plated fakes stick to magnets.)",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "cent", yearStart: 1943, yearEnd: 1943, mintMark: null,
    requiredMetalAppearance: ["steel", "silver", "gray", "grey", "zinc"],
    ruleType: "transitional_composition", ruleName: "1943 steel cent",
    severity: 1,
    instructions: "Normal wartime steel cent — common (roughly $0.25-1) but a fun keeper and the coin everyone asks about.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "cent", yearStart: 1944, yearEnd: 1944, mintMark: null,
    requiredMetalAppearance: ["steel", "silver", "gray", "grey", "zinc"],
    ruleType: "transitional_composition", ruleName: "1944 steel cent",
    severity: 5,
    instructions: "1944 cents returned to brass. A silver-gray 1944 that sticks to a magnet is a leftover steel-planchet error worth $30,000+. Do not clean; authenticate.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "cent", yearStart: 1955, yearEnd: 1955, mintMark: "",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1955 doubled die obverse",
    severity: 4,
    instructions: "Check the date, LIBERTY, and IN GOD WE TRUST for dramatic naked-eye doubling. The 1955 doubled die obverse brings $1,000+ even worn. Doubling must be in the lettering, not just a blurry strike.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1969, yearEnd: 1969, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1969-S doubled die obverse",
    severity: 3,
    instructions: "Look for doubling on the date and legends — NOT the mint mark (mint-mark-only doubling is worthless strike doubling). Genuine 1969-S doubled dies exceed $25,000.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1970, yearEnd: 1970, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "known_variety", ruleName: "1970-S small date",
    severity: 2,
    instructions: "Compare the date: on the small date ('high 7') the top of the 7 is level with the 0, and LIBERTY looks weak. Small dates bring $40+.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1972, yearEnd: 1972, mintMark: "",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1972 doubled die obverse",
    severity: 3,
    instructions: "Strong doubling on the date, LIBERTY, and IN GOD WE TRUST marks the Die 1 doubled die — $200+ even worn.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1982, yearEnd: 1982, mintMark: null,
    requiredMetalAppearance: null, ruleType: "transitional_composition", ruleName: "1982 copper-to-zinc transition",
    severity: 2,
    instructions: "Seven circulation varieties exist (large/small date × brass/zinc × P/D). Weigh it: brass is 3.11 g, zinc 2.5 g. A 1982-D SMALL date on a 3.11 g brass planchet is a five-figure rarity.",
    referenceSource: "NGC VarietyPlus",
  }),
  rule({
    denomination: "cent", yearStart: 1983, yearEnd: 1983, mintMark: "",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1983 doubled die reverse",
    severity: 2,
    instructions: "Check ONE CENT and UNITED STATES OF AMERICA on the reverse for doubling — $150+ when strong.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1984, yearEnd: 1984, mintMark: "",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1984 doubled ear",
    severity: 2,
    instructions: "Look for a second earlobe below Lincoln's ear — the doubled-ear variety brings $75+.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1992, yearEnd: 1992, mintMark: null,
    requiredMetalAppearance: null, ruleType: "known_variety", ruleName: "1992 Close AM reverse",
    severity: 3,
    instructions: "On 1992 business strikes the A and M of AMERICA should be clearly separated. If they touch (Close AM, the proof-style reverse), both 1992 and 1992-D are major rarities worth $2,000+.",
    referenceSource: "NGC VarietyPlus",
  }),
  rule({
    denomination: "cent", yearStart: 1995, yearEnd: 1995, mintMark: "",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1995 doubled die obverse",
    severity: 2,
    instructions: "Doubling in LIBERTY and IN GOD WE TRUST; common enough to find, worth $20-50.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "cent", yearStart: 1998, yearEnd: 2000, mintMark: "",
    requiredMetalAppearance: null, ruleType: "known_variety", ruleName: "1998-2000 Wide AM reverse",
    severity: 2,
    instructions: "Business strikes should show the A and M of AMERICA nearly touching. A clear gap (Wide AM, proof-style reverse) brings $75-500 — 1999 is the best of the three years.",
    referenceSource: "NGC VarietyPlus",
  }),
  rule({
    denomination: "cent", yearStart: 1909, yearEnd: 1958, mintMark: null,
    requiredMetalAppearance: null, ruleType: "date_alert", ruleName: "Wheat reverse cent",
    severity: 2,
    instructions: "Any wheat-back cent is worth pulling from change (3-10¢ common, much more for better dates). Check the date against the key-date list before tossing it in a jar.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "cent", yearStart: 1859, yearEnd: 1909, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Indian Head cent",
    severity: 3,
    instructions: "Any Indian Head cent is collectible ($2+ worn, semi-keys far more). Check for 1877 and for S mint marks on 1908-1909.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "cent", yearStart: 1877, yearEnd: 1877, mintMark: null,
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1877 Indian Head cent",
    severity: 5,
    instructions: "The Indian Head key date: $500+ even in heavily worn condition. Authenticate — altered dates exist.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "cent", yearStart: 1856, yearEnd: 1858, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Flying Eagle cent",
    severity: 4,
    instructions: "Any Flying Eagle cent is $20+; an 1856 is a major rarity worth thousands. Handle by the edges and authenticate early dates.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "cent", yearStart: 1975, yearEnd: null, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "proof", ruleName: "S-mint proof cent in circulation",
    severity: 3,
    instructions: "San Francisco struck no circulation cents after 1974, so an S cent dated 1975 or later is a proof that escaped into change. Look for mirror-like fields.",
    referenceSource: "Red Book",
  }),

  // ───────────────────────── NICKELS ─────────────────────────
  rule({
    denomination: "nickel", yearStart: 1866, yearEnd: 1883, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Shield nickel",
    severity: 4,
    instructions: "Any Shield nickel is collectible ($15+ worn). Check for the 1867 'with rays' reverse and better dates.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "nickel", yearStart: 1883, yearEnd: 1912, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Liberty Head (V) nickel",
    severity: 3,
    instructions: "Collectible type ($2+ worn). Keys are 1885, 1886, and 1912-S.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "nickel", yearStart: 1913, yearEnd: 1913, mintMark: null,
    requiredMetalAppearance: null, ruleType: "date_alert", ruleName: "1913 nickel first-year check",
    severity: 3,
    instructions: "1913 was the Buffalo nickel's first year — the Type 1 'raised ground' reverse is a nice keeper ($10+). If your 1913 nickel instead shows a Liberty head, stop everything: only five 1913 Liberty Head nickels exist and each is worth millions. (It will almost certainly be a fake — but that's a fun afternoon.)",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "nickel", yearStart: 1913, yearEnd: 1938, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Buffalo nickel",
    severity: 2,
    instructions: "Worth keeping when the date is readable ($1+, better dates far more). Dateless examples have little value.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "nickel", yearStart: 1937, yearEnd: 1937, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1937-D three-legged buffalo",
    severity: 3,
    instructions: "Check the bison's front right leg: missing below the shoulder = the famous three-legged variety, $500+ even worn. Compare against reference photos; weak strikes mimic it.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "nickel", yearStart: 1942, yearEnd: 1945, mintMark: null,
    requiredMetalAppearance: null, ruleType: "precious_metal", ruleName: "Wartime silver nickel",
    severity: 3,
    instructions: "35% silver war nickels show a LARGE mint mark (P, D, or S) ABOVE Monticello's dome on the reverse. All 1943-1945 nickels qualify; 1942 exists both ways. Melt value alone is $1+ each.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "nickel", yearStart: 1939, yearEnd: 1939, mintMark: null,
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1939 doubled Monticello",
    severity: 2,
    instructions: "Check MONTICELLO and FIVE CENTS on the reverse for doubling — $50+ even worn.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "nickel", yearStart: 1950, yearEnd: 1950, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "low_mintage", ruleName: "1950-D Jefferson nickel",
    severity: 3,
    instructions: "Lowest-mintage circulating Jefferson (2.6 million). Heavily hoarded, so $10-20 — but always worth pulling.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "nickel", yearStart: 2005, yearEnd: 2005, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "2005-D speared bison",
    severity: 2,
    instructions: "On the Westward Journey bison reverse, look for a die gouge running through the bison's back like a spear — $50-150 in nice condition.",
    referenceSource: "NGC VarietyPlus",
  }),

  // ───────────────────────── DIMES ─────────────────────────
  rule({
    denomination: "dime", yearStart: null, yearEnd: 1916, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Seated Liberty / Barber dime",
    severity: 4,
    instructions: "90% silver and an obsolete type — every one is worth holding ($3+ melt, collectible value on top).",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "dime", yearStart: 1916, yearEnd: 1916, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1916-D Mercury dime",
    severity: 5,
    instructions: "264,000 minted — THE Mercury key. $800+ even heavily worn. The most-faked mint mark in U.S. coinage: authenticate before celebrating.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "dime", yearStart: 1916, yearEnd: 1945, mintMark: null,
    requiredMetalAppearance: null, ruleType: "precious_metal", ruleName: "Mercury dime (90% silver)",
    severity: 3,
    instructions: "90% silver ($2-3 melt each). Check for 1916-D, 1921, 1921-D, and the 1942/1 overdate before selling as bulk silver.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "dime", yearStart: 1942, yearEnd: 1942, mintMark: null,
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1942/1 Mercury overdate",
    severity: 2,
    instructions: "Under magnification the date shows remnants of a 1941 beneath the 1942 (clearest at the 2). Philadelphia and Denver versions both exist; $300+ even worn.",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "dime", yearStart: 1946, yearEnd: 1964, mintMark: null,
    requiredMetalAppearance: null, ruleType: "precious_metal", ruleName: "Silver Roosevelt dime",
    severity: 3,
    instructions: "90% silver ($2-3 melt). Any pre-1965 dime goes in the silver pile, never the Coinstar bucket.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "dime", yearStart: 1982, yearEnd: 1982, mintMark: "",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "1982 no-P dime",
    severity: 4,
    instructions: "Philadelphia dimes have carried a P since 1980. A 1982 dime with no mint mark is a genuine mint error worth $75-300 (strong strikes bring more).",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "dime", yearStart: 1996, yearEnd: 1996, mintMark: "W",
    requiredMetalAppearance: null, ruleType: "low_mintage", ruleName: "1996-W Roosevelt dime",
    severity: 3,
    instructions: "50th-anniversary issue sold only in mint sets — a W mint mark on a dime means someone spent a $15-30 collectible.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "dime", yearStart: 1968, yearEnd: null, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "proof", ruleName: "S-mint proof dime in circulation",
    severity: 3,
    instructions: "S dimes from 1968 on are proof-only. Mirror fields plus an S mint mark = an escaped proof; a missing S (1968/70/75/83 no-S proofs) would be a four-to-six-figure rarity.",
    referenceSource: "Red Book",
  }),

  // ───────────────────────── QUARTERS ─────────────────────────
  rule({
    denomination: "quarter", yearStart: null, yearEnd: 1930, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Barber / Standing Liberty quarter",
    severity: 4,
    instructions: "90% silver and obsolete — hold everything ($5+ melt, collectible value on top). Standing Liberty dates wear off; even dateless ones carry silver value.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "quarter", yearStart: 1916, yearEnd: 1916, mintMark: null,
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1916 Standing Liberty quarter",
    severity: 4,
    instructions: "1916 quarters come two ways: the common Barber design, and the first-year Standing Liberty (52,000 minted, $2,000+ even worn). If Liberty is standing in a gateway holding a shield, get it authenticated.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "quarter", yearStart: 1932, yearEnd: 1932, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1932-D Washington quarter",
    severity: 4,
    instructions: "436,800 minted — a Washington key. $75+ even worn; watch for added mint marks.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "quarter", yearStart: 1932, yearEnd: 1932, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "key_date", ruleName: "1932-S Washington quarter",
    severity: 4,
    instructions: "408,000 minted — the other Washington key. $75+ even worn.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "quarter", yearStart: 1932, yearEnd: 1964, mintMark: null,
    requiredMetalAppearance: null, ruleType: "precious_metal", ruleName: "Silver Washington quarter",
    severity: 3,
    instructions: "90% silver — several dollars of melt value each. Pre-1965 quarters never go back into circulation.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "quarter", yearStart: 1965, yearEnd: 1965, mintMark: null,
    requiredMetalAppearance: null, ruleType: "transitional_composition", ruleName: "1965 silver transitional quarter",
    severity: 2,
    instructions: "First clad year; a few were struck on leftover 90% silver planchets. Weigh it (clad 5.67 g, silver 6.25 g) and check the edge — no copper stripe means silver. Genuine transitionals bring $5,000+.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "quarter", yearStart: 2004, yearEnd: 2004, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "known_error_target", ruleName: "2004-D Wisconsin extra leaf",
    severity: 3,
    instructions: "On the Wisconsin state reverse, check the corn stalk's left side for an extra leaf (high or low variety) — $50-300.",
    referenceSource: "NGC VarietyPlus",
  }),
  rule({
    denomination: "quarter", yearStart: 2019, yearEnd: 2020, mintMark: "W",
    requiredMetalAppearance: null, ruleType: "low_mintage", ruleName: "W-mint America the Beautiful quarter",
    severity: 3,
    instructions: "Only 2 million of each design — the first circulating West Point quarters, seeded into change on purpose. $10-30 each.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "quarter", yearStart: 1968, yearEnd: null, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "proof", ruleName: "S-mint proof quarter in circulation",
    severity: 3,
    instructions: "S quarters from 1968 on are proof-only (plus collector silver issues). Mirror fields + S = an escaped proof worth pulling.",
    referenceSource: "Red Book",
  }),

  // ───────────────────────── HALF DOLLARS ─────────────────────────
  rule({
    denomination: "half_dollar", yearStart: null, yearEnd: 1964, mintMark: null,
    requiredMetalAppearance: null, ruleType: "precious_metal", ruleName: "90% silver half dollar",
    severity: 4,
    instructions: "Barber, Walking Liberty, Franklin, and 1964 Kennedy halves are all 90% silver — roughly $8-10 melt each, with collectible value on top for the older types.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "half_dollar", yearStart: 1965, yearEnd: 1970, mintMark: null,
    requiredMetalAppearance: null, ruleType: "precious_metal", ruleName: "40% silver Kennedy half",
    severity: 3,
    instructions: "1965-1970 Kennedys are 40% silver ($3-4 melt). The most commonly spent silver coin in America — check every half dollar.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "half_dollar", yearStart: 1970, yearEnd: 1970, mintMark: "D",
    requiredMetalAppearance: null, ruleType: "low_mintage", ruleName: "1970-D Kennedy half",
    severity: 3,
    instructions: "Sold only in mint sets — $25+ on top of its 40% silver.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "half_dollar", yearStart: 1968, yearEnd: null, mintMark: "S",
    requiredMetalAppearance: null, ruleType: "proof", ruleName: "S-mint proof half in circulation",
    severity: 3,
    instructions: "S halves from 1968 on are proof or collector issues only. An S half in change is an escaped proof.",
    referenceSource: "Red Book",
  }),

  // ───────────────────────── DOLLARS ─────────────────────────
  rule({
    denomination: "dollar", yearStart: null, yearEnd: 1877, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Early silver dollar",
    severity: 5,
    instructions: "Any dollar dated before 1878 (Flowing Hair, Bust, Seated, Trade) is a seriously valuable coin — and the most counterfeited class in U.S. numismatics. Do not clean; authenticate immediately.",
    referenceSource: "PCGS CoinFacts",
  }),
  rule({
    denomination: "dollar", yearStart: 1878, yearEnd: 1935, mintMark: null,
    requiredMetalAppearance: null, ruleType: "precious_metal", ruleName: "Morgan / Peace dollar",
    severity: 4,
    instructions: "90% silver, $25+ each on metal alone. Check the mint mark under the wreath/eagle: CC (Carson City) and keys like 1893-S or 1928 multiply the value enormously.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "dollar", yearStart: 1971, yearEnd: 1978, mintMark: null,
    requiredMetalAppearance: null, ruleType: "obsolete_type", ruleName: "Eisenhower dollar",
    severity: 1,
    instructions: "Fun keeper, usually $1.25-3. S-mint 40% silver collector versions exist — an S mint mark is worth a second look.",
    referenceSource: "Red Book",
  }),
  rule({
    denomination: "dollar", yearStart: 1979, yearEnd: 1979, mintMark: "P",
    requiredMetalAppearance: null, ruleType: "known_variety", ruleName: "1979-P wide rim Susan B. Anthony",
    severity: 2,
    instructions: "Compare the rim to the date: rim nearly touching the date = the scarcer Near Date/Wide Rim variety ($10-30 in nice shape).",
    referenceSource: "Cherrypickers' Guide",
  }),
  rule({
    denomination: "dollar", yearStart: 2000, yearEnd: 2000, mintMark: "P",
    requiredMetalAppearance: null, ruleType: "known_variety", ruleName: "2000-P Sacagawea tail-feather varieties",
    severity: 2,
    instructions: "The 'Cheerios' pattern shows sharply detailed eagle tail feathers ($5,000+); also check for the 'Wounded Eagle' die gouge across the eagle's belly ($100+).",
    referenceSource: "NGC VarietyPlus",
  }),
];
