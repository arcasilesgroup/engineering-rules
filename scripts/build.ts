// Turns data/*.yaml into the one JSON file a release ships. The schema decides whether the
// records are sound, so a release that breaks it is never written.
//
//   bun scripts/build.ts               writes dist/engineering-rules.json
//   bun scripts/build.ts --changelog   prints this version's section of CHANGELOG.md

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020";
import type { Rule, RulesRelease, Source } from "../index.d.ts";

export const ROOT = join(import.meta.dir, "..");
const OUTPUT_FOLDER = join(ROOT, "dist");

function read(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

/** Every way `candidate` breaks the published schema, one line each; empty when it is sound. */
export function schemaProblems(candidate: unknown): string[] {
  const validate = new Ajv2020({ allErrors: true, allowUnionTypes: true }).compile(JSON.parse(read("schema/rules.schema.json")));
  if (validate(candidate)) return [];
  return (validate.errors ?? []).map((error) => `${error.instancePath || "/"} ${error.message}`);
}

export function readRelease(): RulesRelease {
  const manifest = JSON.parse(read("package.json")) as { version: string };
  return {
    license: {
      copyright: "2026 Arcasiles Group",
      data: "Apache-2.0",
      text: "CC-BY-4.0",
      "text-fields": ["statement", "fixes-by-itself", "unchecked-because"],
    },
    name: "@arcasiles/engineering-rules",
    version: manifest.version,
    sources: Bun.YAML.parse(read("data/sources.yaml")) as Source[],
    rules: Bun.YAML.parse(read("data/rules.yaml")) as Rule[],
  };
}

/** The rules that arrived in this version, by level, as CHANGELOG.md lists them. */
export function changelogSection(release: RulesRelease): string {
  const added = release.rules.filter((rule) => rule.since === release.version);
  const list = (level: Rule["level"]): string[] => {
    const rules = added.filter((rule) => rule.level === level);
    if (rules.length === 0) return [];
    return ["", `### New ${level} rules (${rules.length})`, "", ...rules.map((rule) => `- \`${rule.id}\`: ${rule.statement}`)];
  };
  return [`## ${release.version}`, ...list("blocking"), ...list("advisory")].join("\n");
}

if (import.meta.main) {
  const release = readRelease();
  const problems = schemaProblems(release);
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  if (process.argv.includes("--changelog")) {
    console.log(changelogSection(release));
  } else {
    mkdirSync(OUTPUT_FOLDER, { recursive: true });
    writeFileSync(join(OUTPUT_FOLDER, "engineering-rules.json"), `${JSON.stringify(release, null, 2)}\n`);
    console.log(`${release.rules.length} rules written to dist/engineering-rules.json`);
  }
}
