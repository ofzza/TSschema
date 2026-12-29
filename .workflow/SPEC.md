# Specification

What TSschema is and must do. Compiled on 2026-11-04 from the knowledge already in the repository (`README.md`, `AGENTS.md`, `CONTRIBUTE.md`,
`PUBLISH.md`), then extended with new needs. Those documents stay the detailed reference: this file states the requirements and points to them
instead of repeating them. The domain terms are defined in the glossary in `CONTRIBUTE.md` › Architecture and glossary.

## HARD RULES

The "never" rules of `AGENTS.md` on how work is done in this repository, made hard rules on 2026-11-04 (see `AGENTS.md` for each one's reason):

1. Never commit to `master` directly; it only receives merges from `develop` for a release.
2. Never commit `*.gitignore.*` files or `*.gitignore/` directories. An agent never creates either kind unless asked to.
3. Never edit generated fixtures (everything under `res/`'s subdirectories) by hand; regenerate them with `npm run fixtures`. Never edit
   `res/schema.json` by hand either: copy the sibling dotnetschema project's output over it.
4. Never use `npm ci --ignore-scripts` in this repository.
5. Never add a `paths` alias to either tsconfig.
6. Never add an `engines` field for the dev-toolchain Node floor.
7. Never import `@ofzza/tsstd` (or anything else not in `dependencies`) from a non-test source, and never add a dependency to `dependencies`
   that published `.d.ts` / `.js` files do not import.
8. Never delete, skip or weaken a test to make the suite pass.
9. Never reintroduce a term the glossary in `CONTRIBUTE.md` lists as retired.
10. Never re-export reflection names from `src/index.ts` with `export *` / `export type *`.

## 1. What the project is

TSschema, published to NPM as `@ofzza/tsschema` (MIT), helps generate TS data models, provides TS utility types for deep type inference and provides
TS runtime utilities for type reflection and value validation, all based off of a single JSON schema describing your data models (README tagline and Roadmap). It works off
a schema whose literal types are kept: declared `as const`, or generated from a `.json` file by the `tsschema` command.

## 2. Must-haves

### 2.1 Code generation (`src/codegen/`, the `tsschema` command and `@ofzza/tsschema/codegen`)

- Turn JSON schema files into TypeScript that keeps their literal types, in three modes: `sidecar` (`<name>.d.json.ts`), `module` (an `as const`
  module) and `types` (a types-only module).
- Optionally (`--models`) generate a `Models` map type and a named type alias per definition.
- `--check` (for CI) and `--watch`; never overwrite a file it did not generate; refuse two sources generating the same file; deterministic output.
- **New: enums**, see section 3.

### 2.2 Type inference (type layer, `src/schema/`)

- Infer, at compile time, from a schema: definition names, property names, and value types of a schema, a definition, a property, or a property
  addressed by a dot-separated path into nested models (`TSSchemaCollection`, `TSSchemaFragment`, `TSSchemaProperty`, `TSSchemaName`,
  `TSSchemaType`).
- Support the JSON schema keywords listed in `AGENTS.md` › Layout (`src/schema/JSONSchema/`): `type` (incl. type arrays and `null`), `const`,
  `enum`, models (`properties` / `required`), arrays, records, `allOf`, `anyOf`, `oneOf`, `not`, `$ref` into `$defs`.
- Model properties are optional unless listed in `required`; inferred types never inherit `readonly` from how the schema was declared.
- Provide `TSSchemaJSONSchema` / `TSSchemaJSONCollection` for checking an `as const` schema with `satisfies`.

### 2.3 Runtime reflection (runtime layer, `src/reflection/`)

- `reflect(schema)` navigates a schema at runtime (definitions, properties, paths) with every result fully typed by the type layer; the two layers
  must agree on every name and value type.
- Describe each fragment's type with a type descriptor (one kind per type shape, `null` as a `nullable` flag), exposing the constraints its keywords
  parse and the annotations (`title`, `description`, `default`, `deprecated`, `examples`, `x-decorators`) of the position it is used at.
- Recognise enums written as `enum`, `enum` + `x-enumNames`, and a `oneOf` of titled `const`s (the dotnetschema idiom).
- Only `reflect`, `asTypeGuard`, the reflection classes, the descriptor, constraint, annotation and validation error / option types (as types)
  are public; everything else is internal.

### 2.4 Runtime validation (runtime layer, `src/reflection/Validation.ts`, added 2026-12-29)

- Every reflection validates values against its fragment (`isValid`, a type guard of its inferred type, and `validate`, listing every failure),
  by exactly the keywords the facets parse, never accepting a value its inferred type rejects; `format` checkers are passed as an option, and
  `asTypeGuard` types any other validator (see section 4 › Validating values, `PLAN.md` › Segment 11).

### 2.5 Packaging and quality

- ESM only; only `dist/` is published; Node-only code stays out of the main entry; `dependencies` only hold what published files import
  (`AGENTS.md` › Project, Gotchas).
- Supported toolchain: Node 22.13+ / 24+ for development and the `tsschema` command; the main entry is type-only plus `reflect` and `asTypeGuard`.
- Every commit passes `npm run ci` (build, ESLint, Prettier, tests with type checks), on Node 22 and 24 in GitHub Actions.
- Documentation (`README.md`, `CONTRIBUTE.md`, `AGENTS.md`, `PUBLISH.md`), showcases and tests are kept current with every change
  (`AGENTS.md` › Keeping documentation, showcases and tests current).
- Public API is still unstable below `1.0.0`; package metadata may describe the intended scope until then.

## 3. Codegen: enums (new, 2026-11-04)

Code generation, in all three modes, can optionally also generate the enums found in the JSON schema file as runtime values (not only as types), in
a separate `<name>.enums.ts` file re-exported by the main generated file, keeping the types apart from the enums.

- An option (`enums`, CLI `--enums`), off by default, in all three modes.
- TS `enum`s (`--enums` / `enums: 'enum'`), and as an alternative an `as const` object plus a type of the same name (`--enums=object` /
  `enums: 'object'`), which is erasable syntax.
- Only `$defs` enums, in every idiom reflection recognises (2.2).
- An enum replaces the `--models` type alias of its definition.
- An enum which can not be generated validly (unusable definition or member names, duplicate names, values other than strings / numbers) is
  skipped.
- In `sidecar` mode the enums are re-exported from `<name>.models.ts` when `--models` is on, as a `.d.json.ts` can not re-export values;
  otherwise `<name>.enums.ts` is imported directly.

## 4. Ideas and wishes (Roadmap, not yet must-haves)

- Reading the properties of a fragment with `properties` but no `type: 'object'` (added 2026-11-18, top of the list), at runtime and at type
  level. Today it parses to no facets and infers `unknown`, with no properties. How to read it is left open until planned: as a model, or, as
  JSON Schema means it, as any value that, if it is an object, has those properties. Approach (2026-12-28): read as a model (as `type:
'object'`) only when `type` is absent, deliberately not spec-strict; taken and implemented by `PLAN.md` › Segment 10.
- Validating values against a reflected schema. Approach (2026-12-29): runtime only, typed as a type guard narrowing to the inferred type; our
  own validator walking the fragment facets (so it agrees with our deliberate non-spec readings, which a spec-strict validator would not),
  validating only the keywords the facets parse, with no new dependency; plus a small adapter turning an existing validator (e.g. Ajv) into a
  type guard typed by our inference. From then on, supporting a further keyword or aspect of a schema includes validating it, as part of
  the same segment. Taken and implemented by `PLAN.md` › Segment 11.
- Running the official JSON-Schema-Test-Suite against validation (added 2026-12-29), once more of its keywords are supported, with a skip list
  for our deliberate deviations from the spec.
- The `readOnly` and `writeOnly` keywords (in inference and reflection).
- Tuples and `additionalProperties`, in the type utilities and type descriptors alike.
- Fuller model generation beyond `--models` type aliases.
- Support for different JSON schema versions (added 2026-11-17): `definitions` / `#/definitions/` next to `$defs`, the other keywords that
  differ between drafts (`items` / `additionalItems` vs 2020-12's `prefixItems`, draft 4's boolean `exclusiveMinimum` / `exclusiveMaximum`,
  `dependencies` vs `dependentRequired` / `dependentSchemas`, …), and vendor keywords (`x-decorators`, `x-enumNames`, …) vs their 2020-12
  equivalents. Approach (2026-12-28): a lenient superset of drafts 4 to 2020-12, with no version detection; Tier 1 (`definitions`, `$ref`
  pointer escapes, draft 4 boolean exclusive bounds, a superset fragment type) taken by `PLAN.md` › Segment 8; tuples, dependencies, `$id` /
  `$dynamicRef`, draft 3 and the rest remain ideas.
- OpenAPI compatibility (added 2026-12-28): reading the schemas of OpenAPI documents, in every layer. Tier 1: `components.schemas` /
  `#/components/schemas/<name>` as a third place a collection keeps its definitions in (Swagger 2.0 keeps them in the root's `definitions`, read
  since `PLAN.md` › Segment 8), so that OpenAPI 3.1 documents (whose schemas are 2020-12) mostly work. Tier 2: the schema dialect of OpenAPI 3.0
  and Swagger 2.0: `nullable` / `x-nullable`, `example`, and `discriminator` (reflection only). Tier 3: YAML documents in code generation, `$ref`s
  across files (shared with loading from several files, below), and nested `$defs` / `$id` in OpenAPI 3.1 component schemas. Approach
  (2026-12-28): Tiers 1 and 2 taken and implemented by `PLAN.md` › Segment 9; Tier 3 remains an idea.
- Loading a schema from more than one file or URL, synchronously or asynchronously (added 2026-11-17): resolving `$ref`s across files
  (`other.json#/$defs/X`, `$id`-based URLs).

## 5. Deliberate non-goals

Decided against, not missing (see `AGENTS.md` › Gotchas and known issues):

- Constraints and annotations never change inferred value types.
- `TSSchemaName` never infers property paths, and no depth-limited path union is offered elsewhere.
- No `engines` field restricting consumers.
- No parts of this library replaced by `json-schema-to-ts` (2026-12-29): it does not support recursive schemas, types models as open (an
  index signature unless `additionalProperties: false`), makes defaulted properties required, covers only the type layer, and would add
  consumer dependencies. It is kept as a reference point for tests only (see `PLAN.md` › Future segments).

## 6. Time and complexity budget

Small: a focused library (2026-11-04). At most one zero-context review before each segment is implemented.

## Pitfalls

- **Type layer and runtime layer drifting apart.** Every runtime result is typed by the type layer, so a change to one without its mirror breaks
  the agreement silently in places tests don't cover. Mitigated by pairing runtime `expect`s with `AssertTypeEquality`.
- **TypeScript type complexity limits.** Deeply recursive inference over large schemas can hit instantiation depth / union size limits; reasons why
  constraints are kept out of value types.
- **Enums are not erasable syntax** (section 3). Node's TS type stripping and `erasableSyntaxOnly` reject `enum`; `types` mode output stops being
  types only. Mitigated by the `object` form, and documented in the README. Taken by `PLAN.md` › Segment 4.
- **Enum types vs inferred model types** (section 3). Models keep inferring literal unions; string literals are not assignable to string enums, so
  reading a model's value into a string enum needs a cast. To be probed with `tsc` and documented. Taken by `PLAN.md` › Segment 4.
- **`export *` silently loses a name** shadowed by a local export, so generated re-exports must be explicit. Taken by `PLAN.md` › Segment 4.
- **Version detection at type level** (section 4, JSON schema versions). The type layer can only tell drafts apart by the `$schema` literal,
  which sidecars and `as const` keep, but a plain JSON import widens to `string`; a fallback version is needed then. Taken by `PLAN.md` › Segment 8:
  avoided, as the superset approach never reads `$schema`.
- **Cross-file references at type level** (section 4, loading from several files). Type inference can only follow a `$ref` into another file if
  every schema is passed to it at compile time; asynchronous loading can only help the runtime layer. Loading files or URLs must also stay out of
  the browser-safe main entry (as `src/codegen/` does with its own subpath).
- **OpenAPI `nullable` semantics differ between tools** (section 4, OpenAPI compatibility). OpenAPI 3.0.3 says `nullable` only extends `type`
  (no effect without one, and `null` is not added to an `enum`), while generators (e.g. `allOf: [{ $ref }]` next to `nullable`) and consumers
  commonly read it as "or `null`" on any schema. Taken by `PLAN.md` › Segment 9; resolved 2026-12-28 by its Q4 ("or `null`" on any fragment).
- **Large OpenAPI documents at type level** (section 4, OpenAPI compatibility). A sidecar or `as const` document types the whole document, `paths`
  included, though inference only walks `components.schemas`; a large document may slow the type checker or hit its limits. Taken by `PLAN.md` ›
  Segment 9; resolved 2026-12-28 by its Q12 timing (200 schemas check in ~1.2 s; a large `paths` adds no check time).

- **Validation accepting what the types reject** (section 4, value validation). `isValid` is a type guard, so a validator that accepts a value
  its inferred type rejects makes the narrowed type a lie, silently. Taken by `PLAN.md` › Segment 11: every valid case in its tests is paired
  with an assertion on the narrowed type (resolved 2026-12-29).

## Open points

- [x] Time and complexity budget (section 6): resolved 2026-11-04, "Small".
- [x] HARD RULES: resolved 2026-11-04, "All of them are hard rules" (`AGENTS.md`'s "never" rules on how work is done).
