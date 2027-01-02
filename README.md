# Arcasiles Engineering Rules

The base rule set of the Arcasiles engineering platform, as data. Each rule says what it asks for,
where that comes from, when it applies, whether it stops a change, and which command checks it.
The package holds no code that runs.

## Use it

```ts
import release from "@arcasiles/engineering-rules" with { type: "json" };

const rule = release.rules.find(({ id }) => id === "web.contrast-minimum");
```

The same JSON is attached to each GitHub release as `engineering-rules-<version>.json`, for tools
that do not use npm. Its JSON Schema is `@arcasiles/engineering-rules/schema`.

## What a rule looks like

```yaml
id: web.contrast-minimum
statement: Text and images of text have a contrast ratio of at least 4.5:1 (3:1 for large text).
level: blocking
since: 1.0.0
source:
  - WCAG 2.2 SC 1.4.3
  - EN 301 549 V3.2.1 clause 9.1.4.3
applies-when: project.has-web-ui
checked-by: web-quality measure <url> --checks contrast
fixes-by-itself: proposes the nearest declared token that passes
owner: accessibility
axe-rules: [color-contrast]
```

| Field | Meaning |
|---|---|
| `id` | The area and the name. It is also the id of the check, and it never changes |
| `statement` | What the rule asks for, in one sentence of our own |
| `level` | `blocking` stops the change. `advisory` reports and stops no change |
| `since` | The version the rule arrived in |
| `source` | The clause of a registered source, with its version, or `house rule:` and its reason |
| `applies-when` | `always`, a fact that `ai-eng detect` prints, or `project.wants-iso-27001`, declared by a project that wants ISO 27001 rules |
| `not-needed-when` | When the rule does not apply to a site or project, in a few words; `never` when every one needs it |
| `decided-by` | Who can decide whether a rule that cites a law or an ISO 27001 control, or names `kinds`, is kept: `command` on facts, `agent` on code and texts, or `person` on facts outside the code and signatures |
| `kinds` | The kinds of project a delivery rule covers: `website`, `app`, `package`, `tool` |
| `holds-release` | `true` when a release does not go out while the rule is not kept |
| `applies-from` | The ISO date when a law's duty starts to apply, followed by what it covers when the law sets more than one |
| `checked-by` | The published command that checks the rule, or `null` while there is none |
| `unchecked-because` | Only when `checked-by` is `null`: what is missing, or who judges the rule meanwhile |
| `fixes-by-itself` | The repair the platform is designed to offer, or `null`. It does not say a release already offers it |
| `owner` | The discipline that decides changes to the rule |
| `axe-rules` | The axe-core rules that cover the same ground |
| `ahead-of-legal-baseline` | `true` when the rule asks for more than EN 301 549 V3.2.1, which maps to WCAG 2.1 |

`<url>` and `<file>` in a command stand for the project's own values.

A rule that cites a law names its article in `source`, says who can decide it in `decided-by`, and
gives the dates its duty applies from in `applies-from`.

A rule that cites an ISO 27001:2022 control number keeps our own wording from a point of the Annex of
Commission Implementing Regulation (EU) 2024/2690, cites that point and the control number from ENISA's
Technical Implementation Guidance mapping table v1.2, and names ENISA. It says who decides it in
`decided-by`, and its sources state that they cover the software part only. A new such rule applies
only where a project says it wants ISO 27001, by declaring `[facts] "project.wants-iso-27001" = true`
in `.ai-engineering/config.toml`. An existing rule that already answers a control keeps its own
`applies-when` and adds the control number as a source.

## The delivery standard

The rules with `kinds` say what a website, an app, a package and a tool need to be delivered well.
Each says in `decided-by` whether a command can check it, and in `checked-by` which published one
does. None has one yet. The website rules under `web.*` stay the detail for a website.

What the standard may stop:

- A written rule guides and never stops a change.
- A failed check holds the merge.
- A release does not go out while a rule with `holds-release` is not kept: its notes, its tests on
  the released commit, its way back and its check after release. A project may set one aside with an
  exception that gives a reason and an end date.

## Blocking rules have a command

A blocking rule always names a command that exists. The tests ask the published `ai-engineering` and
`@arcasiles/web-quality` packages for their own help and look each command up there. A rule whose
check is still planned stays advisory, however important it is, and says so in `unchecked-because`.

## Versions

Versions follow [SemVer 2.0.0](https://semver.org/spec/v2.0.0.html), applied to which projects pass
and which fail. A patch never changes that for any project.

| Change | Version | Why |
|---|---|---|
| A new blocking rule, or an advisory rule made blocking | major | It can turn a green project red |
| A rule removed, or a field removed or renamed | major | Something that reads the rule stops working |
| A new advisory rule, or a new optional field | minor | It stops no change |
| `holds-release` added to a rule that a published command already checks | major | It can stop a release that passed |
| A fix to a blocking rule's detection that can make a passing project fail | major | It can turn a green project red, even when the new result is the right one |
| A fix to a blocking rule's detection that only lets more projects pass, or a blocking rule made advisory | minor | Results change, and no green project turns red |
| Any other fix to a rule's command, wording or source | patch | Every project that passed still passes, and every one that failed still fails |

A fix to detection means a change to what `checked-by` runs. Nothing an advisory rule reports makes a
project fail, so fixing its detection is a patch. When it is not clear whether a fix can turn a green
project red, it is a major change.

Every major version has a `### Migration` part in its `CHANGELOG.md` section. It is written by hand
and says which projects can start to fail and what to change. Version 1.0.0 has none, because there is
nothing to migrate from.

How a rule changes over time:

1. **It starts as advisory** and reports for at least two minor releases. Version 1.0.0 is the one
   exception: its blocking rules are those a published command could already fail.
2. **It becomes blocking** when fewer than 5% of its findings are false and at least 80% of its fixes
   are accepted across our projects. That is a major release.
3. **It is retired** when its source is withdrawn or another rule covers it: marked in a minor
   release, removed in the next major one.

## Sources

`data/sources.yaml` registers every standard, law or tool a rule may cite, with the version it was read at.
Rules point at a clause and never copy it. A standard's own text belongs to its publisher, so read it
there. A source may carry a `scope` that narrows what citations of it cover; the two ISO 27001 sources
state that they cover the software part only.

## Change a rule

```bash
bun install
bun run check      # types, lint, build and tests
bun run changelog  # prints this version's section for CHANGELOG.md
```

Edit `data/rules.yaml`. The schema and the tests refuse a record with no source, a source with no
version, a blocking rule with no real command, and wording that reads like a quoted standard. That
last test looks for the marks of normative prose, so a reviewer still compares the sentence with its
source.

To release, change `version` in `package.json`, regenerate the changelog section, add its migration
part if the version is major, merge, and push the tag `v<version>`. The release workflow publishes to
npm with provenance, and creates a GitHub release with the JSON and that changelog section.

## Licence

- **Data**, which is everything except the rule text: [Apache-2.0](LICENSE).
- **Rule text**, which is the `statement`, `fixes-by-itself` and `unchecked-because` fields:
  [CC-BY-4.0](LICENSE-TEXT). Credit "Arcasiles Engineering Rules, Arcasiles Group" and link to this
  repository.

Each data file carries a header that says which licence covers it.
