// What a rule has to be: sound against the schema, sourced, and in our own words.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Rule } from "../index.d.ts";
import { ROOT, changelogSection, readRelease, schemaProblems } from "../scripts/build.ts";

const release = readRelease();
const { rules, sources } = release;
const HOUSE_RULE = "house rule: ";
const ISO_SOURCE = "ENISA Technical Implementation Guidance mapping table v1.2 ";
const ISO_REGULATION = "Commission Implementing Regulation (EU) 2024/2690 Annex point ";

function citesIsoControl(rule: Rule): boolean {
  return rule.source.some((citation) => citation.startsWith(ISO_SOURCE));
}

/** How each source numbers its clauses. A new source adds its own line here. */
const CLAUSES: readonly (readonly [cite: string, clause: RegExp])[] = [
  ["WCAG ", /^(SC|conformance requirement) \d\.\d+\.\d+$/],
  ["EN 301 549 ", /^clause \d+(\.\d+)+$/],
  ["axe-core ", /^(rules|tags) [a-z\d-]+((, | and )[a-z\d-]+)*$/],
  ["Design Tokens Format ", /^section on [a-z ]+$/],
  ["OWASP ASVS ", /^requirement \d+\.\d+\.\d+$/],
  ["OWASP Top 10 for LLM Applications ", /^LLM(0[1-9]|10)$/],
  ["NIST SSDF ", /^practice (PO|PS|PW|RV)\.\d+\.\d+$/],
  ["NIST IR ", /^section \d+(\.\d+)*$/],
  ["SLSA ", /^Build L[1-3]$/],
  ["CycloneDX ", /^component type [a-z-]+$/],
  ["OpenAPI ", /^section \d+(\.\d+)*$/],
  ["RFC ", /^section \d+(\.\d+)*$/],
  ["Commission Implementing Regulation (EU) ", /^Annex point \d+(\.\d+)+(\([a-z]\))?$/],
  ["ENISA ", /^A\.\d+\.\d+$/],
  ["Regulation (EU) ", /^(Article \d+(\(\d+\)(\([a-z]\))?)?|Annex [IVX]+( Part [IVX]+ point \d+(\([a-z]\))?)?)$/],
  ["Delegated Regulation (EU) ", /^Article \d+(\(\d+\))?$/],
  ["Directive (EU) ", /^Article \d+(\(\d+\))?$/],
  ["LSSI ", /^Article \d+(\.\d+)?$/],
  ["AEPD cookie guide ", /^section \d+(\.\d+)*$/],
];

/** Why a citation is not traceable, or null when it names a registered version and a clause. */
function citationProblem(citation: string): string | null {
  if (citation.startsWith(HOUSE_RULE)) {
    return citation.slice(HOUSE_RULE.length).split(" ").length >= 4 ? null : "a house rule gives its reason";
  }
  const source = sources.find(({ cite }) => citation.startsWith(`${cite} `));
  if (source === undefined) return "cites no registered source and version";
  const clause = CLAUSES.find(([cite]) => source.cite.startsWith(cite))?.[1];
  return clause?.test(citation.slice(source.cite.length + 1)) === true ? null : `names no clause of ${source.cite}`;
}

/** Signs that a sentence came out of a standard: its verbs, its quotes, its cross-references. */
const NORMATIVE_MARKS = /\bshall\b|\bverify that\b|\bexcept for the following\b|\bin accordance with\b|\bpursuant to\b|\breferred to in\b|["“”«»]/i;

describe("each rule", () => {
  test.each(rules.map((rule): [string, Rule] => [rule.id, rule]))("%s is sound, sourced and in our own words", (_id, rule) => {
    expect(schemaProblems({ ...release, rules: [rule] })).toEqual([]);
    expect(rule.source.map(citationProblem).filter((problem) => problem !== null)).toEqual([]);
    for (const text of [rule.statement, rule["fixes-by-itself"] ?? "", rule["unchecked-because"] ?? ""]) {
      expect(text).not.toMatch(NORMATIVE_MARKS);
    }
  });
});

describe("the rule set", () => {
  test("has no two rules with one id", () => {
    expect(new Set(rules.map((rule) => rule.id)).size).toBe(rules.length);
  });

  // The shared monitoring standard says each point must tell whether the law asks for it or it
  // is the group's own preference; a rule that cites both hides which one it is.
  test("states a cited source or a house rule, never both", () => {
    const mixed = rules.filter(
      (rule) =>
        rule.source.some((citation) => citation.startsWith(HOUSE_RULE)) &&
        rule.source.some((citation) => !citation.startsWith(HOUSE_RULE)),
    );
    expect(mixed.map((rule) => rule.id)).toEqual([]);
  });

  test("has at least one rule in every area of the schema", () => {
    const schema = JSON.parse(readFileSync(join(ROOT, "schema/rules.schema.json"), "utf8")) as {
      $defs?: { rule?: { properties?: { id?: { pattern?: unknown } } } };
    };
    const pattern = schema.$defs?.rule?.properties?.id?.pattern;
    if (typeof pattern !== "string") throw new Error("schema/rules.schema.json declares no rule id pattern");
    const areas = /^\^\(([a-z|-]+)\)\\\./.exec(pattern)?.[1]?.split("|") ?? [];
    expect(areas.length).toBeGreaterThan(0);
    expect([...new Set(rules.map((rule) => rule.id.split(".")[0] ?? ""))].toSorted()).toEqual(areas.toSorted());
  });

  test("registers no source that no rule cites, and each cite carries its version", () => {
    const citations = rules.flatMap((rule) => rule.source);
    expect(sources.filter(({ cite }) => !citations.some((citation) => citation.startsWith(`${cite} `)))).toEqual([]);
    expect(sources.filter(({ cite, version }) => !cite.includes(version))).toEqual([]);
  });

  test("ties each ISO 27001 control number to its free Annex point and a decision maker", () => {
    const isoRules = rules.filter(citesIsoControl);
    expect(isoRules.length).toBeGreaterThan(0);
    for (const rule of isoRules) {
      expect(rule["decided-by"]).toBeDefined();
      expect(rule.source.some((citation) => citation.startsWith(ISO_REGULATION))).toBeTrue();
    }
  });

  test("keeps a new ISO 27001 rule for projects that say they want ISO 27001", () => {
    const newIsoRules = rules.filter((rule) => rule.since === "1.3.0" && citesIsoControl(rule));
    expect(newIsoRules.length).toBeGreaterThan(0);
    expect(newIsoRules.filter((rule) => rule.level !== "advisory").map((rule) => rule.id)).toEqual([]);
    expect(newIsoRules.filter((rule) => rule["applies-when"] !== "project.wants-iso-27001").map((rule) => rule.id)).toEqual([]);
    expect(rules.filter((rule) => rule["applies-when"] === "project.wants-iso-27001" && !citesIsoControl(rule)).map((rule) => rule.id)).toEqual([]);
  });

  test("states on the ISO 27001 sources that they cover the software part only", () => {
    const isoCites = [
      "Commission Implementing Regulation (EU) 2024/2690",
      "ENISA Technical Implementation Guidance mapping table v1.2",
    ];
    for (const cite of isoCites) {
      expect(sources.find((source) => source.cite === cite)?.scope).toMatch(/software part only/i);
    }
  });

  test("marks every blocking rule that only WCAG 2.2 asks for", () => {
    const unmarked = rules.filter(
      (rule) =>
        rule.level === "blocking" &&
        rule.source.some((source) => source.startsWith("WCAG 2.2 SC")) &&
        !rule.source.some((source) => source.startsWith("EN 301 549 V3.2.1")) &&
        rule["ahead-of-legal-baseline"] !== true,
    );
    expect(unmarked).toEqual([]);
  });

  test("is listed in the changelog under the version it arrived in", () => {
    expect(readFileSync(join(ROOT, "CHANGELOG.md"), "utf8")).toContain(changelogSection(release));
  });

  test("each rule added in this version says when it is not needed", () => {
    const added = rules.filter((rule) => rule.since === release.version);
    expect(added.filter((rule) => rule["not-needed-when"] === undefined).map((rule) => rule.id)).toEqual([]);
  });

  test("matches every GDPR Article 30 rule to Regulation (EU) 2026/2835 from 18 January 2027", () => {
    expect(sources.find((source) => source.cite === "Regulation (EU) 2016/679")?.title).toContain("Regulation (EU) 2026/2835");
    expect(sources.find((source) => source.cite === "Regulation (EU) 2026/2835")?.url).toBe(
      "https://eur-lex.europa.eu/eli/reg/2026/2835/oj",
    );
    const article30Rules = rules.filter((rule) => rule.source.some((citation) => citation.startsWith("Regulation (EU) 2016/679 Article 30")));
    expect(article30Rules.map((rule) => rule.id)).toEqual(["privacy.data-changes", "privacy.processing-record"]);
    for (const rule of article30Rules) {
      expect(rule.source).toContain("Regulation (EU) 2026/2835 Article 1(2)");
      expect(rule["applies-from"]?.some((entry) => entry.startsWith("2018-05-25"))).toBeTrue();
      expect(rule["applies-from"]?.some((entry) => entry.startsWith("2027-01-18 "))).toBeTrue();
      expect(rule.statement).toContain("18 January 2027");
      expect(rule.statement).toContain("1,000");
      expect(rule.statement).toMatch(/high[- ]risk/);
      expect(rule.statement).toContain("data protection officer");
      expect(rule.statement).toContain("core");
    }
  });

  test("gives each kind of project its delivery rules, and holds a release on four", () => {
    const delivery = rules.filter((rule) => rule.kinds !== undefined);
    const idsFor = (kind: "website" | "app" | "package" | "tool") => delivery.filter((rule) => rule.kinds?.includes(kind)).map((rule) => rule.id);
    expect(idsFor("package")).toHaveLength(14);
    expect(idsFor("app")).toEqual(idsFor("package"));
    expect(idsFor("tool")).toEqual(idsFor("package"));
    expect(idsFor("website")).toEqual(idsFor("package").filter((id) => id !== "release.files-never-replaced"));
    expect(delivery.filter((rule) => rule.level !== "advisory")).toEqual([]);
    expect(delivery.filter((rule) => rule["holds-release"]).map((rule) => rule.id)).toEqual([
      "release.notes",
      "release.tested-commit",
      "release.way-back",
      "release.live-check",
    ]);
  });

  test("covers per-data retention periods and truthful provider and place claims beyond web.privacy-text", () => {
    const retention = rules.find((rule) => rule.id === "privacy.retention-periods");
    expect(retention).toMatchObject({
      level: "advisory",
      "applies-when": "always",
      "decided-by": "agent",
      "applies-from": ["2018-05-25"],
    });
    expect(retention?.source).toEqual([
      "Regulation (EU) 2016/679 Article 13(2)(a)",
      "Regulation (EU) 2016/679 Article 14(2)(a)",
    ]);
    expect(retention?.statement).toContain("criteria");

    const truthful = rules.find((rule) => rule.id === "privacy.true-providers-and-places");
    expect(truthful).toMatchObject({
      level: "advisory",
      "applies-when": "always",
      "decided-by": "agent",
      "applies-from": ["2018-05-25"],
    });
    expect(truthful?.source).toEqual([
      "Regulation (EU) 2016/679 Article 5(1)(a)",
      "Regulation (EU) 2016/679 Article 13(1)",
      "Regulation (EU) 2016/679 Article 14(1)",
    ]);
    expect(truthful?.statement).toContain("providers and the places data goes is true");
  });
});

describe("ai-eng rules explain web.contrast-minimum", () => {
  test("has this record to print, with its source and its command", () => {
    expect(rules.find((rule) => rule.id === "web.contrast-minimum")).toEqual({
      id: "web.contrast-minimum",
      statement: "Text and images of text have a contrast ratio of at least 4.5:1 (3:1 for large text).",
      level: "blocking",
      since: "1.0.0",
      source: ["WCAG 2.2 SC 1.4.3", "EN 301 549 V3.2.1 clause 9.1.4.3"],
      "applies-when": "project.has-web-ui",
      "checked-by": "web-quality measure <url> --checks contrast",
      "fixes-by-itself": "proposes the nearest declared token that passes",
      owner: "accessibility",
      "axe-rules": ["color-contrast"],
    });
  });
});

test.each(["1.1.0-rc.1", "2.0.0+build.5", "10.20.30"])("the schema takes the SemVer version %s", (version) => {
  expect(schemaProblems({ ...release, version })).toEqual([]);
});

describe("a record that breaks the contract is refused", () => {
  const sound = rules.find((rule) => rule.level === "blocking");
  const planned = rules.find((rule) => rule["checked-by"] === null);
  if (sound === undefined || planned === undefined) throw new Error("the rule set has no blocking rule or no planned one");
  const law = rules.find((rule) => rule.source.some((citation) => /^(Delegated )?Regulation \(EU\) |^Directive \(EU\) /.test(citation)));
  if (law === undefined) throw new Error("the rule set has no law rule");
  const held = rules.find((rule) => rule["holds-release"]);
  if (held === undefined) throw new Error("the rule set holds no release");
  const { kinds: _kinds, ...heldWithoutKinds } = held;
  const { "decided-by": _heldDecider, ...heldWithoutDecider } = held;
  const iso = rules.find(citesIsoControl);
  if (iso === undefined) throw new Error("the rule set has no ISO rule");
  const lssi = rules.find((rule) => rule.source.some((citation) => citation.startsWith("LSSI ")));
  if (lssi === undefined) throw new Error("the rule set has no LSSI rule");
  const { "unchecked-because": _reason, ...withoutReason } = planned;
  const { "decided-by": _decider, ...withoutDecider } = law;
  const { "applies-from": _dates, ...withoutDates } = law;
  const { "decided-by": _isoDecider, ...isoWithoutDecider } = iso;
  const { "decided-by": _lssiDecider, ...lssiWithoutDecider } = lssi;
  const { "applies-from": _lssiDates, ...lssiWithoutDates } = lssi;

  test.each<[string, unknown]>([
    ["blocking with no command", { ...planned, level: "blocking" }],
    ["no command and no reason", withoutReason],
    ["a command and a reason for having none", { ...sound, "unchecked-because": "Nobody wrote it." }],
    ["no source", { ...sound, source: [] }],
    ["an unknown level", { ...sound, level: "warning" }],
    ["an area nobody owns", { ...sound, id: "misc.something" }],
    ["a field nobody documented", { ...sound, severity: "high" }],
    ["a statement long enough to hold a clause", { ...sound, statement: "word ".repeat(40) }],
    ["a law rule with no decision maker", withoutDecider],
    ["a law rule with an unknown decision maker", { ...law, "decided-by": "nobody" }],
    ["a law rule with no dates", withoutDates],
    ["a law rule with a malformed date", { ...law, "applies-from": ["next May"] }],
    ["an ISO rule with no decision maker", isoWithoutDecider],
    ["an LSSI rule with no decision maker", lssiWithoutDecider],
    ["an LSSI rule with no dates", lssiWithoutDates],
    ["a release hold with no kinds", heldWithoutKinds],
    ["a delivery rule with no decision maker", heldWithoutDecider],
    ["an unknown kind of project", { ...held, kinds: ["service"] }],
  ])("%s", (_name, rule) => {
    expect(schemaProblems({ ...release, rules: [rule] })).not.toEqual([]);
  });

  test.each([
    "WCAG SC 1.4.3",
    "WCAG 2.2",
    "WCAG 2.2 SC",
    "WCAG 2.2 SC 1.4",
    "WCAG 2.2 Article 5",
    "EN 301 549 clause 9.1.4.3",
    "Regulation (EU) 2016/679",
    "Regulation (EU) 2024/2847 Annex",
    "Commission Implementing Regulation (EU) 2024/2690",
    "Commission Implementing Regulation (EU) 2024/2690 Annex 11.2.2",
    "ENISA Technical Implementation Guidance mapping table v1.2",
    "ENISA Technical Implementation Guidance mapping table v1.2 5.2",
    "ENISA Technical Implementation Guidance mapping table v1.2 Access control",
    "house rule: because",
    "common sense",
  ])("the citation: %s", (citation) => {
    expect(citationProblem(citation)).toBeString();
  });

  test.each(["1.1", "v1.1.0", "01.1.0", "1.1.0-01", "1.1.0-"])("the package version: %s", (version) => {
    expect(schemaProblems({ ...release, version })).not.toEqual([]);
  });

  test.each(["latest 2", "2.2 draft", "2.", "V"])("the source version: %s", (version) => {
    expect(schemaProblems({ ...release, sources: [{ ...sources[0], version }] })).not.toEqual([]);
  });

  test.each([
    "Verify that only approved ciphers are used.",
    "Where ICT is a web page, it shall satisfy the criterion.",
    "The relevant entities shall maintain policies for management of privileged accounts.",
    "The page has “sufficient” contrast.",
  ])("the wording: %s", (wording) => {
    expect(wording).toMatch(NORMATIVE_MARKS);
  });
});
