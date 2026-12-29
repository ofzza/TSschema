# Session state

## Next session: start here

Segment 12 (showroom beta.7, feature order and review) done and committed. No segment in progress; next step: pick the next item from
`PLAN.md` › Future segments, Known open issues, or the Segment 12 open point (`npm audit`).

## Open questions

None.

## Waiting on me

Nothing.

## Running

Nothing.

## History

- 2026-11-04: Workflow files created; specification and plan compiled from README / AGENTS / CONTRIBUTE / PUBLISH, with the codegen enums need
  (decisions Q1-Q4) added as SPEC section 3 / PLAN Segment 4. Branch `feature/codegen-enums` created off `rebase/workflow`.
- 2026-11-04: Specification and plan approved ("Approve both"). Budget set to "Small"; `AGENTS.md`'s "never" rules recorded as HARD RULES ("All
  of them are hard rules"; the 10 process rules confirmed: "Yes, these 10").
- 2026-11-04: Segment 4 (codegen enums) implemented; deviations in `PLAN.md` › Segment 4 › Implementation notes.
- 2026-11-04: Segment 4 checkpoint approved ("Approve and commit").
- 2026-11-04: Released `0.1.0-alpha.6` to NPM (dist-tags `alpha` and `latest`), version bump committed on `develop`.
- 2026-11-04: Fast path: review of `AGENTS.md`, `README.md`, `CONTRIBUTE.md` for obsolete, wrong and duplicated content; fixes applied. SPEC
  HARD RULE 2 changed on explicit request ("Change it as written"): the gone `_legacy.gitignore/` example and clause dropped.
- 2026-11-15: Showroom proposals (14) answered "Accept all recs"; recorded as `PLAN.md` › Segment 5 decisions.
- 2026-11-15: Fast path: documented `showroom` / `ci:showroom`, `showroom.json`, the Pages workflow and `/showroom/` in AGENTS.md, README and
  CONTRIBUTE.md.
- 2026-11-15: Segment 5 spike run (go-ahead "Go ahead"): every premise held; results and draft steps written into `PLAN.md` › Segment 5.
- 2026-11-15: Segment 5 approved ("Approve").
- 2026-11-15: Segment 5 implemented; checkpoint approved ("Apply, then commit"), hidden code panes and empty wrapper-only showcases accepted as is.
- 2026-11-16: Segment 6 (showroom 0.1.0-alpha.2) planned and approved ("Approve"; "view=source"; "Usage sections + links").
- 2026-11-16: Segment 6 implemented; checkpoint approved ("Approve and commit").
- 2026-11-16: Fast path: npm and GitHub links dropped from the showroom navigation, on review.
- 2026-11-16: Fast path: Publishing dropped from the showroom navigation, and `PUBLISH.md` from its pages ("Not a page any more").
- 2026-11-16: Released `0.1.0-alpha.7` to NPM (dist-tags `alpha` and `latest`), version bump committed and tagged `v0.1.0-alpha.7`.
- 2026-11-16: Fast path: showroom links fixed to the case-sensitive `ofzza.github.io/TSschema/` (the lowercase path 404s).
- 2026-11-17: Two roadmap ideas added to `SPEC.md` § 4 (with two pitfalls), `PLAN.md` › Future segments and the README Roadmap: JSON schema
  versions, and loading from several files or URLs ("SPEC §4 + README + PLAN"; "Yes, vendor vs 2020-12").
- 2026-11-18: Roadmap idea added first to `SPEC.md` § 4, `PLAN.md` › Future segments and the README Roadmap: `properties` without
  `type: 'object'` ("SPEC §4 + README + PLAN"; "Leave it open").
- 2026-11-18: Segment 7 (showroom 0.1.0-alpha.3) planned and approved ("Approve as Segment 7"; "--trust in both scripts"; "Split
  build / deploy"; "Usage schema + res/schema.json").
- 2026-11-18: Stop and report: a probe file was written to `src/` (Working files) and deleted; resumed ("Pleae resume").
- 2026-11-18: Segment 7 implemented; notes in `PLAN.md` › Segment 7 › Implementation notes.
- 2026-11-18: Segment 7 checkpoint approved ("Approve and commit").
- 2026-11-18: Released `0.1.0-alpha.8` to NPM (dist-tags `alpha` and `latest`), version bump committed.
- 2026-12-25: Fast path (on request): `showroom` updated to 0.1.0-beta.3; `showroom.json`'s top-level `ignore` moved to `project.ignore`
  (now an error), self-reference re-checked; checkpoint approved ("Approve and commit").
- 2026-12-28: Scope of JSON schema versions discussed: lenient superset of drafts 4 to 2020-12, no version detection; "Just Tier 1 for now".
- 2026-12-28: Stop and report: a `.workflow/` working file was formatted with plain Prettier, skipping the agent-facing procedure; resumed ("Resume").
- 2026-12-28: Segment 8 choices answered: "Q5 (b) ... accept recommendations for rest"; Segment 8 drafted, SPEC § 4 updated.
- 2026-12-28: Segment 8 approved ("Approve"); files renamed `JSONSchema.ts` ("JSONSchema.ts (Recommended)").
- 2026-12-28: Segment 8 implemented; notes in `PLAN.md` › Segment 8 › Implementation notes.
- 2026-12-28: Segment 8 checkpoint approved ("Approve and commit").
- 2026-12-28: Released `0.1.0-beta.1` to NPM from `develop` ("Continue anyway"; "0.1.0-beta.1"; dist-tags `beta` and `latest`, "beta +
  latest").
- 2026-12-28: OpenAPI compatibility added to `SPEC.md` § 4 (Tiers 1-3, with two pitfalls), the README Roadmap and `PLAN.md` ("save this as a
  roadmap item"); Segment 9 (Tiers 1 and 2) drafted.
- 2026-12-28: Segment 9 choices answered: "Accept all (Recommended)" (Q1-Q12).
- 2026-12-28: `SPEC.md` § 4 › OpenAPI compatibility and Segment 9 approved ("Approve both"), on `develop`.
- 2026-12-28: Stop and report: a probe file was copied into `src/__probe.ts` (Working files) and deleted; resumed ("Delete it, resume").
- 2026-12-28: Reflect constraint widened for OpenAPI documents ("Widen constraint (Rec.)"); recorded in `PLAN.md` › Segment 9 › Decisions.
- 2026-12-28: Segment 9 implemented; notes in `PLAN.md` › Segment 9 › Implementation notes.
- 2026-12-28: Segment 9 checkpoint approved ("Commit and push").
- 2026-12-28: Properties without `type: 'object'` read as a model, only when `type` is absent ("As a model (Recommended)"); Segment 10 drafted
  ("Draft Segment 10 (Recommended)"), `SPEC.md` § 4 updated.
- 2026-12-28: Segment 10 choices answered: Q3, Q4 as recommended; Q1, Q2 as recommended ("I agree with both").
- 2026-12-28: Stop and report: `.workflow/STATE.md` was formatted with Prettier without keeping a copy first (agent-facing procedure); text
  unchanged; resumed ("resume").
- 2026-12-29: Segment 10 approved ("Approve").
- 2026-12-29: Stop and report: throwaway pre-format copies written to `.workflow/.temp/scratch/` (and earlier `.workflow/.temp/scratch-fmt/`)
  instead of the harness scratch directory (Working files); deleted and resumed ("Delete and resume").
- 2026-12-29: Segment 10 implemented; notes in `PLAN.md` › Segment 10 › Implementation notes.
- 2026-12-29: Segment 10 checkpoint approved ("Approve and commit").
- 2026-12-29: Released `0.1.0-beta.2` to NPM from `develop` ("Continue anyway"; "0.1.0-beta.2 (Recommended)"; dist-tags `beta` and `latest`).
- 2026-12-29: `json-schema-to-ts` discussed: kept as a reference point for tests only, comparing tests a TODO in `PLAN.md` › Future segments
  ("a good reference point for out tests and nothing more then").
- 2026-12-29: Value validation approach agreed ("I agree with everythign stated"): own validator over the facets, only parsed keywords, an
  adapter for existing validators; later keyword support includes its validation. Recorded in `SPEC.md` § 4.
- 2026-12-29: `SPEC.md` § 4 / § 5 and `PLAN.md` › Future segments changes approved ("Approve and commit (Recommended)"); planning of value
  validation as Segment 11 started ("Plan Segment 11 (Recommended)").
- 2026-12-29: Segment 11 choices answered: Q1-Q6, Q8 "Yes, accept all" (Q1 after a clarification); Q7 "No suite for now, but lets record
  adding the `official JSON-Schema-Test-Suite` as a roadmap item" (`SPEC.md` § 4). Segment 11 drafted.
- 2026-12-29: Segment 11 approved ("Approve and commit (Recommended)").
- 2026-12-29: Segment 11 implemented ("Proceed"); notes in `PLAN.md` › Segment 11 › Implementation notes.
- 2026-12-29: Segment 12 requested (showroom upgrade, feature order "Code generation, Type inference, Runtime reflection, Runtime
  validation", showroom review); answered "Commit Seg. 11 first (Recommended)", "Own ## section (Recommended)", "Reorder sections too
  (Recommended)", "List findings first (Recommended)".
- 2026-12-29: Segment 11 checkpoint approved ("Approve and commit").
- 2026-12-29: Segment 12 drafted; choices answered: Q1 "Add validation (Recommended)", Q2 "Only what's left (Recommended)", Q3 "Rename
  to \"Code generation\""; approved ("Approve and commit plan").
- 2026-12-29: Stop and report: the Playwright MCP server wrote a page snapshot and a console log to `~/.cache/playwright-mcp/` (Working
  files); resumed, Playwright allowed to write there ("Resume, I am fine with playwright writing to ~/.cache").
- 2026-12-29: Segment 12 showroom review run: 9 findings, "Accept all (Recommended)"; outcomes in `PLAN.md` › Segment 12 › Review findings.
- 2026-12-29: Segment 12 implemented.
- 2026-12-29: Segment 12 checkpoint "Discuss": navigation widened to `360px`; then put on hold until the user releases a `showroom` fixing the navigation at narrow widths.
- 2026-12-29: `showroom` 0.1.0-beta.7 released by the user; Segment 12 upgraded to it, back at its checkpoint.
- 2026-12-29: Segment 12 approved: "Approve and commit".
- 2026-12-29: Release 0.1.0-beta.3 started (version "0.1.0-beta.3 (Recommended)", notes "Use as drafted", "Yes, all steps"): `develop` pushed,
  tagged `v0.1.0-beta.3`, PR #17 merged by rebase, which rewrote the commits on `master`; stopped and reported before publishing.
- 2026-12-29: Stop resolved: the user chose "Force-push develop to master (Recommended)"; `master` force-pushed back to `d434804` (`develop`).
- 2026-12-29: 0.1.0-beta.3 published to npm (`--tag beta`, then `latest`; with `--ignore-scripts` after a passing dry run, the user's choice
  "(b)"), GitHub pre-release `v0.1.0-beta.3` created, showroom deployed from `master`, smoke test of the published package passed.
- 2026-12-29: Fast path ("Yes, fast path (Recommended)"): `PUBLISH.md` › step 2 now fast-forwards `master` to `develop`, never "Rebase and merge".
