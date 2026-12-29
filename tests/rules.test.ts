// What a rule has to be: sound against the schema, sourced, and in our own words.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Rule } from "../index.d.ts";
import { ROOT, changelogSection, readRelease, schemaProblems } from "../scripts/build.ts";

const release = readRelease();
const { rules, sources } = release;
const HOUSE_RULE = "house rule: ";
/** The registered sources that are law: regulations and directives. */
const LAW = /^(Delegated )?Regulation \(EU\) |^Directive \(EU\) /;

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
  ["Regulation (EU) ", /^(Article \d+(\(\d+\)(\([a-z]\))?)?|Annex [IVX]+( Part [IVX]+ point \d+(\([a-z]\))?)?)$/],
  ["Delegated Regulation (EU) ", /^Article \d+(\(\d+\))?$/],
  ["Directive (EU) ", /^Article \d+(\(\d+\))?$/],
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

/** Why a rule that cites a law lacks its article, who decides it or its date, or null when it has them. */
function lawProblem(rule: Rule): string | null {
  const lawCitations = rule.source.filter((citation) => LAW.test(citation));
  if (lawCitations.length === 0) return null;
  const missingArticle = lawCitations.find((citation) => citationProblem(citation) !== null);
  if (missingArticle !== undefined) return `cites no article: ${missingArticle}`;
  if (!["command", "agent", "person"].includes(rule["decided-by"] ?? "")) return "names no one who can decide it";
  if (rule["applies-from"] === undefined || rule["applies-from"].length === 0) return "names no date it applies from";
  return null;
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

  test("every rule that cites a law names its article, who decides it and when it applies", () => {
    const lawRules = rules.filter((rule) => rule.source.some((citation) => LAW.test(citation)));
    expect(lawRules.length).toBeGreaterThan(0);
    expect(lawRules.filter((rule) => lawProblem(rule) !== null).map((rule) => `${rule.id}: ${lawProblem(rule)}`)).toEqual([]);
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
  const law = rules.find((rule) => rule.source.some((citation) => LAW.test(citation)));
  if (law === undefined) throw new Error("the rule set has no law rule");
  const { "unchecked-because": _reason, ...withoutReason } = planned;
  const { "decided-by": _decider, ...withoutDecider } = law;
  const { "applies-from": _dates, ...withoutDates } = law;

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
  ])("%s", (_name, rule) => {
    expect(schemaProblems({ ...release, rules: [rule] })).not.toEqual([]);
  });

  test.each([
    ["a law rule with no article", { ...law, source: ["Regulation (EU) 2016/679"] }],
    ["a law rule with no decision maker", withoutDecider],
    ["a law rule with an unknown decision maker", { ...law, "decided-by": "nobody" }],
  ])("the law guard refuses %s", (_name, rule) => {
    expect(lawProblem(rule as Rule)).toBeString();
  });

  test.each([
    "WCAG SC 1.4.3",
    "WCAG 2.2",
    "WCAG 2.2 SC",
    "WCAG 2.2 SC 1.4",
    "WCAG 2.2 Article 5",
    "EN 301 549 clause 9.1.4.3",
    "Regulation (EU) 2024/2847 Annex",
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
    "The page has “sufficient” contrast.",
  ])("the wording: %s", (wording) => {
    expect(wording).toMatch(NORMATIVE_MARKS);
  });
});
