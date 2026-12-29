# Plan

How `SPEC.md` is built. Segments 1-3 record the work done before the workflow was adopted (from `README.md`, `AGENTS.md` and the git history), so
the plan describes the whole project; new work starts at Segment 4.

## Segment 1: Type inference (done, before the workflow)

Fulfils SPEC.md 2.1. Implemented in `src/schema/` (JSON schema base in `src/schema/JSONSchema/`, wrappers and `TSSchemaName` / `TSSchemaType`),
tested by type-only `*.test-d.ts` files and `src/schema/_showcase.test.ts`.

## Segment 2: Runtime reflection (done, before the workflow)

Fulfils SPEC.md 2.2. Implemented in `src/reflection/` (facets in `src/reflection/JSONSchema/`, reflections, property paths, type descriptors with
constraints, annotations), tested by runtime tests paired with type assertions.

## Segment 3: Code generation (done, before the workflow)

Fulfils SPEC.md 2.1 (2.3 until 2026-12-29; without section 3). Implemented in `src/codegen/` (`generateFiles`, `generate`, the `tsschema` CLI with `--mode`, `--models`,
`--check`, `--watch`, `--out-dir`, `--import-from`), with fixtures generated into `res/` by `npm run fixtures`.

## Segment 4: Codegen enums

Fulfils SPEC.md section 3, and takes its three enum pitfalls. Full analysis (approach and complications):
`/home/ofzza/.claude/plans/i-would-like-to-clever-ladybug.md`.

### Decisions (2026-11-04)

- An enum replaces the `--models` alias of its definition (one name, both a value and a type); rejected: namespacing (`Enums.X`), suffixing.
- `enums?: false | 'enum' | 'object'`; `object` emits `export const X = { … } as const; export type X = (typeof X)[keyof typeof X];`.
- Unusable enums are skipped (no output, the alias stays); rejected: mangling names, failing generation.
- Only `$defs` enums; rejected: synthesized names for inline enums.
- Re-exports are explicit (`export { A, B } from './<stem>.enums.js';`), never `export *`.

### Steps

1. Probe in a scratch `tsc --noEmit` file: enum ⇄ inferred literal union assignability (numeric and string enums), quoted member names,
   `export { X } from './x.enums.js'` next to `--models` output.
2. `src/codegen/index.ts`: collect enums with `reflect(json)` (definitions whose `typeDescriptor.kind === 'enum'`), apply the skip rules
   (reusing `_isIdentifier`, `_RESERVED_NAMES`, `_DECLARED_NAMES`), render `<stem>.enums.ts` in either form, add explicit named re-exports to the
   main file (`module` / `types`) or to `<stem>.models.ts` (`sidecar` with `--models`), and leave the enums' aliases out of `_renderModels`.
   New `enums` option and exported `TSSchemaCodegenEnums` type.
3. `src/codegen/cli.ts`: `--enums[=enum|object]`.
4. Fixtures: `res/enum.json` gains edge cases (numeric-looking names, duplicate names, non-identifier names, `null` member, unusable
   definition name, `oneOf` enum); `fixtures:*` scripts gain `--enums`; `npm run fixtures`.
5. Tests: `src/codegen/index.test.ts` and `cli.test.ts` (both forms, all modes, skips, re-exports, compile-time compatibility of generated enums
   with the inferred models).
6. Docs: `README.md` (Code generation, type-stripping caveat, string enum cast, record keys note), `src/_showcase.test.ts`, `AGENTS.md` (Layout,
   Commands, Gotchas, Exports), and the glossary in `CONTRIBUTE.md` if a term is introduced.
7. Verify: README samples per AGENTS.md, a generated `module` file run through `node` against `dist/`, `npm run ci`.

### Implementation notes (2026-11-04)

Steps 1-7 implemented. Deviations from and additions to the steps above:

- The CLI also accepts the form as a separate argument (`--enums object`), not only `--enums=object`: without that, `--enums object` was silently
  read as a bare `--enums` plus a file pattern `object`. Only `enum` / `object` are taken as the form.
- The enums file is generated whenever the option is on, as `export {};` when the schema has no generatable enums, so an earlier one never lingers
  out of date (`generate` never deletes files).
- The probe confirmed TS2452 for numeric member names (`"1"`, `"1.5"`, `"-1"`, but not `"Infinity"` / `"NaN"`, which are skipped anyway) and
  TS2300 for duplicates; enum names like `schema` do not clash with the generated module's local `const schema`.
- No glossary term added: "enum" is used in its JSON schema / TypeScript sense.

### Open points

None.

## Segment 5: Showroom documentation (done)

Goal: use `showroom` (`@ofzza/showroom`) to make the README samples live and checked in CI.

### Decisions (2026-11-15, "Accept all recs")

- README › Runtime reflection samples become `ts showcase` blocks, logging their results to the console panel.
- The shared `schema` becomes a resource (`ts showcase file=schema.ts`), which each showcase imports.
- The "This will fail at compile time" lines get a `// @ts-expect-error` above them, so CI checks that they really fail.
- `ci:showroom` (`showroom check --showcases`) replaces the manual "Verifying README samples" process for every sample that is a showcase.
- README › Type inference and "Schemas declared as const" samples become type-checked showcases.
- Code generation samples stay plain blocks (Node only, `nodenext`), and link real generated fixtures in `res/`. Optionally, add one showcase
  that reflects `res/sidecar/schema.json`.
- No separate tsconfig for showcases unless the spike shows one is needed.
- Rewrite the README's "See it in action" note to mention the live samples. Add the README showcase conventions to AGENTS.md, and `ci:showroom` to its
  triggers table.
- `showroom.json` adds `PUBLISH.md` as a documentation page (not `AGENTS.md`).
- `package.json` `homepage` stays the GitHub URL.
- (2026-11-15, while implementing) Values and types from earlier samples are re-declared in a short preamble per showcase ("Short preamble"),
  not shared through more resources.

### Spike results (2026-11-15)

Tried in a throwaway host repository: 6 `ts` showcases converted from the README (reflection, a type descriptor walk, type inference, a
sidecar-typed fixture), plus a copy-host whose `package.json` is this package's own.

- Importing `@ofzza/tsschema` by name works from the repository root: it resolves through `exports` to `dist/`, at bundling and in the type
  check. Without `dist/` every showcase fails ("Can't resolve"), so `ci:build` must keep running before `ci:showroom`, and `npm run showroom`
  needs a build first.
- Type checking uses the root `tsconfig.json` as is, so no separate tsconfig is needed. A type error and an unused `@ts-expect-error` (TS2578)
  both fail the check, reported at their line in the Markdown.
- The `ts showcase file=schema.ts` resource works as `import { schema } from './schema.js'`, so the shared block must `export` its `schema` and
  `Schema`. Importing `res/sidecar/schema.json` works too, typed by its sidecar.
- Run in a browser, each showcase logged exactly what was expected. Logging a recursive descriptor (`Person`) is safe: its lazy `target` shows as
  `"[Circular]"`. `undefined` values show as `"[undefined]"`, so log focused values rather than whole descriptors.
- `showroom check --showcases` took about 1.4 s for the 6 showcases.

### Steps

1. README `# Usage`: turn the shared schema block into a `ts showcase file=schema.ts` resource, exporting `schema` and `Schema`.
2. README › Runtime reflection: make each sample a `ts showcase` block that imports what it uses (from `@ofzza/tsschema` and `./schema.js`),
   with a `// @ts-expect-error` above each "This will fail at compile time" line, and `console.log`s of the values its comments name.
3. README › Type inference and › Schemas declared as const: the same, type checked, each logging a small value typed by the inferred type.
4. README › Code generation: keep the `tsschema` / `people.json` samples as plain blocks, and link the generated fixtures in `res/sidecar/` and
   `res/module/`. Optionally, add one showcase reflecting `res/sidecar/schema.json`.
5. README: rewrite the "See it in action" note (live samples in the showroom, `src/_showcase.test.ts` for the asserted walk-through).
6. `showroom.json`: add `PUBLISH.md` to `documentation`.
7. AGENTS.md: in › Verifying README samples, replace the manual process with `ci:showroom` for showcase samples, keeping it for the plain
   ones (the `people.json` example); add the README showcase conventions (marker, the `@ts-expect-error` idiom, imports, build first); add a
   triggers table row (a README sample change → `npm run ci:showroom`); keep `src/_showcase.test.ts` in step with the showcases.
8. Check: `npm run ci` green, a sanity break of one showcase fails it, and a look at `npm run showroom`.

### Implementation notes (2026-11-15)

- Steps 1-7 done; the optional `res/sidecar/schema.json` showcase (step 4) was left out, keeping the README on its own schema. 14 showcases,
  `npm run ci` green; breaking a "will work" line and un-breaking a "will fail" line each fail `ci:showroom` at the right README line.
- Seen in `npm run showroom`: every showcase logs the expected values, but the showroom starts every code pane hidden, so a sample shows only its
  (unlabelled) console output until its code button is clicked, and the 5 wrapper-only samples (no logs) show as empty boxes. Raised at the checkpoint: both
  accepted as is ("Accept as is for now. Showroom will be updated with options to control how the showcase is presented"; "Keep as empty boxes").

### Open points

- [x] Spike: does a `ts showcase` importing `@ofzza/tsschema` type check under the root tsconfig, do the `schema.ts` resource import and
      `@ts-expect-error` work, and how long does `ci:showroom` take. Resolved by the spike (2026-11-15), see Spike results.

## Segment 6: Showroom 0.1.0-alpha.2 (done)

Goal: update `@ofzza/showroom` to `0.1.0-alpha.2`, and use its new features in the documentation.

### Decisions (2026-11-16)

- Its `ts` showcases show their code, then their console, by default (`source,console`), with type check status marks: this resolves Segment 5's
  hidden code panes, with no change to the logging showcases.
- The 5 wrapper-only type samples get `view=source` ("view=source"): an ordinary code block, still built and type checked, with no empty console.
- `showroom.json` gets a `navigation` ("Usage sections + links"): the home page, a Usage group of the README's three Usage sections, Development,
  Contributing and License. The npm and GitHub links and Publishing
  it also had were dropped on review (2026-11-16, "We don't need npm and github links in the main menu"; "We also don't need Publishing"), and
  `PUBLISH.md` is no longer a showroom page ("Not a page any more"), reversing Segment 5's decision on it: its links open it in the code sidebar.
- Not used: `include=markdown` (shows the raw marker), `showcaseViews` (the `ts` default fits), showcases for the codegen samples (still need
  generated files and `nodenext`).

### Steps

1. Update the devDependency to `^0.1.0-alpha.2`.
2. README: `view=source` on the 5 wrapper-only showcases; update the "See it in action" note (code shown, type check marks).
3. `showroom.json`: the `navigation`.
4. AGENTS.md: › Verifying README samples (views, `view=source` for samples with nothing to log) and › Layout (`showroom.json`'s navigation).
5. Check: `npm run ci` green, and a look at the showroom in a browser.

### Implementation notes (2026-11-16)

- Steps 1-5 done as planned. `npm run ci` green, `showroom check --showcases` with no warnings (navigation anchors included). In the browser: the
  navigation as decided, the logging showcases show their code, then their console, with `build` / `type check` / `runtime` marks, and the 5
  `view=source` ones a code block with `build` / `type check` marks.

## Segment 7: Showroom 0.1.0-alpha.3 (done)

Goal: update `@ofzza/showroom` to `0.1.0-alpha.3`, keep the showroom building and checking its showcases (its new trust requirement), and use its
new `jsonschema` showcase adapter to draw the documentation's schemas.

### Decisions (2026-11-18)

- Approved as a plan segment ("Approve as Segment 7").
- `--trust` in both the `ci:showroom` and `showroom` scripts, and `persist-credentials: false` on `ci.yml`'s checkout ("--trust in both
  scripts"): without trust, `check --showcases` builds no showcase, so CI would silently stop checking the README samples; CI already runs the
  repository's code on every pull request (`npm ci`, the tests), with a read-only token and no secrets, so trust adds no new exposure.
- The Pages workflow is split into a read-only build job (`contents: read`, `persist-credentials: false`, `showroom build --trust`) and a deploy
  job holding `pages: write` / `id-token: write`, as showroom documents ("Split build / deploy").
- `jsonschema` diagrams of the Usage schema, as a `json showcase=jsonschema` block after `schema.ts` (its content duplicated as JSON, kept in step
  by hand and by a test), and of the full fixture `res/schema.json`, linked where the README points to it, if within Mermaid's limits ("Usage
  schema + res/schema.json"). The diagrams are drawn by the npm `@ofzza/tsschema` showroom bundles, not by this repository's code.

### Steps

1. Update the devDependency to `^0.1.0-alpha.3` (package.json and lockfile).
2. Check that showcases importing `'@ofzza/tsschema'` still resolve to this repository's `dist/`, not the npm copy showroom now depends on.
3. `--trust` in `ci:showroom` and `showroom`; `persist-credentials: false` in `ci.yml`; the split `showroom.yml`.
4. The two `jsonschema` showcases in the README, and a test that the Usage schema's JSON block matches `schema.ts`.
5. AGENTS.md (› Commands, › Verifying README samples, › Continuous integration), README › Development, CONTRIBUTE.md and PUBLISH.md where they
   describe the showroom.
6. Check: `npm run ci` green, `showroom build --trust`, and a look at the diagrams in `npm run showroom`.

### Implementation notes (2026-11-18)

- Steps 1-6 done as planned; `npm run ci` green (807 tests), `showroom check --showcases --trust` with no issues, `showroom build --trust`
  builds both diagrams (`res/schema.json`'s well within Mermaid's limits).
- Step 2: npm hoists showroom's `@ofzza/tsschema` 0.1.0-alpha.7 to `node_modules/@ofzza/tsschema`; `'@ofzza/tsschema'` from inside the repository
  still resolves to its own `dist/` under TypeScript, Node and Vite (checked with probes in working files). Recorded as an `AGENTS.md` gotcha.
- The test of step 4 is a new `src/readme.test.ts` (tests of `README.md` itself), not part of `src/_showcase.test.ts`, whose top-level
  `describe`s are the Usage sections. It evaluates `schema.ts`'s object literal and compares it with the parsed JSON block; broken once on purpose
  to check that it fails.
- Prettier expands the Usage schema's JSON block to 45 lines in the README; in the showroom it shows as the diagram, its code a click away.
- `showroom build` refuses an `--out-dir` outside the repository, so it was checked in its default, gitignored `showroom/`.
- `npm audit`: 16 findings (8 moderate, 8 high) in devDependencies only (picomatch, through vite, vitest and npm-run-all2), none in production;
  there before this update, not addressed here.

## Segment 8: JSON schema versions, Tier 1 (done)

Goal: read schemas of drafts 4, 6, 7, 2019-09 and 2020-12 alike, in every layer (type inference, reflection, code generation), from `SPEC.md` §
4 › Support for different JSON schema versions. Approach: a lenient superset, with no version detection: every draft difference Tier 1 covers can be
told apart from the schema's structure, so `$schema` is not read. Tier 1 covers `definitions` / `#/definitions/<name>`, JSON pointer escapes in
`$ref`s, draft 4's boolean exclusive bounds and a superset fragment type. Tuples (both forms), `dependencies` / `dependentRequired` /
`dependentSchemas`, `$id` / `$anchor` / `$dynamicRef` / `$recursiveRef`, arbitrary JSON pointers, `unevaluated*`, `if` / `then` / `else` and draft
3 stay on the roadmap.

### Decisions (2026-12-28)

- Approved as a plan segment ("Approve").
- Lenient superset of drafts 4 to 2020-12, no version detection; Tier 1 only ("Just Tier 1 for now"). Takes the "Version detection at type
  level" pitfall: avoided, as nothing reads `$schema`.
- Q1-Q4, Q6-Q8 as recommended ("accept recommendations for rest"); Q5 option B ("Q5 (b)"):
  - Q1: a schema with both `$defs` and `definitions` reads `$defs` only; its `#/definitions/X` refs are unresolved (`unknown`). Rejected: both
    as separate sections (names would need a section), merging (a ref silently resolving to the other keyword's entry).
  - Q2: nested `definitions` are forbidden, like nested `$defs` (`definitions?: never` on `JSONSchemaNotCollectionFragment`).
  - Q3: a `$ref` is split at `/`, then each segment unescaped (`~1` → `/`, `~0` → `~`), in both layers; no percent-decoding (documented).
    Pointers deeper than one definition stay unresolved.
  - Q4: draft 4's boolean `exclusiveMinimum` / `exclusiveMaximum` are normalized to the draft 6+ form in the facet and its constraints (`true`
    moves `minimum` / `maximum` to `exclusiveMinimum` / `exclusiveMaximum`, leaving it `undefined`; `false` is dropped), in both layers.
  - Q5: the superset fragment type is renamed from `JSONSchema7` to `JSONSchema` everywhere (identifiers, comments, docs). Footprint accepted:
    110 occurrences in 39 files. Both `JSONSchema7.ts` source files are renamed `JSONSchema.ts` ("JSONSchema.ts
    (Recommended)"). Its only widening is `exclusiveMinimum` / `exclusiveMaximum` to `number | boolean`. The public alias
    `TSSchemaJSONSchema` is unchanged.
  - Q6: new fixtures `res/draft7.json` (`definitions`, `#/definitions/` refs) and `res/draft4.json` (boolean exclusive bounds, `id`,
    `definitions`), and definition names needing escapes (`a/b`, `a~b`) added to `res/edge.json`.
  - Q7: codegen emits `Schema['definitions']` in the `Models` type of a schema using `definitions`; no new export.
  - Q8: keywords next to a `$ref` stay applied for every draft (drafts 4-7 say to ignore them); documented as a decision.

### Steps

1. Probe with `tsc` (working files): a draft 4 `as const` schema with a boolean `exclusiveMinimum`, and a `definitions`-only schema, against the
   current constraints; and the template literal unescaping of `~0` / `~1` over a `$ref`.
2. Rename `JSONSchema7` → `JSONSchema` (and both `JSONSchema7.ts` files to `JSONSchema.ts`), widening `exclusiveMinimum` / `exclusiveMaximum`. Green on its own.
3. Type layer: a definitions utility (the record of `$defs`, else `definitions`) used wherever `['$defs']` is indexed today; `JSONSchemaCollection`
   / `JSONSchemaFragmentIsCollection` / `JSONSchemaNotCollectionFragment` / `JSONSchemaDefinitionName` accepting either keyword (Q1, Q2); `$ref`
   resolution of `#/$defs/` and `#/definitions/` with unescaping (Q3), in `ReferenceFragment.ts`, `TSSchemaProperty.ts`, `TSSchemaFragment.ts`.
4. Runtime layer: the collection facet and `parseJSONSchema` / `JSONSchemaCollectionRootFragment` (leaving out the keyword read), the reference
   facet (Q3), `PropertyPath.ts` and its type-level mirror, `TSSchemaReflection.ts`; the primitive type facet and `TSSchemaNumberConstraints`
   normalizing exclusive bounds (Q4), with the type-level mirror.
5. Codegen: `_isCollection` and the `Models` type (Q7), enum discovery through `reflect`.
6. Fixtures (Q6), `npm run fixtures`; tests in every touched layer's `*.test.ts` / `*.test-d.ts` (runtime `expect`s paired with
   `AssertTypeEquality`, `@ts-expect-error` negatives for Q2), purpose comments updated.
7. Documentation: README (supported drafts, the superset approach and its limits: no percent-decoding, keywords next to `$ref` applied, both
   keywords → `$defs`; Roadmap), `CONTRIBUTE.md` glossary (Collection, Definition, Root fragment), `AGENTS.md` (Layout file names, gotchas naming
   `$defs` / `#/$defs/` / `JSONSchema7`), showcases, `SPEC.md` § 4.
8. Check: `npm run ci` green; README samples which are not showcases checked by hand if touched.

### Implementation notes (2026-12-28)

- Steps 1-8 done as planned; `npm run ci` green (852 tests, up from 810), every built `dist/` module imports first in turn, published declarations
  still import only `json-schema`.
- Step 1: the probes held. A draft 4 boolean bound and a `definitions`-only collection were rejected before; a conditional `JSONSchemaDefinitions<T>`
  indexes and forwards fine in generic code (`keyof` of it as the constraint), and `~1`-before-`~0` unescaping works as a template literal type.
- Step 2: the widening is applied by identity of the Draft 7 schema type inside `_DeepOptionallyReadOnly`, so only schema objects get it, never a
  property named `exclusiveMinimum`.
- New internal (not public) utilities: `JSONSchemaDefinitions`, `JSONSchemaDefinitionsKeyword`, `JSONSchemaReferenceDefinitionName`,
  `JSONSchemaUnescapedPointerSegment` (type layer), `getJSONSchemaDefinitionsKeyword`, `unescapeJSONSchemaPointerSegment` and the collection facet's
  `keyword` (runtime). The facet's `$defs` record keeps its name, holding the definitions of whichever keyword was read. No barrel export changed.
- `JSONSchemaFragmentIsCollection` is now `T extends JSONSchemaCollection`. The root fragment leaves out both keywords, as a `definitions` next to
  `$defs` would otherwise make it a collection.
- `res/draft7.json`'s Person has a `description`, to test that annotations are read from `definitions`. Two older tests used the draft 4 boolean as
  their example of an invalid value; they use strings now. A stale file name in the runtime internal showcase's purpose comment was fixed.
- README: a note on the supported drafts under `# Usage`, a draft-07 showcase under "Schemas declared as const" (mirrored in
  `src/_showcase.test.ts`), and the Roadmap item marked partly available.

## Segment 9: OpenAPI compatibility, Tiers 1 and 2 (done)

Goal: read the schemas of OpenAPI 3.0 / 3.1 and Swagger 2.0 documents in every layer (type inference, reflection, code generation), from
`SPEC.md` § 4 › OpenAPI compatibility, Tiers 1 and 2. Takes the pitfalls "OpenAPI `nullable` semantics differ between tools" (Q4) and "Large
OpenAPI documents at type level" (Q12). Tier 3 (YAML, `$ref`s across files, nested `$defs` / `$id` in OpenAPI 3.1) stays on the roadmap.

### Decisions (2026-12-28)

- Approved as a plan segment ("Approve both"), on `develop` ("develop (Recommended)").
- Q1-Q12 as recommended ("Accept all (Recommended)"):
  - Q1: a collection reads one place: `$defs`, else `definitions`, else `components.schemas` (an object `schemas` in an object `components`).
  - Q2: `JSONSchemaDefinitionsKeyword` / `getJSONSchemaDefinitionsKeyword` / the collection facet's `keyword` / codegen's `_getDefinitionsKeyword`
    are renamed `JSONSchemaDefinitionsPath` / `getJSONSchemaDefinitionsPath` / `path` / `_getDefinitionsPath`, valued `'$defs' | 'definitions' |
'components/schemas'`: the definitions' JSON pointer relative to the root, so that `#/${path}/<name>` is a definition's `$ref`. All internal.
  - Q3: nested `components` are forbidden (`components?: never` on `JSONSchemaNotCollectionFragment`).
  - Q4: `nullable: true` reads any fragment as "or `null`": as an implicit `anyOf` of the fragment without `nullable` / `x-nullable` and
    `{ type: 'null' }`, in both layers (so an `enum` also accepts `null`, and `allOf: [{ $ref }]` / a `$ref` next to `nullable` are nullable);
    descriptors get `nullable: true` through the existing `anyOf` handling. `nullable: false` is ignored. Rejected: strict OpenAPI 3.0.3 (only
    extending `type`), and a hybrid of both.
  - Q5: `x-nullable: true` is read exactly like `nullable: true`.
  - Q6: the OpenAPI keywords are read in every schema, with no OpenAPI detection.
  - Q7: they are not declared in the `JSONSchema` type; read with `getJSONSchemaKeyword`, like `x-enumNames`.
  - Q8: `example` is folded into the `examples` annotation: `examples` if it is an array, else `[example]` if there is an `example`.
  - Q9: `discriminator` is a new annotation, `{ propertyName, mapping } | undefined` (a new public type), Swagger 2.0's string form normalised to
    `{ propertyName: <string>, mapping: {} }`; it never changes inferred types.
  - Q10: fixtures `res/openapi3.json` (OpenAPI 3.0) and `res/swagger2.json`; no OpenAPI 3.1 fixture.
  - Q11: `reflect(document)`'s root is the document without its definitions, which has no type keywords (`unknown`); documented, not special-cased.
  - Q12: step 1 times `tsc` on a synthetic large document, and records the numbers here.
- Found while implementing, "Widen constraint (Rec.)": an OpenAPI document shares no keyword with the all-optional `JSONSchema` type, so TypeScript
  rejects it as one (weak type detection, TS2559). `reflect`, `parseJSONSchema`, `JSONSchemaFacet`, `JSONSchemaFragmentIs(Not)Collection`,
  `getJSONSchemaDefinitionsPath`, `getJSONSchemaDefinitions` and the collection facet's `is` accept `JSONSchema | JSONSchemaCollection` instead.

### Steps

1. Probe with `tsc` (working files): `JSONSchemaReferenceDefinitionName` over `#/components/schemas/<name>`; the `nullable` rewrite at the entry of
   `JSONSchemaFragmentType` and of `JSONSchemaFragmentFacetOf` (the implicit `anyOf` holding a `ReadonlyArray`, as the router's does); and the
   large-document timing (Q12: ~200 component schemas with a large `paths`, against the same schemas without `paths`).
2. Rename (Q2), green on its own.
3. Tier 1, type layer: `components.schemas` (Q1, Q3) in `CollectionFragment.ts` (collection, definitions, path, `JSONSchemaNotCollectionFragment`)
   and `ReferenceFragment.ts`; `JSONSchemaCollectionRootFragment` leaving out `components`.
4. Tier 1, runtime layer: the collection facet, `parseJSONSchema`, the reference facet's pattern, `TSSchemaReflection.ts`'s definition lookup;
   codegen's collection detection, enum discovery and `Models` type (`Schema['components']['schemas']`).
5. Tier 2: `nullable` / `x-nullable` (Q4-Q7) in `Fragment.ts` (type layer) and the router in `FragmentFacets.ts` with its type-level mirror;
   descriptors, property lookup and their mirrors checked through the implicit `anyOf`; `example` (Q8) and `discriminator` (Q9) in
   `Annotations.ts` with their type-level mirror; the new discriminator type exported from `src/index.ts` (type only).
6. Fixtures (Q10), `npm run fixtures`; tests in every touched layer's `*.test.ts` / `*.test-d.ts` (runtime `expect`s paired with
   `AssertTypeEquality`, `@ts-expect-error` negatives for Q3), purpose comments updated.
7. Documentation: README (supported documents under `# Usage`, an OpenAPI showcase, the `nullable` reading, the annotations, Roadmap),
   `src/_showcase.test.ts` and internal showcases, `CONTRIBUTE.md` glossary (Collection, Definition, Root fragment), `AGENTS.md` (Layout fixtures,
   Exports, gotchas), `SPEC.md` § 4.
8. Check: `npm run ci` green; README samples which are not showcases checked by hand if touched; built `dist/` modules imported first in turn;
   published declarations still import only `json-schema`.

### Implementation notes (2026-12-28)

- Q12 timing: a synthetic document of 200 component schemas type checks in ~1.2 s and ~200k instantiations; adding 300 operations to its `paths`
  adds no check time (and ~46 MB of memory). No mitigation needed.
- Type check cost of `nullable`: reading it with a conditional whose true branch recursed into `JSONSchemaFragmentType` doubled the instantiations
  of the repository's own type check (842k to 1.59M, 8 s to 22 s). Folding it into the branch split (`_JSONSchemaFragmentBranch`, next to the
  type array branches) brought it back to ~910k and ~6 s. Recorded as a gotcha in `AGENTS.md`.
- The root of an OpenAPI document (no `JSONSchema` keyword at all) inferred `never` as a `JSONSchemaCollectionRootFragment`; it is intersected
  with `JSONSchemaNotCollectionFragment` in that case, and has no facets (Q11).
- `components.schemas` is typed with an index signature in `JSONSchemaCollection`, as a `Record<string, …>` made the unspecified collection's
  definition names `string` rather than `string | number`, breaking existing assertions.
- Reflections gained a `discriminator` getter, like every other annotation (Q9).
- Codegen needed no detection change beyond `_getDefinitionsPath` returning the path's segments: `Models` indexes
  `Schema['components']['schemas']`, and enums are found through `reflect`.

## Segment 10: Properties without `type: 'object'` (done)

Goal: read a fragment with `properties` and no `type` as a model, in every layer (type inference, reflection, code generation), from `SPEC.md` § 4 ›
Properties without `type: 'object'`. Not spec-strict on purpose: JSON Schema reads such a fragment as "any value; if it is an object, it has
these properties", but the strict union (the model or any non-object value) is useless as a model type, and the commonest case, an `allOf`
inheritance member next to a `$ref`, infers the same either way.

### Decisions (2026-12-28)

- Read as a model, only when `type` is absent; an explicit `type` not naming `object` keeps `properties` ignored, and type arrays naming `object`
  are unchanged ("As a model (Recommended)"). Rejected: the spec-strict union, and leaving it unsupported.
- Q3: only `properties` implies a model; `required`, `additionalProperties`, `minProperties`, … without `type` imply nothing ("Only properties
  (Rec.)").
- Q4: a new fixture `res/untyped.json`: a top-level untyped model, an `allOf` inheritance member, a nested inline untyped model, an untyped model
  with `required`, and `type: 'string'` next to `properties` ("New res/untyped.json (Rec.)"); rejected: cases added to `edge.json`.
- Q1: widen `JSONSchemaModelFragment` to `type?: 'object'` (with `JSONSchemaModelFragmentType`'s match and the model facet's `is`); rejected:
  adding `type: 'object'` in the branch split, a new per-fragment check. Q2: the model facet's `type` is always `'object'`, at runtime and type
  level ("I agree with both").
- Approved as a plan segment on 2026-12-29 ("Approve").

### Steps

1. Probe with `tsc` (working files, scratch tsconfig): the widened `JSONSchemaModelFragment` against the untyped cases above, a type array naming
   `object` (still split first), an explicit `type: 'string'` (no model), and the unspecified `JSONSchema`; and `tsc --extendedDiagnostics`
   instantiation counts and check time against the base commit.
2. Type layer: `ModelFragment.ts` (fragment type, `JSONSchemaModelFragmentType`), and anything matching `type: 'object'` literally; `ObjectTypeFragment.ts`
   unchanged (it needs `type: 'object'`).
3. Runtime layer: the model facet's `is` and `type`; the router, property lookup (`PropertyPath.ts`) and type descriptors checked against the
   mirrors.
4. Fixture, `npm run fixtures`; tests in every touched layer's `*.test.ts` / `*.test-d.ts` (runtime `expect`s paired with `AssertTypeEquality`,
   `@ts-expect-error` negatives for the explicit `type: 'string'` case), purpose comments updated; codegen `--models` aliases of the fixture.
5. Documentation: README (`# Usage` note on the reading, a showcase if it fits, Roadmap item removed), `src/_showcase.test.ts` and internal
   showcases, `CONTRIBUTE.md` glossary (Model: `type: 'object'`, or no `type`, with `properties`), `AGENTS.md` (Layout fixtures, a gotcha on
   the non-strict reading), `SPEC.md` § 4.
6. Check: `npm run ci` green; built `dist/reflection/JSONSchema/*.js` modules imported first in turn if imports changed.

### Implementation notes (2026-12-29)

- Step 1 probe (copies of the repository in the session scratch directory): every case inferred as planned, and the type check stayed at ~961k
  instantiations against 956k on the base commit (check times vary 4-17 s between runs on this machine, so instantiations are the measure).
- Q2 deviation in typing only: the model facet's `type` is `'object'` at runtime as decided, but typed `'type' extends keyof TFragment ?
TFragment['type'] : 'object'`, as the bare literal `'object'` took the type check to 6.07M instantiations and broke `getProperty` path types
  (`| undefined`, TS2589). Recorded as a gotcha in `AGENTS.md`.
- `TSSchemaProperty` on an `allOf` definition (e.g. `res/untyped.json`'s `Derived`) is still rejected at the call site, as before: the type layer
  requires a model at a path's first step (`AGENTS.md` › getProperty resolves like TSSchemaProperty); reflection's `getProperty` finds it.
- Tests changed with the behaviour: "Rejects a non-model" (type and runtime) and "Infers unknown from a non-model" (type) asserted that
  `properties` without `type` is no model; they now assert `type: 'string'` next to `properties`, and `required` alone, instead.
- No README showcase added: the `# Usage` model term states the reading; the new behaviour is covered by the layer tests.

### Open points

None.

## Segment 11: Value validation (done)

Goal: validate values against a reflected schema, at runtime, from `SPEC.md` § 4 › Validating values: our own validator walking the fragment
facets, validating exactly the keywords they parse (so it agrees with our deliberate non-spec readings), usable as a type guard narrowing to the
inferred type, plus an adapter turning any existing validator into such a type guard. No new dependency.

### Decisions (2026-12-29)

All "Yes, accept all" (Q1-Q6, Q8, after Q1 was clarified), and Q7 answered separately:

- Q1: two methods on every reflection (`reflect(schema)`, `getDefinition`, `getProperty`), each validating against that reflection's own
  fragment and resolving `$ref`s through its collection: `isValid(value): value is Type` (stops at the first failure) and
  `validate(value): Array<TSSchemaValidationError>` (every failure, empty when valid). A property reflection validates the property's value
  only; its presence is its parent model's `required`. Rejected: one `validate` returning `{ valid, errors }`, and an `assertValid` (can come later).
- Q2: errors are `{ path, keyword, message }`: `path` the JSON pointer of the failing value within the validated one (`''` for itself), `keyword`
  the keyword that failed, `message` a short English text. `schemaPath` / `params` can be added later.
- Q3: an internal `src/reflection/Validation.ts`, walking facets like `TypeDescriptor.ts`, importing no reflection class; facets stay parsing only.
- Q4: no built-in `format` checks; an optional per call `formats` option (`Record<string, (value: unknown) => boolean>`); a format with no
  checker is not checked.
- Q5: additional properties allowed; `oneOf` exactly one member; boolean schema `false` rejects every value (read from the fragment);
  `required` names a model does not define are still required; `minLength` / `maxLength` in code points; `pattern` as a `u` flag `RegExp`,
  unanchored, an invalid pattern failing the value; `multipleOf` tolerant of floating point error; `contentEncoding` not checked; content of
  unknown shape accepts every value; `const` / `enum` / `uniqueItems` by deep JSON equality; `integer` by `Number.isInteger`; non-JSON values
  (`undefined`, functions, `NaN`, `Infinity`, non-plain objects) fail every typed schema. Each keeps `isValid` sound: it never accepts a value
  its inferred type rejects.
- Q6: an exported `asTypeGuard(reflection, validate)`, turning any `(value: unknown) => boolean` (e.g. Ajv's compiled validator) into
  `(value: unknown) => value is typeof reflection.Type`; the README lists where a spec-strict validator can disagree with our types.
- Q7: no JSON-Schema-Test-Suite for now ("No suite for now, but lets record adding the `official JSON-Schema-Test-Suite` as a roadmap item");
  recorded in `SPEC.md` § 4 and Future segments.
- Q8: Glossary entries **Validation** and **Validation error** in `CONTRIBUTE.md`.
- Approved as a plan segment on 2026-12-29 ("Approve and commit (Recommended)").

### Steps

1. Probe with `tsc` (session scratch directory, own tsconfig, never `src/`): `isValid` typed `value is JSONSchemaFragmentType<TFragment,
TSchema>` on the base reflection class narrows for the root, definitions, properties and paths of `res/schema.json` (recursive `Person`),
   `openapi3.json` and `untyped.json`; `asTypeGuard`'s typing; `tsc --extendedDiagnostics` instantiations against the base commit.
2. `src/reflection/Validation.ts`: the facet walk, per facet kind (const, enum, primitive type with its constraints, null, array with `items`
   and its constraints, object type, model with `required` / `properties` / its constraints, reference through the collection, `allOf`, `anyOf`
   incl. implicit ones, `oneOf`, `not`), the boolean `false` schema from the fragment, the `formats` option, JSON pointer paths (escaping `~` /
   `/`), stop-at-first vs collect-all modes; a guard against `$ref` cycles that consume no value (`A` → `B` → `A`), keyed by fragment and value
   along the current walk. Types `TSSchemaValidationError`, `TSSchemaValidationOptions`.
3. Reflections: `isValid` / `validate` on `TSSchemaFragmentReflection`; `asTypeGuard`; exports from `src/reflection/index.ts` and, one by
   one, from `src/index.ts` (`asTypeGuard` as a value, the error / options types as types).
4. Tests: `src/reflection/Validation.test.ts` per keyword and per Q5 point (inline schemas and `res/sidecar/*.json`: recursive models, nullable
   references, OpenAPI `nullable`, draft 4 bounds, untyped models, a `$ref` cycle), each valid case paired with an `AssertTypeEquality` on the
   narrowed type; reflection tests for the methods on definitions, properties and paths; purpose comments.
5. Documentation: README `# Usage` › Runtime reflection gains a Validation section with showcases (`isValid`, `validate` errors, `formats`,
   `asTypeGuard` with the list of disagreements with spec-strict validators), Coming next and Roadmap updated; `src/_showcase.test.ts`
   (replacing its `it.todo`) and `src/reflection/_showcase.test.ts`; `CONTRIBUTE.md` glossary and architecture; `AGENTS.md` Layout, Exports and
   gotchas (soundness rule, the `$ref` cycle guard); `SPEC.md` § 4 marked taken.
6. Check: `npm run ci` green; built `dist/reflection/JSONSchema/*.js` imported first in turn if imports there changed.

### Implementation notes (2026-12-29)

- Step 1 probe (a copy of the repository in the session scratch directory): `isValid(value): value is JSONSchemaFragmentType<TFragment, TSchema>`
  narrows as planned for the root, definitions, properties, paths, OpenAPI and untyped definitions, inline models, `asTypeGuard` and `filter`
  callbacks; the methods alone add 37 instantiations (969,401 to 969,438). With the new tests and showcases, the type check is at ~1.02M.
- Every nested fragment is walked together with its facets (`facet.fragment.<keyword>`, a definition's from the collection), as only the fragment
  tells the boolean schema `false`. `required` is read from the fragment, as the model facet's `required` keeps only defined names (Q5.4).
- Error reporting beyond Q2: `anyOf` / `oneOf` members are probed without collecting errors; when all members but one only accept `null` and the
  value is not `null` (a nullable type or reference), that member's errors are reported instead of the combinator's. Errors of one fragment
  come in facet order (e.g. `enum` before `type`).
- The `$ref` cycle guard fails a reference resolved again for the same value (by facets array and value identity) with a `$ref` error; a cycle
  next to a valid alternative (`B: anyOf [$ref A, string]`) still validates.
- Recorded as an `AGENTS.md` gotcha ("Validation is sound ..."); README gained `### Validation` under Runtime reflection (three showcases).

### Open points

- [x] Pitfall "Validation accepting what the types reject" (`SPEC.md` › Pitfalls): taken by this segment; resolved by `Validation.test.ts`
      pairing each valid case with an assertion on the narrowed type, and the `AGENTS.md` gotcha.

## Segment 12: Showroom beta.6, feature order and review

Goal: on request (2026-12-29), upgrade `@ofzza/showroom` to its latest version (`0.1.0-beta.6`, from `0.1.0-beta.3`), list the features
everywhere in one order (Code generation, Type inference, Runtime reflection, Runtime validation), give Runtime validation a section of its own,
and review the showroom for every feature being properly represented.

### Decisions (2026-12-29)

- Done after Segment 11 is committed, as a commit of its own ("Commit Seg. 11 first (Recommended)").
- `## Runtime validation` becomes a Usage section of its own, after Runtime reflection (from its `### Validation`), with its own navigation entry
  and top-level `describe` in `src/_showcase.test.ts` ("Own ## section (Recommended)").
- The order applies to the Usage `##` sections themselves and the showcase's top-level `describe`s, not just lists and the navigation ("Reorder
  sections too (Recommended)").
- The showroom review lists its findings, numbered with recommendations, before anything is changed for them ("List findings first
  (Recommended)").
- Q1: the tagline (README, `package.json` `description`) ends "... for type reflection and value validation", and `keywords` gain
  `validation` ("Add validation (Recommended)").
- Q2: the Roadmap lists only what is still to come, grouped by feature in the new order (Code generation, Type inference, Runtime reflection),
  then JSON schema versions, OpenAPI and Multiple files; available features are documented in Usage only, and Runtime validation gets no
  bullet ("Only what's left (Recommended)"). Rejected: keeping each feature's scope description, reordered.
- Q3: the `## Code generation: Schemas from JSON files` heading is renamed `## Code generation`, and every link to its anchor updated
  (README, `showroom.json`, `AGENTS.md`, …) ("Rename to \"Code generation\""). Rejected: keeping the heading.
- Approved as a plan segment on 2026-12-29 ("Approve and commit plan").

### Steps

1. Upgrade: `@ofzza/showroom` to `^0.1.0-beta.6` (devDependency range and lockfile), `ci:showroom` green; re-check the package
   self-reference (`AGENTS.md` › showroom depends on a published `@ofzza/tsschema`), as before. beta.4 to beta.6 add `styling` (widths,
   accent colour, logo, favicon, default theme), embedded pages (`[...](file.md 'embed')`) and `targets`; none of them is required.
2. Order: README (tagline, Usage intro list, `##` sections, Roadmap rewritten as Q2 says, the Code generation heading renamed as Q3 says),
   `showroom.json` navigation, `src/_showcase.test.ts` top-level
   `describe`s, and `package.json` `description` / `keywords`; prose referring to earlier or later sections reworked where moving breaks it.
3. `## Runtime validation`: the `### Validation` content moved and split under its own `###` headings, the validation types moved from
   reflection's Exported types into it, the Usage intro list and Roadmap given a Runtime validation entry.
4. Review: build the showroom and walk every page, navigation entry, showcase (views, console, marks) and link against the feature list and
   the exports; findings, numbered with options and a recommendation, discussed before acting (whatever is approved is done in this segment).
5. Documentation: `AGENTS.md` (Layout's showcase entry and the showcase gotcha: four top-level `describe`s in the new order; the showroom
   version the self-reference was checked with), `CONTRIBUTE.md` if it lists the features, `SPEC.md` if it does.
6. Check: `npm run ci` green, and the showroom served for your review before the checkpoint.

### Review findings (2026-12-29, "Accept all (Recommended)")

1. Navigation: Get TSschema and Roadmap entries added.
2. Navigation: each feature a collapsed group, its caption linking its section (`page`), holding its `###` sections.
3. `styling.contentMaxWidth` set to `1280px`, as samples run to 160 columns.
   At the checkpoint ("Discuss"), `styling.navigationWidth` set to `360px` too (default `320px`), so every navigation link fits on one line.
4. The diagrams' upstream issues recorded under Known open issues.
5. Code generation › Programmatic use gained a plain `ts` sample of `generateFiles` and `generate`, checked against `tsc` (`nodenext`) and run.
6. The two `### Exported types` headings kept (`#exported-types`, `#exported-types-1`).
7. `styling`'s logo, favicon, accent colour and default theme left unset until there are brand assets.
8. `SPEC.md` § 2 reordered (2.1 Code generation, 2.2 Type inference, 2.3 Runtime reflection), with 2.4 Runtime validation added and
   packaging now 2.5.
9. `npm audit`'s 11 findings recorded as an open point below.

At the checkpoint ("Discuss"), the navigation misbehaved at narrow page widths, a `showroom` bug: on hold until the user released `showroom`
0.1.0-beta.7, then upgraded to `^0.1.0-beta.7` (adds `browserslist` to the devDependency tree; `npm audit` unchanged). The self-reference was
checked again (a runtime marker in 11 built showcases; a comment marker is stripped by the bundler, so finds none), and the navigation again
fits every link on one line at `360px`.

### Open points

- [ ] `npm audit` reports 11 vulnerabilities (10 moderate, 1 critical) in the ESLint toolchain (`eslint`, `typescript-eslint`,
      `minimatch`, `cross-spawn`, `semver`), the same before and after the upgrade: for a separate dependency update (review finding 9).

## Future segments (not planned yet)

From SPEC.md section 4, each to be planned when picked up: `readOnly` / `writeOnly`, tuples and `additionalProperties`, fuller
model generation, support for different JSON schema versions (beyond Segment 8's Tier 1), loading from several files or URLs (sync or async), OpenAPI compatibility Tier 3 (YAML documents, `$ref`s across files, nested `$defs` /
`$id` in OpenAPI 3.1 component schemas).
Also: per-layer README pages with live internal showcases (showroom proposal 12, deferred 2026-11-15).
Also (TODO, 2026-12-29): comparing (some of) our inference tests against `json-schema-to-ts`'s `FromSchema`, as a reference point, most
useful once harder roadmap items are picked up (tuples, `additionalProperties`, `$ref`s across files). Reference only (see `SPEC.md` § 5);
adding it as a devDependency is a choice of its own when planned.
Also (roadmap, 2026-12-29): running the official JSON-Schema-Test-Suite against validation, once more of its keywords are supported (with a
skip list for our deliberate deviations); a test dependency or vendored files, a choice of its own when planned.
Value validation (Segment 11): every later segment adding support for a keyword or aspect of a schema
includes its validation.

## Known open issues

- Making inferred model types use the generated enums (type layer change): deferred, out of scope for Segment 4.
- The showroom's `jsonschema` diagrams overlap long labels and show enums by value rather than by their titles (e.g. `res/schema.json`'s
  `AssessmentKind` as `0`-`7`), and can show nothing released after `@ofzza/tsschema@0.1.0-alpha.7`, which `showroom` 0.1.0-beta.7 pins to
  draw them: upstream, in the `showroom` repository, to be raised there (Segment 12 review, finding 4, 2026-12-29).
