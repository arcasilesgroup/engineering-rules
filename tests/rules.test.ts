// What a rule has to be: sound against the schema, sourced, and in our own words.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Rule } from "../index.d.ts";
import { ROOT, changelogSection, readRelease, schemaProblems } from "../scripts/build.ts";

const release = readRelease();
const { rules, sources } = release;
const HOUSE_RULE = "house rule: ";

/** Why a citation is not traceable, or null when it names a registered version and a clause. */
function citationProblem(citation: string): string | null {
  if (citation.startsWith(HOUSE_RULE)) {
    return citation.slice(HOUSE_RULE.length).split(" ").length >= 4 ? null : "a house rule gives its reason";
  }
  const source = sources.find(({ cite }) => citation.startsWith(`${cite} `));
  return source === undefined ? "cites no registered source, version and clause" : null;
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

describe("a record that breaks the contract is refused", () => {
  const sound = rules.find((rule) => rule.level === "blocking");
  const planned = rules.find((rule) => rule["checked-by"] === null);
  if (sound === undefined || planned === undefined) throw new Error("the rule set has no blocking rule or no planned one");
  const { "unchecked-because": _reason, ...withoutReason } = planned;

  test.each<[string, unknown]>([
    ["blocking with no command", { ...planned, level: "blocking" }],
    ["no command and no reason", withoutReason],
    ["a command and a reason for having none", { ...sound, "unchecked-because": "Nobody wrote it." }],
    ["no source", { ...sound, source: [] }],
    ["an unknown level", { ...sound, level: "warning" }],
    ["an area nobody owns", { ...sound, id: "misc.something" }],
    ["a field nobody documented", { ...sound, severity: "high" }],
    ["a statement long enough to hold a clause", { ...sound, statement: "word ".repeat(40) }],
  ])("%s", (_name, rule) => {
    expect(schemaProblems({ ...release, rules: [rule] })).not.toEqual([]);
  });

  test.each(["WCAG SC 1.4.3", "WCAG 2.2", "EN 301 549 clause 9.1.4.3", "house rule: because", "common sense"])("the citation: %s", (citation) => {
    expect(citationProblem(citation)).toBeString();
  });

  test.each([
    "Verify that only approved ciphers are used.",
    "Where ICT is a web page, it shall satisfy the criterion.",
    "The page has “sufficient” contrast.",
  ])("the wording: %s", (wording) => {
    expect(wording).toMatch(NORMATIVE_MARKS);
  });
});
