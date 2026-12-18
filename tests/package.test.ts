// What a consumer gets: the packed tarball, installed and imported, with both licences.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, readRelease } from "../scripts/build.ts";

const PACKAGE = "@arcasiles/engineering-rules";
const COPYRIGHT = "SPDX-FileCopyrightText: 2026 Arcasiles Group";
const consumer = mkdtempSync(join(tmpdir(), "engineering-rules-"));
const installed = join(consumer, "node_modules", PACKAGE);

function run(command: string[], cwd: string): string {
  const result = Bun.spawnSync(command, { cwd });
  if (result.exitCode !== 0) throw new Error(`${command.join(" ")}\n${result.stdout.toString()}${result.stderr.toString()}`);
  return result.stdout.toString();
}

const files: string[] = [];

beforeAll(() => {
  // `bun pm pack` runs prepack, so the JSON inside is built from these records.
  run([process.execPath, "pm", "pack", "--destination", consumer], ROOT);
  const tarball = `arcasiles-engineering-rules-${readRelease().version}.tgz`;
  files.push(...run(["tar", "-tzf", tarball], consumer).trim().split("\n").toSorted());
  mkdirSync(installed, { recursive: true });
  run(["tar", "-xzf", tarball, "-C", installed, "--strip-components", "1"], consumer);
});

afterAll(() => rmSync(consumer, { recursive: true, force: true }));

describe("the package", () => {
  test("carries the data, its schema, its types and both licences, and nothing that runs", () => {
    expect(files).toEqual([
      "package/CHANGELOG.md",
      "package/LICENSE",
      "package/LICENSE-TEXT",
      "package/README.md",
      "package/dist/engineering-rules.json",
      "package/index.d.ts",
      "package/package.json",
      "package/schema/rules.schema.json",
    ]);
  });

  test("is importable by name from Node, and is the release the records describe", () => {
    const script = `import release from "${PACKAGE}" with { type: "json" }; process.stdout.write(JSON.stringify(release));`;
    expect(JSON.parse(run(["node", "--input-type=module", "-e", script], consumer))).toEqual(readRelease());
  });

  test("gives a TypeScript consumer the type of a rule", () => {
    writeFileSync(
      join(consumer, "consumer.ts"),
      `import release, { type Rule } from "${PACKAGE}" with { type: "json" };\nexport const commands: (string | null)[] = release.rules.map((rule: Rule) => rule["checked-by"]);\n`,
    );
    const tsc = join(ROOT, "node_modules/typescript/bin/tsc");
    run(["node", tsc, "--noEmit", "--strict", "--module", "esnext", "--moduleResolution", "bundler", "consumer.ts"], consumer);
  });
});

describe("the licences", () => {
  test("are two files with the two texts", () => {
    expect(readFileSync(join(ROOT, "LICENSE"), "utf8")).toContain("Apache License");
    expect(readFileSync(join(ROOT, "LICENSE-TEXT"), "utf8")).toStartWith("Attribution 4.0 International");
  });

  test.each([
    ["data/rules.yaml", "Apache-2.0 AND CC-BY-4.0"],
    ["data/sources.yaml", "Apache-2.0"],
    ["schema/rules.schema.json", "Apache-2.0"],
    ["index.d.ts", "Apache-2.0"],
  ])("%s opens with its header", (path, license) => {
    const header = readFileSync(join(ROOT, path), "utf8").split("\n").slice(0, 3).join("\n");
    expect(header).toContain(COPYRIGHT);
    expect(header).toMatch(new RegExp(`SPDX-License-Identifier: ${license}["\\n]`));
  });

  test("the published JSON opens with both", () => {
    const [firstKey, license] = Object.entries(JSON.parse(readFileSync(join(installed, "dist/engineering-rules.json"), "utf8")) as object)[0] ?? [];
    expect(firstKey).toBe("license");
    expect(license).toMatchObject({ data: "Apache-2.0", text: "CC-BY-4.0" });
  });
});
