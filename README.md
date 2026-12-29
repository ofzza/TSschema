# TSschema

[![npm](https://img.shields.io/npm/v/@ofzza/tsschema)](https://www.npmjs.com/package/@ofzza/tsschema)

Helps generate TS data models, provides TS utility types for deep type inference and provides TS runtime utilities for type reflection and value validation, all based off of a JSON schema.

See its showroom, the documentation built by [`showroom`](https://www.npmjs.com/package/@ofzza/showroom): [ofzza.github.io/TSschema](https://ofzza.github.io/TSschema/).

---

Jump to section:

- [Get TSschema](#get-tsschema)
- [Usage](#usage)
- [Roadmap](#roadmap)
- [Development](#development)
- [Contributing](#contributing)

# Get TSschema

To start using `TSschema` in your project, simply install it from [NPM](https://www.npmjs.com/package/@ofzza/tsschema) by running the following in your terminal:

```sh
$ npm install @ofzza/tsschema --save
```

# Usage

> **See it in action:** in [this documentation's showroom](https://ofzza.github.io/TSschema/), the examples below run live, each shown with what it
> logs, and are type checked (all but the code generation ones, which need generated files), each showing its "type check" mark: a line marked "This
> will fail at compile time" is preceded by `// @ts-expect-error`, which itself fails the check if the line compiles. [`src/_showcase.test.ts`](src/_showcase.test.ts) walks through the same examples as a runnable, type checked test file,
> asserting every result. Open it in an editor with twoslash query support (e.g. VS Code with the `orta.vscode-twoslash-queries` extension) to see
> every inferred type live.

`TSschema` works off of a JSON schema whose literal types are kept, such as a schema declared `as const`, and offers:

- [Code generation](#code-generation): getting a schema with its literal types into TypeScript, declared `as const` or generated from a `.json` file
  by the `tsschema` command,
- [Type inference](#type-inference): the type utilities, inferring names and value types from a schema at compile time, which everything at runtime is
  typed by, for building your own extensions of the runtime behaviour,
- [Runtime reflection](#runtime-reflection): navigating a schema at runtime - its definitions, their properties and paths into nested models - and
  describing their types, with every result fully typed,
- [Runtime validation](#runtime-validation): validating values against any part of a schema, as type guards of the types inferred from it.

A few terms used below:

- A **fragment** is any part of a schema that is a schema itself: the schema, a definition, a property, an `anyOf` member, an array's `items`, ...
- A **collection** is a schema defining named fragments, its **definitions** (models, enums, ...), in `$defs` (or, in drafts 4 to 7, `definitions`),
  or an OpenAPI document defining them in its `components.schemas` (or, in Swagger 2.0, `definitions`). Definitions reference one another as
  `{ $ref: '#/$defs/<name>' }` (or `{ $ref: '#/definitions/<name>' }`, `{ $ref: '#/components/schemas/<name>' }`).
- A **model** is a fragment with `properties` and `type: 'object'`, or with `properties` and no `type` at all. The latter is read as a model on
  purpose, though JSON Schema also accepts any value which is not an object for it; an explicit `type` other than `'object'` is not a model, and its
  `properties` are ignored.
- A **path** is a dot-separated list of property names, addressing a property of a nested model (e.g. `'mentor.age'`).
- A **constraint** is a validation keyword limiting the values of a type (`minimum`, `maxLength`, `format`, `maxItems`, ...), and an **annotation** a
  keyword describing a fragment (`title`, `description`, `default`, ...) or one of its **decorators**, listed by the `x-decorators` vendor keyword.

Schemas of JSON Schema drafts 4, 6, 7, 2019-09 and 2020-12 are all read alike, as one lenient superset of them, never by their `$schema`:

- a collection's definitions are read from `$defs`, or from `definitions` if it has no `$defs` (a `definitions` next to `$defs` is ignored, and so is
  any `#/definitions/<name>` reference into it, as is a `#/$defs/<name>` reference into a collection of `definitions`),
- a `$ref` names a definition by a single JSON pointer segment, unescaped (`#/$defs/a~1b` names `a/b`, `#/$defs/a~0b` names `a~b`), but not
  percent-decoded, and never points deeper than a definition,
- draft 4's boolean `exclusiveMinimum` / `exclusiveMaximum` are read as the draft 6+ numbers (see [Constraints and annotations](#constraints-and-annotations)),
- keywords next to a `$ref` apply in every draft, as in drafts 2019-09 and later (drafts 4 to 7 say to ignore them).

Tuples (an `items` array, `prefixItems`), `dependencies` / `dependentRequired` / `dependentSchemas`, `$id` based and dynamic references (`$anchor`,
`$dynamicRef`, `$recursiveRef`) and `if` / `then` / `else` are not read yet, and draft 3 is not supported (see [Roadmap](#roadmap)).

The schemas of OpenAPI documents are read the same way, again never by the document's version (see
[Schemas declared as const](#schemas-declared-as-const) for an example):

- an OpenAPI 3.0 or 3.1 document is a collection of its `components.schemas`, referenced as `#/components/schemas/<name>`, and a Swagger 2.0 document a
  collection of its `definitions` (a collection reads only one of `$defs`, `definitions` and `components.schemas`, in this order). The rest of the
  document (`openapi`, `info`, `paths`, ...) is its root fragment, which has no type (it is described as `unknown`),
- OpenAPI 3.0's `nullable: true` (and Swagger 2.0's `x-nullable: true`) reads as "or `null`", whatever else the fragment says: a nullable `enum` also
  accepts `null`, and so does a nullable `allOf` of a single `$ref` (as generators write a nullable reference). OpenAPI 3.0.3 only lets it extend a
  `type`, but this is how OpenAPI tools commonly read it. `nullable: false` changes nothing,
- OpenAPI's singular `example` is read as the single example of a fragment with no `examples`, and its `discriminator` as an annotation (see
  [Constraints and annotations](#constraints-and-annotations)).

These keywords are read in any schema, not only in OpenAPI documents. YAML documents and `$ref`s into other files are not supported yet (see
[Roadmap](#roadmap)).

The examples below all use this schema, kept in `schema.ts` next to them:

```ts showcase file=schema.ts
export const schema = {
  $defs: {
    Person: {
      type: 'object',
      properties: {
        name: { type: 'string', title: 'Full name', minLength: 1, 'x-decorators': [{ name: 'Required' }] },
        age: { type: 'integer', minimum: 0, format: 'int32' },
        role: { $ref: '#/$defs/Role' },
        mentor: { anyOf: [{ $ref: '#/$defs/Person' }, { type: 'null' }] },
      },
      required: ['name', 'age', 'role'],
    },
    Role: { enum: ['student', 'teacher'] },
  },
} as const;
export type Schema = typeof schema;
```

The same schema as JSON, drawn as a diagram of its definitions in [this documentation's showroom](https://ofzza.github.io/TSschema/):

```json showcase=jsonschema
{
  "$defs": {
    "Person": {
      "type": "object",
      "properties": {
        "name": {
          "type": "string",
          "title": "Full name",
          "minLength": 1,
          "x-decorators": [
            {
              "name": "Required"
            }
          ]
        },
        "age": {
          "type": "integer",
          "minimum": 0,
          "format": "int32"
        },
        "role": {
          "$ref": "#/$defs/Role"
        },
        "mentor": {
          "anyOf": [
            {
              "$ref": "#/$defs/Person"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": ["name", "age", "role"]
    },
    "Role": {
      "enum": ["student", "teacher"]
    }
  }
}
```

## Code generation

Everything `TSschema` infers comes from a schema's literal types. A schema declared in TypeScript keeps them when declared `as const`. A schema kept in
a `.json` file does not: TypeScript types a JSON import loosely (`"type": "object"` becomes `string`), so the `tsschema` command generates the types it
is missing.

### Schemas declared as const

`TSSchemaJSONSchema` represents any JSON schema, and `TSSchemaJSONCollection` a collection. Both make every property optionally read-only, so a schema
declared `as const` can be checked against them with `satisfies` without losing its literal types. Apply `satisfies` to the declared constant rather than
to the object literal itself, so keywords these types do not know about (newer drafts, vendor extensions) are not rejected as excess properties:

```ts showcase=ts
import type { TSSchemaJSONCollection } from '@ofzza/tsschema';

const people = { $defs: { Person: { type: 'object', properties: { name: { type: 'string' } } } } } as const;
const checkedPeople = people satisfies TSSchemaJSONCollection; // This will work

const invalid = { $defs: { Person: { type: 'text' } } } as const;
// @ts-expect-error This will fail at compile time
const checkedInvalid = invalid satisfies TSSchemaJSONCollection;

console.log(checkedPeople.$defs.Person.properties.name.type);
```

Schemas of earlier drafts are checked and read the same way (see [Usage](#usage)), e.g. a draft-07 collection of `definitions`, using draft 4's
boolean `exclusiveMinimum`, here read with `reflect` (see [Runtime reflection](#runtime-reflection)):

```ts showcase=ts
import { reflect, type TSSchemaJSONCollection } from '@ofzza/tsschema';

const legacy = {
  definitions: { Reading: { type: 'object', properties: { value: { type: 'number', minimum: 0, exclusiveMinimum: true } }, required: ['value'] } },
} as const;
const checkedLegacy = legacy satisfies TSSchemaJSONCollection; // This will work

const reading = reflect(checkedLegacy).getDefinition('Reading');
const readingValue = reading.typeDescriptor.properties.value.type.constraints; // { minimum: undefined, exclusiveMinimum: 0, … }

console.log(reading.name, readingValue.minimum, readingValue.exclusiveMinimum);
```

So are OpenAPI documents, e.g. an OpenAPI 3.0 document with `nullable` properties (see [Usage](#usage)):

```ts showcase=ts
import { reflect, type TSSchemaJSONCollection } from '@ofzza/tsschema';

const api = {
  openapi: '3.0.3',
  info: { title: 'Pets', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Pet: {
        type: 'object',
        properties: {
          name: { type: 'string', nullable: true, example: 'Tom' },
          owner: { allOf: [{ $ref: '#/components/schemas/Owner' }], nullable: true },
        },
        required: ['name', 'owner'],
      },
      Owner: { type: 'object', properties: { email: { type: 'string' } }, required: ['email'] },
    },
  },
} as const;
const checkedApi = api satisfies TSSchemaJSONCollection; // This will work

const pet = reflect(checkedApi).getDefinition('Pet');
const petValue: typeof pet.Type = { name: null, owner: { email: 'tom@example.com' } }; // This will work
// @ts-expect-error This will fail at compile time, `owner` is required (though it may be null)
const petWithoutOwner: typeof pet.Type = { name: 'Tom' };
const nameExamples = pet.getProperty('name').examples; // ['Tom']
const nameNullable = pet.getProperty('name').typeDescriptor.nullable; // true
const ownerEmail = pet.getProperty('owner.email').typeDescriptor.kind; // 'primitive'

console.log(petValue.owner?.email, nameExamples, nameNullable, ownerEmail);
```

### The tsschema command

The `tsschema` command, installed with the package, generates TypeScript files that keep the literal types of a JSON schema file. It requires Node 22 or
newer:

```sh
$ npx tsschema generate --models "src/**/*.schema.json"
```

It supports three output modes, selected with `--mode`:

- **`sidecar`** (default) generates `<name>.d.json.ts` next to `<name>.json`. TypeScript then uses it as the type of the JSON file itself, so you keep
  importing the `.json` file and its runtime value stays the JSON file's content. This requires `allowArbitraryExtensions` (TypeScript 5.0+):

  ```jsonc
  // tsconfig.json
  {
    "compilerOptions": { "allowArbitraryExtensions": true, "resolveJsonModule": true },
    // Only needed when tsc emits your code (not with a bundler): with a sidecar present, tsc no longer copies the .json file to outDir by itself
    "include": ["src/**/*.ts", "src/**/*.json"],
  }
  ```

- **`module`** generates `<name>.schema.ts`, exporting the schema as an `as const` value (checked against the `TSSchemaJSONCollection` /
  `TSSchemaJSONSchema` types with `satisfies`). It works with any TypeScript configuration, at the cost of copying the schema into your code.
- **`types`** generates `<name>.schema.ts`, exporting only the schema's type as `Schema`, for when the schema itself is not needed at runtime.

A JSON file whose name already is or ends with `schema` does not get the suffix twice: `schema.json` generates `schema.ts`, and `user.schema.json`
generates `user.schema.ts`. Two JSON files which would generate the same file (e.g. `user.json` and `user.schema.json` side by side) are refused.

With `--models`, a `Models` map type and a named type alias per definition are generated too: into `<name>.models.ts` in the `sidecar` mode (as
`module: nodenext` does not allow named imports from a JSON file), or into the `<name>.schema.ts` module otherwise. A definition whose name is not a valid
type alias name (e.g. `kebab-name`) is only available as `Models['kebab-name']`. A schema which is not a collection gets a single `Model` type instead.

With `src/people.json` containing the schema above, `npx tsschema generate --models src/people.json` lets you write:

```ts
import schema from './people.json' with { type: 'json' };
import type { Person } from './people.models.js';
import { reflect, type TSSchemaFragment, type TSSchemaType } from '@ofzza/tsschema';

type Role = TSSchemaType<TSSchemaFragment<typeof schema, 'Role'>>; // 'student' | 'teacher'

const person: Person = { name: 'Ada', age: 36, role: 'teacher' }; // This will work
const role: Role = 'principal'; // This will fail at compile time
const age = reflect(schema).getDefinition('Person').getProperty('age'); // This will work, reflecting the JSON file's content
```

For complete generated output, see this repository's test fixtures, generated from [`res/schema.json`](res/schema.json) with `--models` and
`--enums`: the `sidecar` mode's [`schema.d.json.ts`](res/sidecar/schema.d.json.ts), [`schema.models.ts`](res/sidecar/schema.models.ts) and
[`schema.enums.ts`](res/sidecar/schema.enums.ts), the `module` mode's [`schema.ts`](res/module/schema.ts), and the `types` mode's
[`schema.ts`](res/types/schema.ts) with its `as const` object enums (`--enums=object`) in [`schema.enums.ts`](res/types/schema.enums.ts).

[`res/schema.json`](res/schema.json 'showcase=jsonschema block')

Generated files have to be regenerated whenever their JSON file changes, so:

- run `tsschema generate` before building or type checking (e.g. from a `prebuild` npm script), or keep `tsschema generate --watch` running while
  working. Watching covers the directories of the matched files and the fixed part of each pattern; restart it after adding a new directory,
- commit the generated files, and run `tsschema generate --check` in CI, which exits with `1` if any of them is out of date.

A missing sidecar is caught at compile time, since the loosely typed JSON is rejected by the utilities, but a stale one is not. `tsschema` refuses to
overwrite a file it did not generate. Run `npx tsschema --help` for all options, including `--out-dir` and `--import-from`.

### Enums

With `--enums`, the enums a collection defines in `$defs` (or `definitions`) are generated as runtime values too, into a separate `<name>.enums.ts` file, keeping them
apart from the types. Each is re-exported by name from `<name>.schema.ts` in the `module` and `types` modes, or from `<name>.models.ts` in the `sidecar`
mode with `--models` (a `.d.json.ts` declaration file can not re-export values; without `--models`, import `<name>.enums.ts` directly). An enum takes
the place of its definition's `--models` type alias. Enums are recognised as `TSschema`'s [type descriptors](#type-descriptors) describe them: an
`enum`, with its members named by `x-enumNames` if it is given, or a `oneOf` of `const`s, named by their `title`s.

With `src/people.json` containing the schema above, `npx tsschema generate --models --enums src/people.json` also generates `src/people.enums.ts`:

```ts
export enum Role {
  student = 'student',
  teacher = 'teacher',
}
```

which lets you write:

```ts
import { Role, type Person } from './people.models.js';

const teacher: Person = { name: 'Ada', age: 36, role: Role.teacher }; // This will work
const student: Role = 'student'; // This will fail at compile time
```

TypeScript `enum`s come with caveats, so `--enums object` generates an `as const` object with a type of the same name instead (`export const Role =
{ student: 'student', teacher: 'teacher' } as const;` and `export type Role = (typeof Role)[keyof typeof Role];`):

- an `enum` is not erasable syntax: Node's built-in TypeScript type stripping, and the `erasableSyntaxOnly` compiler option, reject it,
- the inferred model types keep using the enum's values (`role: 'student' | 'teacher'`). An enum member fits wherever its value does, and a number
  fits a numeric enum, but a string does not fit a string enum, so a value read from a model has to be cast to it. The type of an `as const` object
  is the union of its values, which fits both ways.

Only the enums defined in `$defs` (or `definitions`) are generated, as an enum used inline (e.g. the `propertyNames` of a record) has no name to generate it under. An
enum whose values TypeScript can not hold as members (values other than strings and numbers, duplicate names, or names which are numbers, such as
those of `enum: [1, 2]` without `x-enumNames`) is not generated, and keeps its type alias. A `null` value is left out of the enum, so a nullable
enum's inferred type is the enum's type or `null`.

### Programmatic use

The same code generation is available programmatically, from `@ofzza/tsschema/codegen`: `generateFiles(sourcePath, json, options)` returns the
generated files without touching the file system, and `generate(sourcePaths, options)` writes them (or, with `check: true`, only reports which are
stale). Their options mirror the command's: `mode`, `models`, `enums` (`'enum'` or `'object'`, typed `TSSchemaCodegenEnums`), `outDir` and
`importFrom`. Like the command, it requires Node 22 or newer.

```ts
import { generate, generateFiles } from '@ofzza/tsschema/codegen';

const json = { $defs: { Person: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } } };

const files = generateFiles('src/people.json', json, { mode: 'module', models: true }); // [{ path: 'src/people.schema.ts', content: '// Generated by TSschema …' }]
const sidecar = generateFiles('src/people.json', json, { models: true }).map((file) => file.path); // ['src/people.d.json.ts', 'src/people.models.ts']

const result = generate(['src/people.json'], { models: true, check: true }); // { files: [{ path: 'src/people.d.json.ts', source: 'src/people.json', status: 'stale' }, …] }
const stale = result.files.some((file) => file.status === 'stale'); // This will work
```

## Type inference

The type utilities infer everything [runtime reflection](#runtime-reflection) and [validation](#runtime-validation) are typed by, from a schema alone,
at compile time. Use them directly to type your own code
working with a schema, e.g. extensions or overrides of the runtime behaviour, with full IDE support. They are all type-only:

```ts
import type { TSSchemaCollection, TSSchemaFragment, TSSchemaProperty, TSSchemaName, TSSchemaType } from '@ofzza/tsschema';
```

Most of them work with **wrappers**: a wrapper holds on to a fragment (or a property) together with its context - the collection it came from, its name
and, for a property, its parent model - so that any `$ref` it contains can be resolved later.

### TSSchemaCollection

`TSSchemaCollection<TCollection>` wraps a collection. Anywhere a collection is accepted below, its wrapper can be used in its place (and so can any other
wrapper, standing in for the collection it came from):

```ts showcase=ts view=source
import type { TSSchemaCollection } from '@ofzza/tsschema';
import type { Schema } from './schema.js';

type People = TSSchemaCollection<Schema>; // This will work
```

### TSSchemaFragment

`TSSchemaFragment<TCollection, TName>` wraps the definition named `TName` of a collection, together with the collection and its name. The name is
checked against the collection. A union of names wraps each named definition, and omitting the name wraps every definition, both resulting in a union of
wrappers:

```ts showcase=ts view=source
import type { TSSchemaCollection, TSSchemaFragment } from '@ofzza/tsschema';
import type { Schema } from './schema.js';

type People = TSSchemaCollection<Schema>;

type Person = TSSchemaFragment<People, 'Person'>; // This will work
type PersonOrRole = TSSchemaFragment<Schema, 'Person' | 'Role'>; // This will work
type AnyFragment = TSSchemaFragment<Schema>; // This will work
// @ts-expect-error This will fail at compile time
type Teacher = TSSchemaFragment<People, 'Teacher'>;
```

`TSSchemaFragment<TFragment>` wraps a fragment given directly. It has no collection to resolve its `$ref`s against:

```ts showcase=ts view=source
import type { TSSchemaFragment } from '@ofzza/tsschema';
import type { Schema } from './schema.js';

type StandalonePerson = TSSchemaFragment<Schema['$defs']['Person']>; // This will work
```

### TSSchemaProperty

`TSSchemaProperty` wraps a property of a model, together with the model and, when known, the model's name and collection. The property can be addressed:

- from a collection, by model and property name: `TSSchemaProperty<TCollection, TModelName, TName>`,
- from a fragment wrapper, by property name: `TSSchemaProperty<TFragmentWrapper, TName>`,
- from a model given directly, by property name: `TSSchemaProperty<TModel, TName>` (with no collection to resolve its `$ref`s against).

Names are checked against the schema. As with `TSSchemaFragment`, a union of names wraps each named property, and omitting the name wraps every property:

```ts showcase=ts view=source
import type { TSSchemaFragment, TSSchemaProperty } from '@ofzza/tsschema';
import type { Schema } from './schema.js';

type Person = TSSchemaFragment<Schema, 'Person'>;

type PersonName = TSSchemaProperty<Person, 'name'>; // This will work
type PersonAge = TSSchemaProperty<Schema, 'Person', 'age'>; // This will work
type StandalonePersonRole = TSSchemaProperty<Schema['$defs']['Person'], 'role'>; // This will work
type AnyPersonProperty = TSSchemaProperty<Schema, 'Person'>; // This will work
// @ts-expect-error This will fail at compile time
type PersonEmail = TSSchemaProperty<Person, 'email'>;
```

A fragment which is not a model has no properties to wrap. A model given directly with no name is itself wrapped as a property, e.g. for an inline
nested model.

In place of a property name, a dot-separated path addresses a property of a nested model. The property is wrapped together with that nested model,
exactly as if it had been addressed from it directly. A path goes into a nested model given inline or by `$ref`, through every member of an `anyOf`,
`oneOf` or `allOf` (e.g. a nullable reference), through the `items` of an array, and into the `object` or `array` part of a `type` array (e.g. a
nullable model, `type: ['object', 'null']`):

```ts showcase=ts view=source
import type { TSSchemaFragment, TSSchemaProperty } from '@ofzza/tsschema';
import type { Schema } from './schema.js';

type Person = TSSchemaFragment<Schema, 'Person'>;

type MentorName = TSSchemaProperty<Person, 'mentor.name'>; // This will work, same as TSSchemaProperty<Schema, 'Person', 'name'>
type MentorMentorAge = TSSchemaProperty<Schema, 'Person', 'mentor.mentor.age'>; // This will work
// @ts-expect-error This will fail at compile time
type MentorEmail = TSSchemaProperty<Person, 'email.address'>;
```

Only a path's first segment is checked at compile time: a recursive schema (`Person.mentor` → `Person`) has infinitely many valid paths, so they can not
all be listed (for the same reason, [TSSchemaName](#tsschemaname) infers no paths). A path which does not address a property further down (e.g.
`'mentor.email'`, or `'name.length'` into a property which is not a model) infers `never`. A path into an object whose shape is not known (an object
with no `properties`, a `$ref` with no collection to resolve it against, or an array with no single schema `items`) wraps a property of type `unknown`.

### TSSchemaName

`TSSchemaName<T>` infers the names addressable within what it is given:

- a collection infers the names of its definitions,
- a model, a fragment wrapper or a property wrapper infers the names of the (parent) model's properties,
- a wrapper of a fragment which is not a model infers `never`.

It infers direct names only, never dot-separated paths into nested models: a recursive schema (`Person.mentor` → `Person`) has infinitely many of them.
Paths can still address properties, see [TSSchemaProperty](#tsschemaproperty).

```ts showcase=ts
import type { TSSchemaFragment, TSSchemaProperty, TSSchemaName } from '@ofzza/tsschema';
import type { Schema } from './schema.js';

type PersonAge = TSSchemaProperty<Schema, 'Person', 'age'>;

type DefinitionName = TSSchemaName<Schema>; // 'Person' | 'Role'
type PropertyName = TSSchemaName<TSSchemaFragment<Schema, 'Person'>>; // 'name' | 'age' | 'role' | 'mentor'
type SiblingPropertyName = TSSchemaName<PersonAge>; // 'name' | 'age' | 'role' | 'mentor'
type RoleName = TSSchemaName<TSSchemaFragment<Schema, 'Role'>>; // never

const definitionName: DefinitionName = 'Person';
const siblingPropertyName: SiblingPropertyName = 'mentor';
console.log(definitionName, siblingPropertyName);
```

### TSSchemaType

`TSSchemaType<T, TCollection?>` infers the value type of what it is given:

- a property wrapper infers the type of the property (not of its parent model),
- a fragment wrapper or a fragment given directly infers the type of the fragment.

`$ref`s resolve against the wrapper's own collection, unless a collection is passed explicitly as the second argument, which takes precedence. A
fragment given directly, or wrapped with no collection, only resolves `$ref`s against an explicitly passed collection. Otherwise each of its `$ref`s
infers `unknown`.

Sibling keywords narrow each other (e.g. `type: 'integer'` with an `enum`), `allOf` infers the intersection of its members, and `anyOf` / `oneOf` the
union of their members (a type can not tell "exactly one" from "at least one", so `oneOf` infers the same as `anyOf`).

A model's properties listed in its `required` keyword are required, and all other properties are optional (`key?:`). So a model with no `required`
infers every property as optional, as does one whose `required` is not a list of literal names. The type of a property itself never includes
`undefined`: whether it may be missing is up to its model. Here, `mentor` is not listed in `required`:

```ts showcase=ts
import type { TSSchemaFragment, TSSchemaProperty, TSSchemaType } from '@ofzza/tsschema';
import type { Schema } from './schema.js';

type Person = TSSchemaFragment<Schema, 'Person'>;
type PersonAge = TSSchemaProperty<Schema, 'Person', 'age'>;
type MentorMentorAge = TSSchemaProperty<Schema, 'Person', 'mentor.mentor.age'>;
type StandalonePersonRole = TSSchemaProperty<Schema['$defs']['Person'], 'role'>;

type PersonType = TSSchemaType<Person>; // { name: string; age: number; role: 'student' | 'teacher'; mentor?: PersonType | null }
type AgeType = TSSchemaType<PersonAge>; // number
type MentorAgeType = TSSchemaType<MentorMentorAge>; // number
type RoleType = TSSchemaType<TSSchemaProperty<Schema, 'Person', 'role'>>; // 'student' | 'teacher'
type UnresolvedRoleType = TSSchemaType<StandalonePersonRole>; // unknown
type ResolvedRoleType = TSSchemaType<StandalonePersonRole, Schema>; // 'student' | 'teacher'

const ada: PersonType = { name: 'Ada', age: 36, role: 'teacher' }; // This will work
// @ts-expect-error This will fail at compile time
const nameless: PersonType = { age: 36, role: 'teacher' };
// @ts-expect-error This will fail at compile time
const role: RoleType = 'principal';

console.log(ada);
```

## Runtime reflection

`reflect(schema)` reflects a schema, from which its definitions and their properties are reflected in turn. Each reflection is typed by the part of the
schema it reflects, so names are checked and value types inferred, exactly as by the [type utilities](#type-inference).

### reflect

`reflect` reflects a schema's root. For a collection, it gives access to the collection's definitions by name:

```ts showcase=ts
import { reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const root = reflect(schema); // This will work
const definitionNames = root.definitionNames; // ['Person', 'Role']

console.log(definitionNames);
```

### Definitions

`getDefinition(name)` reflects a definition of the collection, from any reflection of the same schema. The name is checked against the collection, and
`Type` (used as `typeof reflection.Type`, it holds no value) infers the definition's value type:

```ts showcase=ts
import { reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const root = reflect(schema);

const person = root.getDefinition('Person'); // This will work
const personName = person.name; // 'Person'
type PersonValue = typeof person.Type; // { name: string; age: number; role: 'student' | 'teacher'; mentor?: PersonValue | null }
// @ts-expect-error This will fail at compile time
const teacher = root.getDefinition('Teacher');

console.log(personName);
```

### Properties and paths

`getProperty(name)` reflects a property of a model, and `getProperty(path)` a property of a nested model. A property reflection knows its `name`, its
`parent` (the reflection it was looked up from, or for a path the property the path leads through) and whether it is `required` by its model:

```ts showcase=ts
import { reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const person = reflect(schema).getDefinition('Person');

const propertyNames = person.propertyNames; // ['name', 'age', 'role', 'mentor']
const personAge = person.getProperty('age'); // This will work
const ageRequired = personAge.required; // true
type AgeValue = typeof personAge.Type; // number

const mentorAge = person.getProperty('mentor.age'); // This will work, through the nullable reference
const mentor = mentorAge.parent; // the same property as person.getProperty('mentor')
const mentorRequired = mentor.required; // false
const nameLength = person.getProperty('name.length'); // undefined, as `name` is not a model
// @ts-expect-error This will fail at compile time
const email = person.getProperty('email');

console.log(propertyNames, ageRequired, mentor.name, mentorRequired, nameLength);
```

Properties are looked up in every model the reflected part of the schema leads to: through `$ref`s, every member of an `anyOf`, `oneOf` or `allOf` (e.g.
a nullable reference, as `mentor` above, or a nullable model, `type: ['object', 'null']`), and the `items` of an array. A property defined by several of
those models (e.g. both members of an `anyOf`) is reflected once, as a property which is required only if every model requires it. A name containing a
dot which a model defines as is wins over a path. Only a path's first segment is checked at compile time, as a recursive schema (`Person.mentor` →
`Person`) has infinitely many valid paths; a path which does not lead to a property reflects `undefined`. Within an object whose properties are not known (an
object with no `properties`, a `$ref` which can not be resolved, or an array with no single schema `items`), any name is a property of type `unknown`.

### Type descriptors

Every reflection's `typeDescriptor` describes its type at runtime: what `Type` infers at compile time, as a tree of plain objects told apart by their
`kind` - `unknown`, `const`, `enum`, `primitive`, `null`, `array`, `record` (an object with no `properties`), `model`, `reference`, `anyOf`, `allOf`,
`oneOf` and `not`. Every kind also has a `nullable` flag, and a model holds each property as whether it is `required`, its `type` and its `annotations`
(see [Constraints and annotations](#constraints-and-annotations)). Like everything else, it is typed by the schema, down to its literal kinds, values,
property names and flags:

```ts showcase=ts
import { reflect, type TSSchemaTypeDescriptor } from '@ofzza/tsschema';
import { schema } from './schema.js';

const person = reflect(schema).getDefinition('Person');

const personType = person.typeDescriptor; // { kind: 'model', properties: { name: …, age: …, role: …, mentor: … }, required: ['name', 'age', 'role'], constraints: { … }, nullable: false }
const age = personType.properties.age; // { required: true, type: { kind: 'primitive', type: 'integer', constraints: { minimum: 0, … }, nullable: false }, annotations: { … } }
const roleType = personType.properties.role.type; // { kind: 'reference', name: 'Role', target: { kind: 'enum', … }, nullable: false }
const roleNames = roleType.target.names; // ['student', 'teacher']
const mentorType = personType.properties.mentor.type; // { kind: 'reference', name: 'Person', target: …, nullable: true }
// @ts-expect-error This will fail at compile time
const emailType = personType.properties.email;

function typeName(descriptor: TSSchemaTypeDescriptor): string {
  switch (descriptor.kind) {
    case 'primitive':
      return descriptor.type; // This will work, `kind` narrows the descriptor
    case 'reference':
      return descriptor.name;
    case 'array':
      return `${typeName(descriptor.items)}[]`;
    default:
      return descriptor.kind;
  }
}

console.log(personType.kind, age.required, typeName(age.type), roleType.name, roleNames, mentorType.nullable);
```

`null` alongside other types is not described as an alternative but by `nullable`: `type: ['string', 'null']`, `anyOf: [{ type: 'string' }, { type:
'null' }]` and `enum: ['a', null]` are a nullable string, a nullable string and a nullable enum of `'a'`; `null` alone is the `null` kind (always
`nullable`). An `anyOf` (or `allOf`) is also nullable if any (every) member is, and a `oneOf` if exactly one is, but `null` is never taken out of a
`oneOf`, where it would change what the schema accepts. `nullable` only says what is stated where the descriptor is used: a reference is nullable if
`null` is next to it, whatever the referenced definition says, and `unknown` (which accepts anything) and `not` are not, unless `null` is next to
them.

A `$ref` is described by the definition's name and, lazily on access, its `target`: the same descriptor as the definition's own (within one reflected
schema), so a recursive schema (`Person.mentor` → `Person`) is described without recursing forever. An `enum` names its values by an `x-enumNames`
keyword next to it, or else each value by itself; a `oneOf` of `const` fragments only (e.g. `oneOf: [{ const: 0, title: 'Quiz' }, …]`) is described as
an `enum` too, named by each fragment's `title`. A fragment with several keywords is described as an implicit `allOf` of them (`implicit: true`),
except that an `enum` or `const` absorbs the `type` next to it, and a `type` array naming several types other than `null` as an implicit `anyOf` of
them. Tuples are not described yet (an array of `unknown` items), nor `additionalProperties` (a `record` of `unknown` values).

### Constraints and annotations

Validation keywords are kept as the `constraints` of the type descriptors they apply to, as JSON Schema applies most of them only to values of one type:
a `primitive` number (`minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, draft 4's boolean `exclusiveMinimum` /
`exclusiveMaximum` read as the draft 6+ numbers, which leaves no `minimum` / `maximum`) or string (`minLength`, `maxLength`, `pattern`,
`contentEncoding`), an `array` (`minItems`, `maxItems`, `uniqueItems`), and a `record` or `model` (`minProperties`, `maxProperties`). `format` applies
to values of any type (JSON Schema predefines string formats only, but allows custom ones, e.g. `int32` or `decimal` for a number), so every one of
these holds it, a `boolean` nothing else. Every keyword is always there, `undefined` if the schema has none, and a `type` array naming several types
gives each of them only its own (and `format`):

```ts showcase=ts
import { reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const personType = reflect(schema).getDefinition('Person').typeDescriptor;

const ageConstraints = personType.properties.age.type.constraints; // { minimum: 0, maximum: undefined, …, format: 'int32' }
const nameConstraints = personType.properties.name.type.constraints; // { minLength: 1, maxLength: undefined, pattern: undefined, … }
// @ts-expect-error This will fail at compile time, a number has no `maxLength`
const ageMaxLength = ageConstraints.maxLength;

console.log(ageConstraints.minimum, ageConstraints.format, nameConstraints.minLength);
```

Annotations describe where a fragment is used rather than its type, so they are read from the fragment itself, never through a `$ref` (a property's
`title` next to a `$ref` is the property's, not the definition's). Every reflection has its `annotations`, and each of them as a getter of its own:
`title`, `description`, `default`, `deprecated`, `examples` (or else OpenAPI's `example`, as the single example), `discriminator` (each `undefined` if
the fragment has none) and `decorators` (an empty array if it has none). A model's type descriptor holds the `annotations` of each of its properties
too:

```ts showcase=ts
import { reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const person = reflect(schema).getDefinition('Person');
const personType = person.typeDescriptor;

const nameProperty = person.getProperty('name');
const nameTitle = nameProperty.title; // 'Full name'
const nameDecorators = nameProperty.decorators; // [{ name: 'Required', arguments: {}, properties: {} }]
const nameAnnotations = personType.properties.name.annotations; // { title: 'Full name', description: undefined, …, decorators: [{ name: 'Required', … }] }
const roleTitle = person.getProperty('role').title; // undefined

console.log(nameTitle, nameDecorators, nameAnnotations.title, roleTitle);
```

Decorators are listed by the `x-decorators` vendor keyword, as written by the sibling [DotNetSchema](https://github.com/ofzza/DotNetSchema) project
for the .NET attributes of a type or property: each by its `name`, the `arguments` it was constructed with, and the `properties` it was initialized with
(both empty objects if there are none). A property found in several models (e.g. both members of an `anyOf`) has no annotations of its own: look them up
on each model's property instead.

A `discriminator` is OpenAPI's, telling which alternative of a `oneOf` / `anyOf` (or which of the definitions extending it through `allOf`) a value is
of, by the value of one of its properties: its `propertyName`, and the `mapping` of that property's values to the alternatives' schemas, as declared (an
empty object if there is none). Swagger 2.0's form, the property's name alone, is read as a discriminator with no mapping.

Neither constraints nor annotations change the value types inferred by `Type` or the [type utilities](#type-inference), by design: TypeScript can not
express most constraints (string lengths, patterns, number ranges), and the ones it could (e.g. a `format` as a template literal type, or `minItems` as a
tuple) would make plain `string`s or arrays no longer assignable, and grow costly to check.

### Exported types

The reflection classes (`TSSchemaFragmentReflection`, `TSSchemaDefinitionReflection` and `TSSchemaPropertyReflection`) are exported as types only, for
annotating your own code: create reflections with `reflect`, and check what a reflection is by its properties rather than with `instanceof`. The type
descriptor types (`TSSchemaTypeDescriptor`, one per kind, e.g. `TSSchemaModelTypeDescriptor`, and `TSSchemaModelPropertyDescriptor`) are exported as
types too, and so are their constraints (`TSSchemaConstraints`, the `format` every kind of constraints extends, and one per kind of values, e.g.
`TSSchemaNumberConstraints`) and the annotations (`TSSchemaAnnotations`, `TSSchemaDecoratorDescriptor` and the `TSSchemaDecoratorValue` of its
arguments and properties, and `TSSchemaDiscriminatorDescriptor`).

### Coming next

Reflection currently navigates and describes a schema. Still to come:

- the `readOnly` and `writeOnly` keywords,
- tuples and `additionalProperties`, in the type utilities and type descriptors alike.

## Runtime validation

Every [reflection](#runtime-reflection) validates values against the fragment it reflects, by the keywords the reflection reads (the same keywords its
type and type descriptor are inferred from), resolving every `$ref` through the collection. A property's reflection validates the property's value
only, and whether it must be present is checked by its model.

### isValid and validate

`isValid(value)` is a type guard, stopping at the first failure: a valid value is narrowed to the type inferred from the fragment. `validate(value)`
lists every failure instead (an empty array if there is none), each by the JSON pointer of the failing value (`path`, `''` for the value itself), the
`keyword` it failed, and a short `message`:

```ts showcase=ts
import { reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const person = reflect(schema).getDefinition('Person');
const value: unknown = JSON.parse('{ "name": "Ada", "age": 36, "role": "teacher", "mentor": null }');

const valid = person.isValid(value); // true
if (person.isValid(value)) {
  const checkedAge = value.age; // This will work, `value` is a `Person` here, so `checkedAge` is a number
}
// @ts-expect-error This will fail at compile time, `value` is still `unknown` outside of the check
const uncheckedAge = value.age;

const errors = person.validate({ name: '', age: -1, role: 'admin', mentor: { age: 1.5 } });
// [{ path: '/name', keyword: 'minLength', … }, { path: '/age', keyword: 'minimum', … }, { path: '/role', keyword: 'enum', … },
//  { path: '/mentor', keyword: 'required', … }, …, { path: '/mentor/age', keyword: 'type', message: 'must be integer' }]
const nameErrors = person.getProperty('name').validate(''); // [{ path: '', keyword: 'minLength', message: 'must NOT have fewer than 1 characters' }]

console.log(valid, errors, nameErrors);
```

### How values are read

A value is validated as JSON Schema says, with these readings, which keep `isValid` sound (it never accepts a value its inferred type rejects):

- only JSON values are valid against a schema with a type: `undefined`, functions, `NaN`, infinities and instances of classes (a `Date`) are not,
- properties a model does not define are allowed (its inferred type is closed, but a value with more properties is still assignable to it), and every
  name its `required` lists is required, even one it does not define,
- a fragment with `properties` and no `type` is a model, so it only accepts objects, and OpenAPI's `nullable` accepts `null` on any fragment (see
  [Usage](#usage)),
- `oneOf` accepts a value valid against exactly one of its members, and the boolean schema `false` no value at all,
- string lengths count characters (code points), a `pattern` is an unanchored regular expression with the `u` flag (an invalid one fails every
  value), `multipleOf` tolerates floating point error (`0.3` is a multiple of `0.1`), and `const`, `enum` and `uniqueItems` compare values as JSON
  (objects whatever their key order),
- keywords the reflection does not read are ignored, as they are by type inference: tuples, `additionalProperties`, `contentEncoding`, ... A `$ref`
  which can not be resolved accepts every value, as its type is `unknown`.

### Formats

No `format` is checked by default: pass checkers by format name as the `formats` option, each returning whether a value is of its format:

```ts showcase=ts
import { reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const age = reflect(schema).getDefinition('Person').getProperty('age');
const isInt32 = (value: unknown) => Number.isInteger(value) && Math.abs(value as number) < 2 ** 31;

const unchecked = age.isValid(2 ** 40); // true, `int32` is not checked
const checked = age.isValid(2 ** 40, { formats: { int32: isInt32 } }); // false

console.log(unchecked, checked);
```

### Other validators

To validate with another validator (e.g. [Ajv](https://ajv.js.org/), compiled from the same schema), `asTypeGuard(reflection, validator)` turns any
function returning whether a value is valid into a type guard of the reflection's type. Only the type comes from the reflection, so the guard is only
as sound as the validator agrees with it. Validators following the JSON Schema specification strictly do not, in a few places: they accept any value
which is not an object for a fragment with `properties` and no `type`, ignore the keywords next to a `$ref` in drafts 4 to 7, and do not read
OpenAPI's `nullable`.

```ts showcase=ts
import { asTypeGuard, reflect } from '@ofzza/tsschema';
import { schema } from './schema.js';

const person = reflect(schema).getDefinition('Person');
const validator = (value: unknown) => typeof value === 'object' && value !== null; // e.g. `new Ajv().compile(schema.$defs.Person)`
const isPerson = asTypeGuard(person, validator);

const value: unknown = { name: 'Ada', age: 36, role: 'teacher' };
if (isPerson(value)) {
  const role = value.role; // This will work, `role` is 'student' | 'teacher'
}

console.log(isPerson(value));
```

### Exported types

The errors `validate` lists (`TSSchemaValidationError`) and the options of `isValid` and `validate` (`TSSchemaValidationOptions`) are exported as
types only.

# Roadmap

What is still to come, by feature (what is available is documented in [Usage](#usage)). Every keyword supported later is validated too, as it comes:

- **Code generation** - fuller model generation, beyond the type aliases of `--models` and the enums of `--enums`.
- **Type inference** - the `readOnly` and `writeOnly` keywords, tuples and `additionalProperties`.
- **Runtime reflection** - the same keywords, in reflections and type descriptors alike.
- **JSON schema versions** - tuples in both forms (`prefixItems` versus `items` / `additionalItems`), `dependencies` versus `dependentRequired` /
  `dependentSchemas`, vendor keywords (`x-decorators`, `x-enumNames`) versus their 2020-12 equivalents, `$id` based and dynamic references
  (`$anchor`, `$dynamicRef`, `$recursiveRef`), `if` / `then` / `else`, and draft 3.
- **OpenAPI** - YAML documents in code generation, `$ref`s across files, and nested `$defs` / `$id` in OpenAPI 3.1 component schemas.
- **Multiple files and URLs** - loading a schema from more than one file or URL, synchronously or asynchronously, resolving `$ref`s across them: every
  `$ref` must point into the same schema's definitions for now.

# Development

- `npm run build` - cleans `dist/` (`npm run clean`), then compiles `src/` into it, emitting declarations. Also run on `prepare`, so a local `npm install` builds too.
- `npm run dev` - the same, in watch mode.
- `npm run fixtures` - builds, then regenerates the test fixtures from the JSON schemas in `res/` with the built `tsschema` command: copies of the JSON
  files with their sidecars, model types and enums into `res/sidecar/`, and the `module` / `types` mode outputs (with their enums) into `res/module/` /
  `res/types/`. Run it after changing a fixture or the code generation; the tests fail while any generated fixture is out of date.
- `npm test` - runs every `test:*` script.
  - `npm run test:unit` - a single Vitest invocation that executes test files, runs their runtime expectations, and type checks them, reporting type errors as test failures.
- `npm run showroom` - previews the [showroom](https://ofzza.github.io/TSschema/) (this documentation, built by [`showroom`](https://www.npmjs.com/package/@ofzza/showroom)) locally, updating it as the documentation changes. It runs with
  `--trust`, as building the showcases runs this repository's code.
- `npm run ci` - runs every `ci:*` script: build, the showroom check (its configuration, links and showcases), ESLint, Prettier and the tests. This is what GitHub Actions runs on every pull request targeting `master` or `develop` and on every push to either, against Node 22 and 24. It also runs on `prepublishOnly`, so `npm publish` refuses to publish a failing build.

To release a new version, follow the checklist and steps in [PUBLISH.md](PUBLISH.md).

# Contributing

For reporting issues, contribution workflow and branching, see [CONTRIBUTE.md](./CONTRIBUTE.md).

MIT - see [LICENSE](./LICENSE).
