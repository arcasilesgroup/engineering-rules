# Changelog

Generated from the rule records with `bun run changelog`. What each kind of change does to the
version is in the README, under Versions.

## 1.6.0

### New advisory rules (11)

- `release.own-version`: A project numbers each release with its own version, not that of the code it is built on.
- `release.commit-form`: Every commit on the main branch follows one written form.
- `release.notes`: A release publishes written notes, with one for each change people notice.
- `release.tested-commit`: A release is tested, then released from the same commit.
- `release.files-never-replaced`: A published file is never replaced; a repair is published as a new version.
- `release.way-back`: A release has a written way back to the version before, tried once, with the data where there is any.
- `release.live-check`: Right after each release, a check proves that what people get works.
- `quality.urgent-fault`: A fault is urgent only when it stops a person, touches security or privacy, or holds a release.
- `quality.flaky-tests`: A test that fails sometimes has a named owner, and no retry hides its failure.
- `build.check-time`: Checks have a time limit, cancel older runs and run once per change; a private project names its monthly GitHub ceiling.
- `supply-chain.package-wait`: A new version of a package waits three days before the project takes it.

### Changed

- `quality.test-first` also says that a fault is reproduced first, that its repair brings a test that
  fails without it, and that its commit names the report.
- `release.vulnerability-disclosure` also asks for one named place to report any fault.
- `supply-chain.ci-hardening` says that the pin is a commit hash.
- Each of the three, and each new rule, names in `kinds` the projects it covers and in
  `decided-by` whether a command can check it. Four new rules carry `holds-release`.

## 1.5.0

### New advisory rules (2)

- `privacy.retention-periods`: A privacy text says how long each kind of personal data is kept, or the criteria that set that period.
- `privacy.true-providers-and-places`: What a privacy text says about providers and the places data goes is true of the running system.

### Changed

- `privacy.processing-record` and `privacy.data-changes` say what holds from 18 January 2027, when
  Regulation (EU) 2026/2835 replaces GDPR Article 30(5): an organisation under 1,000 people needs the
  record only for a use likely to be high risk, or a core activity that needs a data protection
  officer, and only for that use. Until then the exemption stops at 250 people and rarely applies.

## 1.4.0

### New advisory rules (12)

- `web.search-visible`: A public page carries its title, description, canonical link, language, share picture and structured data; robots.txt, a full sitemap and a real 404 answer.
- `web.ai-answers`: A public site publishes llms.txt, allows answer crawlers, and keeps its main text readable without scripts.
- `web.agent-surface`: A site with a tool, API or MCP server follows the ten rules of axi.md, and its own contract test proves it.
- `web.security-headers`: Every response carries HSTS, a content security policy, nosniff, a referrer policy and a permissions policy.
- `web.privacy-text`: Every page links a privacy text that names the site, its owner, each provider, what is kept and how long, and what the site really does.
- `web.cookie-choice`: Nothing optional is stored in a visitor's browser and nothing from another company loads before the visitor agrees; refusing is as easy as accepting.
- `web.cookie-banner`: A cookie banner shows Accept all, Only necessary and Configure on its first screen, with the first two the same size, colour and shape and nothing ticked.
- `web.cookie-page`: The cookie page lists every record the site keeps in the browser, with its owner, purpose and duration, matching what a browser finds.
- `web.backup-restore`: A site that keeps data keeps a daily copy in a second place, and one restore has been proven.
- `web.version-live`: The live site names the version it runs, and that version equals main.
- `web.checks-before-publish`: The project's tests run on every change to main before it is published.
- `web.written-steps`: The project's runbook names how to publish, go back, repair, and who is told.

## 1.3.0

### New advisory rules (5)

- `security.access-rights`: Each role, token and pipeline job gets only the access its work needs, and access no longer needed is removed.
- `security.privileged-access`: Administration access uses separate accounts with only the rights needed and a second sign-in factor.
- `security.audit-log`: The application logs sign-in, permission changes and privileged actions, and keeps the log safe from change and loss.
- `security.vulnerability-handling`: A reported or scanned security fault is recorded, given a severity, and fixed or accepted with a written reason before release.
- `release.change-control`: A change to the main branch is described in its request, passes the required checks, and an emergency change records why it skipped them.

## 1.2.0

### New advisory rules (13)

- `privacy.telemetry-secrets`: Monitoring never sends passwords, sign-in tokens, cookies, Authorization headers, form answers or request bodies.
- `privacy.query-secret-masking`: Passwords, tokens and signed passes in a query string are masked before a report leaves the site.
- `privacy.telemetry-addresses`: Error reports keep visitor IP addresses and query strings so failures stay diagnosable.
- `privacy.monitoring-notice`: A site sends no monitoring record until a processor contract is in force and its privacy text covers the site, data, purpose, recipients and retention.
- `privacy.monitoring-matches-notice`: Monitoring collects only what the site's privacy text describes; a site that says it collects nothing gets only uptime checks.
- `privacy.monitoring-retention`: Error and performance records expire within 30 days and analytics records within 12 months, as the privacy text states.
- `privacy.cookieless-analytics`: Analytics stores nothing in a visitor's browser unless the site first asks for consent, and cookieless sites keep no visitor profiles.
- `observability.error-reports`: Every live site sends its errors to Sentry, one project per site, and each report names its environment and version.
- `observability.performance-traces`: Every live site sends Sentry a performance trace for one visit in ten (sample rate 0.1).
- `observability.server-logs`: A site with a server sends its warnings and errors to Sentry logs, and keeps information lines with the host.
- `observability.uptime-checks`: Every live address is checked from outside the site at least every five minutes, and a failed check raises an alert.
- `observability.analytics`: Every live site counts page views and named events in PostHog, told apart by site address; no session recording, heatmap, survey or click capture.
- `observability.provider-setup`: Sites share the group's Sentry organisation and PostHog project in the EU, on free plans, with one Sentry project per site.

## 1.1.0

### New advisory rules (9)

- `privacy.promised-deletion`: Personal data is deleted when the period its privacy text promises has ended.
- `privacy.data-subject-rights`: People can see, correct, erase and object to their personal data, and are told how to ask.
- `privacy.providers-and-contracts`: Every provider that receives personal data is named and has a written processing contract.
- `privacy.transfers-outside-eu`: A transfer of personal data outside the EU has a legal basis.
- `privacy.breach-notification`: A personal data breach that may put people at risk is reported to the supervisory authority within 72 hours of becoming known.
- `privacy.processing-record`: A record of the personal data uses exists, names each purpose, and stays current.
- `privacy.impact-assessment`: A use of personal data that carries high risk is assessed before it starts, and the assessment is kept.
- `ai.prohibited-uses`: No AI system is used for a banned practice, including realistic intimate images without consent and child sexual abuse material.
- `ai.literacy`: Staff and others who run AI for the organisation get training or guidance that fits their work and the system's risks.

## 1.0.0

### New blocking rules (11)

- `integrity.no-hook-bypass`: No git hook and no check is skipped, by a flag, an environment variable or a moved hooks path.
- `integrity.no-suppression`: A linter or type checker finding is fixed, not silenced with a comment or a setting.
- `secrets.none-in-files`: No password, key or token is stored in a file of the repository.
- `web.contrast-minimum`: Text and images of text have a contrast ratio of at least 4.5:1 (3:1 for large text).
- `web.reflow`: A page 320 pixels wide shows its content without sideways scrolling.
- `web.text-spacing`: A reader can widen the spacing of lines, words and letters without losing text.
- `web.target-size-minimum`: A control measures 24 by 24 pixels or more, or has that much room around it.
- `web.text-alternatives`: An image that carries meaning has a text alternative, and a decorative one is hidden from assistive technology.
- `web.accessible-name`: Every control tells assistive technology its name and what it is.
- `web.page-language`: Each page declares the language it is written in.
- `web.accessibility-rendered`: The rendered page has no violation of an axe-core rule for level A or AA, at any measured width.

### New advisory rules (68)

- `platform.never-write-to-a-project`: The orchestrator changes a project only through a worker's isolated copy and a pull request.
- `platform.merge-only-with-a-person`: A change is merged on a person's word, given for that change or as a standing approval.
- `platform.never-delete-unlanded-work`: A working copy whose changes have not been merged is never deleted.
- `platform.workers-never-address-the-person`: Workers report to the orchestrator, and only the orchestrator writes to the person.
- `platform.report-results-as-they-are`: A failed, skipped or empty check is reported as what it is and never as a pass.
- `voice.outcome-first`: The first line of a message says what finished, what is waiting or what stopped.
- `voice.one-decision`: A message asks for one decision at most and ends with the exact replies it accepts.
- `voice.full-links`: A message that mentions a pull request carries its full https address.
- `voice.max-eight-lines`: A message has eight lines at most; the detail lives behind its link.
- `voice.no-banned-words`: A message has no emoji, no praise, no filler and no internal vocabulary.
- `security.secrets`: Credentials and personal data stay out of logs, test fixtures and prompts as well as source files.
- `privacy.no-machine-paths`: No file names a home folder or another path that exists on one machine only.
- `privacy.no-personal-data-in-files`: No real email address, bank account or phone number is written in a file outside the allowed test domains.
- `privacy.data-changes`: A change to stored, logged or tracked personal data updates the data inventory in the same pull request.
- `build.warnings-as-errors`: The build fails on a compiler, linter or type checker warning.
- `build.settings-protected`: An agent does not weaken a compiler, linter or build setting.
- `architecture.dependency-rules`: Code depends only on the layers its project declares it may depend on.
- `quality.tests`: The tests pass, changed lines are covered to the project's floor and no assertion is weakened.
- `quality.static-analysis`: Static analysis of the source reports no error.
- `quality.test-first`: A change to tested source code adds or changes a test.
- `style.no-generic-names`: A name says what the value is for; placeholders such as data, temp and helper are refused.
- `style.boolean-prefix`: A boolean starts with is, has, can or should, and a limit starts with min or max.
- `style.positive-conditions`: A condition with two branches tests the positive case.
- `style.max-nesting`: Control flow stays flat, with early returns in place of nested blocks.
- `style.function-size`: A function is short enough to do one job.
- `style.no-dead-code`: Code, exports and dependencies that nothing uses are removed.
- `style.no-duplication`: The same logic is written once.
- `supply-chain.dependencies`: No dependency has a known high or critical vulnerability without a recorded reason it does not apply.
- `supply-chain.ci-hardening`: Workflows pin each action to a commit, ask for the fewest permissions and pass the workflow linters.
- `release.sbom-provenance`: A release ships a bill of materials and a signed statement of how it was built.
- `release.vulnerability-disclosure`: A project says how to report a vulnerability and which versions still receive fixes.
- `release.evidence-pack`: A release keeps its commits, approvals, check results and bill of materials in one signed archive.
- `pqc.crypto-hygiene`: Code uses no broken cipher or hash and pins no curve that switches hybrid key exchange off.
- `pqc.cbom`: A project lists the cryptography it uses, and none of it is classified as broken.
- `pqc.hybrid-tls`: A declared endpoint negotiates TLS 1.3 with a hybrid post-quantum key exchange.
- `pqc.regulatory-profile`: A regulated release matches its cryptography list against the post-quantum profile it declares.
- `api.openapi-lint`: Each HTTP interface is described by an OpenAPI document that passes its linter.
- `api.contract-tests`: A test proves the running service answers as its OpenAPI document says.
- `api.authorisation-tests`: A new endpoint comes with a test that a caller without the right permission is refused.
- `data.migration-safety`: A database migration does not lock or drop what the running version still uses.
- `data.schema-changes`: A change to a database schema is detected and shown in the pull request.
- `infra.code-checks`: Infrastructure code is formatted, valid and free of the misconfigurations its standard tool knows.
- `infra.container-checks`: A container file passes its linter and its misconfiguration scan.
- `docs.generated-reference`: Reference documentation is generated from the code it describes.
- `docs.markdown-lint`: Markdown files pass the project's Markdown linter.
- `docs.links`: Every link in the documentation resolves.
- `docs.decision-records`: A pull request that makes an architecture decision records it and the reason.
- `docs.readme-and-runbook`: Anything that is deployed has a README and a runbook.
- `web.focus-visible`: A person who uses the keyboard can see which control has the focus.
- `web.reduced-motion`: Animation stops or softens when the reader's system asks for reduced motion.
- `web.landmarks`: A page marks its main regions and has one top-level heading.
- `web.accessibility-lint`: Markup passes the accessibility linter of its framework.
- `web.accessibility-manual`: A person checks what no tool can, such as a screen reader journey and the quality of a text alternative.
- `web.accessibility-statement`: A public site publishes an accessibility statement that a named person signed.
- `web.design-tokens-source`: A colour, size, space or duration in the source comes from the project's design tokens.
- `web.design-tokens-rendered`: Every colour painted on the page is one the design tokens declare.
- `web.layout-stability`: Content does not move while the page loads.
- `ai.declaration`: A product with AI features declares its role, its risk class and what it is for.
- `ai.transparency`: People are told when they talk to an AI system, and generated media is marked as generated.
- `ai.evals`: A change to a prompt, a model or a tool definition runs the evaluation set.
- `ai.technical-file`: A high-risk AI system keeps its technical documentation current with each release.
- `ai.logging`: A high-risk AI system logs its events, and a person can stop or override it.
- `agents.provenance`: A commit an agent helped to write names the agent and the model in an Assisted-by trailer.
- `agents.tool-mediation`: Text an agent did not write never becomes a command, and each tool call is checked against that tool's schema.
- `conformance.traceability`: Each blocking requirement has a test, and each test, changed file and public command belongs to a requirement.
- `conformance.decisions`: No change contradicts a recorded design decision.
- `conformance.drift`: The design document and the code describe the same commands, schemas and rules.
- `observability.gate-telemetry`: Each pipeline stage emits one span, and each class of check emits one duration metric.
