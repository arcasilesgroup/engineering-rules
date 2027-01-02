// SPDX-FileCopyrightText: 2026 Arcasiles Group
// SPDX-License-Identifier: Apache-2.0
//
// The shape of the published JSON. schema/rules.schema.json is the contract; README.md
// explains each field.

export interface Source {
  readonly cite: string;
  readonly version: string;
  readonly title: string;
  readonly url: string;
  readonly scope?: string;
}

export interface Rule {
  readonly id: string;
  readonly statement: string;
  readonly level: "blocking" | "advisory";
  readonly since: string;
  readonly source: readonly string[];
  readonly "applies-when": string;
  readonly "not-needed-when"?: string;
  readonly "decided-by"?: "command" | "agent" | "person";
  readonly "applies-from"?: readonly string[];
  readonly kinds?: readonly ("website" | "app" | "package" | "tool")[];
  readonly "holds-release"?: true;
  readonly "checked-by": string | null;
  readonly "unchecked-because"?: string;
  readonly "fixes-by-itself": string | null;
  readonly owner: string;
  readonly "axe-rules"?: readonly string[];
  readonly "ahead-of-legal-baseline"?: true;
}

export interface RulesRelease {
  readonly license: {
    readonly copyright: string;
    readonly data: "Apache-2.0";
    readonly text: "CC-BY-4.0";
    readonly "text-fields": readonly string[];
  };
  readonly name: "@arcasiles/engineering-rules";
  readonly version: string;
  readonly sources: readonly Source[];
  readonly rules: readonly Rule[];
}

declare const release: RulesRelease;
export default release;
