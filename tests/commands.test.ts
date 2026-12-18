// A blocking rule is worth what its command is worth, so every `checked-by` is resolved
// here against the two published command lines, asked for their own help. Nothing in this
// file lists a command by hand: a command that disappears from a release fails the suite
// when that release is installed.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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

const aiEng = JSON.parse(helpOf("ai-engineering/src/cli.ts", "--help", "--json")) as { commands: Command[] };
const webQuality = helpOf("@arcasiles/web-quality/dist/cli.js", "--help");
const webQualityChecks = [...(webQuality.split("\nChecks\n")[1] ?? "").matchAll(/^ {2}([a-z-]+) {2,}/gm)].map((match) => match[1]);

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
  if (words[0] !== "measure" || words[1] !== "<url>") return "web-quality takes: measure <url>";
  const options = words.slice(2);
  const unknownFlag = options.find((word) => word.startsWith("--") && !webQuality.includes(`\n  ${word} `));
  if (unknownFlag !== undefined) return `web-quality has no flag "${unknownFlag}"`;
  const unknownCheck = options.find((word) => !word.startsWith("--") && !isPlaceholder(word) && !webQualityChecks.includes(word));
  return unknownCheck === undefined ? null : `web-quality has no check "${unknownCheck}"`;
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
    ["gitleaks git", '"gitleaks" is not one of our command lines'],
  ])("refuses a command that does not exist: %s", (command, problem) => {
    expect(commandProblem(command)).toBe(problem);
  });
});

describe("applies-when", () => {
  test("names `always` or a fact the published detector knows", () => {
    const detector = readFileSync(join(MODULES, "ai-engineering/src/commands/detect-facts.ts"), "utf8");
    const unknown = rules.map((rule) => rule["applies-when"]).filter((fact) => fact !== "always" && !detector.includes(`"${fact}"`));
    expect(unknown).toEqual([]);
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
