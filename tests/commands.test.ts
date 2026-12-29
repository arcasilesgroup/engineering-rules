// A blocking rule is worth what its command is worth, so every `checked-by` is resolved
// here against the two published command lines, asked for their own help. Nothing in this
// file lists a command by hand: a command that disappears from a release fails the suite
// when that release is installed.

import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import axe from "axe-core";
import { ROOT, readRelease } from "../scripts/build.ts";

const { rules, sources } = readRelease();
const MODULES = join(ROOT, "node_modules");

interface Command {
  readonly name: string;
  readonly usage: string;
  readonly description: string;
  readonly note?: string;
  readonly subcommands: readonly string[];
  readonly flags: readonly { readonly name: string }[];
}

function helpOf(entry: string, ...args: string[]): string {
  const run = Bun.spawnSync([process.execPath, join(MODULES, entry), ...args]);
  if (run.exitCode !== 0) throw new Error(`${entry} ${args.join(" ")}: ${run.stderr.toString()}`);
  return run.stdout.toString();
}

/** The fact ids `ai-eng detect --json` prints for a fixture tree. */
function detectedFacts(files: Record<string, string>): string[] {
  const root = mkdtempSync(join(tmpdir(), "engineering-rules-detect-"));
  try {
    mkdirSync(join(root, ".git"), { recursive: true });
    mkdirSync(join(root, ".ai-engineering"), { recursive: true });
    writeFileSync(join(root, ".ai-engineering/config.toml"), '[surfaces]\nenabled = ["claude-code"]\n');
    for (const [path, body] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), body);
    }
    const run = Bun.spawnSync([process.execPath, join(MODULES, "ai-engineering/src/cli.ts"), "detect", "--json"], { cwd: root });
    if (run.exitCode !== 0) throw new Error(`ai-eng detect --json: ${run.stderr.toString()}`);
    const document = JSON.parse(run.stdout.toString()) as { facts: readonly { readonly id: string }[] };
    return document.facts.map((fact) => fact.id);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** The facts a project declares in `.ai-engineering/config.toml` under `[facts]`. */
function declaredFacts(files: Record<string, string>): string[] {
  const config = files[".ai-engineering/config.toml"];
  if (config === undefined) return [];
  const document = Bun.TOML.parse(config) as { facts?: Record<string, unknown> };
  return Object.entries(document.facts ?? {})
    .filter(([, value]) => value === true)
    .map(([id]) => id);
}

interface WebQualityCommand {
  readonly name: string;
  readonly flags: readonly { readonly name: string; readonly value?: string }[];
}

const aiEng = JSON.parse(helpOf("ai-engineering/src/cli.ts", "--help", "--json")) as { commands: Command[] };
const webQualityHelp = helpOf("@arcasiles/web-quality/dist/cli.js", "--help");
const webQualityChecks = [...(webQualityHelp.split("\nChecks\n")[1] ?? "").matchAll(/^ {2}([a-z-]+) {2,}/gm)].map((match) => match[1]);
const webQualityCommands = (
  JSON.parse(helpOf("@arcasiles/web-quality/dist/cli.js", "--help", "--json")) as { commands: readonly WebQualityCommand[] }
).commands;

const isPlaceholder = (word: string): boolean => /^<[a-z-]+>$/.test(word);

/** Whether `text` names `word` whole: `skills.lint` does not name `skills`. */
function names(text: string, word: string): boolean {
  return text.split(/[^\w.-]+/).some((candidate) => candidate.replace(/\.$/, "") === word);
}

function aiEngProblem(words: readonly string[]): string | null {
  const [verb = "", ...rest] = words;
  const command = aiEng.commands.find((candidate) => candidate.name === verb);
  if (command === undefined) return `ai-eng has no command "${verb}"`;
  const flags = rest.filter((word) => word.startsWith("--"));
  const unknownFlag = flags.find((flag) => !command.flags.some(({ name }) => name === flag));
  if (unknownFlag !== undefined) return `ai-eng ${verb} has no flag "${unknownFlag}"`;
  const positionals = rest.filter((word) => !word.startsWith("--") && !isPlaceholder(word));
  if (command.subcommands.length > 0) {
    const subcommand = positionals.shift() ?? "";
    if (!command.subcommands.includes(subcommand)) return `ai-eng ${verb} has no subcommand "${subcommand}"`;
  }
  // What is left is a check id or a hook event: the help names those in prose.
  const prose = `${command.usage} ${command.description} ${command.note ?? ""}`;
  const unnamed = positionals.find((word) => !names(prose, word));
  return unnamed === undefined ? null : `the help of ai-eng ${verb} does not name "${unnamed}"`;
}

function webQualityProblem(words: readonly string[]): string | null {
  const [subcommand = "", ...rest] = words;
  const command = webQualityCommands.find((candidate) => candidate.name === subcommand);
  if (command === undefined) return "web-quality takes: measure <url> or ready <url>";
  if (!isPlaceholder(rest[0] ?? "")) return `web-quality takes: ${subcommand} <url>`;
  const [target = "", ...options] = rest.join(" ").split(/ (?=--)/);
  if (!isPlaceholder(target) || target.includes(" ")) return `web-quality ${subcommand} takes one <url>, not "${target}"`;
  // A flag that takes several values spells its placeholder with an ellipsis after the word;
  // one value is a plain `<word>`, so the word alone decides it without reading the punctuation.
  const flags = new Map(command.flags.map(({ name, value }) => [name, value === undefined ? "none" : /^<[a-z]+>$/.test(value) ? "one" : "many"]));
  for (const option of options) {
    const [flag = "", ...values] = option.split(" ");
    const takes = flags.get(flag);
    if (takes === undefined) return `web-quality has no flag "${flag}"`;
    if (takes === "none" ? values.length > 0 : values.length === 0 || (takes === "one" && values.length > 1)) {
      return `${flag} takes ${takes === "many" ? "one value or more" : `${takes === "one" ? "one" : "no"} value`}`;
    }
    const unknownCheck = flag === "--checks" ? values.find((value) => !webQualityChecks.includes(value)) : undefined;
    if (unknownCheck !== undefined) return `web-quality has no check "${unknownCheck}"`;
  }
  return null;
}

/** Why a command line does not exist in the published tools, or null when it does. */
function commandProblem(commandLine: string): string | null {
  const [binary, ...words] = commandLine.split(" ");
  if (binary === "ai-eng") return aiEngProblem(words);
  if (binary === "web-quality") return webQualityProblem(words);
  return `"${binary}" is not one of our command lines`;
}

describe("checked-by", () => {
  test.each(rules.filter((rule) => rule.level === "blocking").map((rule) => [rule.id, rule["checked-by"]]))(
    "%s is blocking and its command exists: %s",
    (_id, command) => {
      expect(command).toBeString();
      expect(commandProblem(command ?? "")).toBeNull();
    },
  );

  test("an advisory rule that names a command names one that exists", () => {
    const commands = rules.flatMap((rule) => rule["checked-by"] ?? []);
    expect(commands.map(commandProblem).filter((problem) => problem !== null)).toEqual([]);
  });

  test.each([
    ["ai-eng lint", 'ai-eng has no command "lint"'],
    ["ai-eng git pre-merge", 'ai-eng git has no subcommand "pre-merge"'],
    ["ai-eng detect --fix", 'ai-eng detect has no flag "--fix"'],
    ["ai-eng check run web.contrast-minimum", 'the help of ai-eng check does not name "web.contrast-minimum"'],
    ["ai-eng chain PreCommit", 'the help of ai-eng chain does not name "PreCommit"'],
    ["web-quality measure --rule web.contrast-minimum", "web-quality takes: measure <url>"],
    ["web-quality measure <url> --rule web.contrast-minimum", 'web-quality has no flag "--rule"'],
    ["web-quality measure <url> --checks colour", 'web-quality has no check "colour"'],
    ["web-quality measure <url> --checks", "--checks takes one value or more"],
    ["web-quality measure <url> --checks --quiet", "--checks takes one value or more"],
    ["web-quality measure <url> --checks tokens --tokens", "--tokens takes one value"],
    ["web-quality measure <url> --tokens <file> <file>", "--tokens takes one value"],
    ["web-quality measure <url> --quiet axe", "--quiet takes no value"],
    ["web-quality measure <url> axe", 'web-quality measure takes one <url>, not "<url> axe"'],
    ["web-quality ready --profile website-ready.json", "web-quality takes: ready <url>"],
    ["web-quality ready <url> --profile", "--profile takes one value"],
    ["web-quality ready <url> --json x", "--json takes no value"],
    ["web-quality ready <url> --checks axe", 'web-quality has no flag "--checks"'],
    ["web-quality audit <url>", "web-quality takes: measure <url> or ready <url>"],
    ["gitleaks git", '"gitleaks" is not one of our command lines'],
  ])("refuses a command that does not exist: %s", (command, problem) => {
    expect(commandProblem(command)).toBe(problem);
  });
});

describe("applies-when", () => {
  const fixtures: Record<string, Record<string, string>> = {
    "ci.github-actions": { ".github/workflows/check.yml": "name: check\n" },
    "project.has-ai-features": { "package.json": '{"dependencies":{"openai":"1.0.0"}}' },
    "project.has-api": { "openapi.yaml": "openapi: 3.0.0\n" },
    "project.has-containers": { Dockerfile: "FROM node:22\n" },
    "project.has-database": { "schema.sql": "create table probe (id int);\n" },
    "project.has-design-system": { "tailwind.config.js": "export default {};\n" },
    "project.has-docs": { "README.md": "# Probe\n" },
    "project.has-infrastructure": { "main.tf": 'resource "null_resource" "probe" {}\n' },
    "project.has-server": { "package.json": '{"dependencies":{"express":"5.0.0"}}' },
    "project.has-web-ui": { "package.json": '{"dependencies":{"next":"15.0.0"}}' },
  };
  const declared: Record<string, string> = {
    "project.wants-iso-27001": '[facts]\n"project.wants-iso-27001" = true\n',
  };
  const used = [...new Set(rules.map((rule) => rule["applies-when"]).filter((fact) => fact !== "always"))];

  test.each(used)("%s is proven by the project tree", (fact) => {
    const files = fixtures[fact];
    if (files !== undefined) {
      expect(detectedFacts(files)).toContain(fact);
      return;
    }
    const config = declared[fact];
    if (config === undefined) throw new Error(`no fixture tree proves "${fact}"`);
    expect(declaredFacts({ ".ai-engineering/config.toml": config })).toContain(fact);
  });

  test("a project says it wants ISO 27001 only when it declares the fact", () => {
    expect(declaredFacts({})).not.toContain("project.wants-iso-27001");
    expect(declaredFacts({ ".ai-engineering/config.toml": '[facts]\n"project.wants-iso-27001" = false\n' })).not.toContain(
      "project.wants-iso-27001",
    );
  });

  test("a project with only a README has docs and none of the other facts", () => {
    const printed = detectedFacts({ "README.md": "# Probe\n" });
    expect(used.filter((fact) => printed.includes(fact))).toEqual(["project.has-docs"]);
  });
});

describe("axe-rules", () => {
  const known = new Map(axe.getRules().map((rule) => [rule.ruleId, rule.tags]));

  test("exist in the axe-core version the source register names", () => {
    expect(sources.some((source) => source.cite === `axe-core ${axe.version}`)).toBeTrue();
    const unknown = rules.flatMap((rule) => rule["axe-rules"] ?? []).filter((id) => !known.has(id));
    expect(unknown).toEqual([]);
  });

  test("carry the tag of the success criterion their rule cites", () => {
    const untagged = rules.flatMap((rule) => {
      const tags = rule.source.flatMap((source) => /^WCAG 2\.2 SC ([\d.]+)$/.exec(source)?.[1] ?? []).map((number) => `wcag${number.replaceAll(".", "")}`);
      const isBlocking = rule.level === "blocking";
      return (rule["axe-rules"] ?? []).filter((id) => isBlocking && !tags.some((tag) => known.get(id)?.includes(tag))).map((id) => `${rule.id}: ${id}`);
    });
    expect(untagged).toEqual([]);
  });
});
