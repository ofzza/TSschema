/**
 * Showcase of the internal JSON schema fragment type utilities, the building blocks every public type in `src/schema/` is built from. Never public: meant
 * for understanding the inner workings of the library before changing them (see CONTRIBUTE.md).
 *
 * - Hover any `// ^?` comment in an editor with twoslash query support (VS Code: the recommended `orta.vscode-twoslash-queries` extension) to see the
 *   type inferred for the identifier above it. Every `// ^?` is followed by a plain comment stating the same type, for editors without it.
 * - Every claim is asserted with `AssertTypeEquality`, so this file fails `npm test` the moment the utilities stop behaving as shown.
 * - This layer is type-only, so there is little to see at runtime; the few runtime values are each followed by a `// Breakpoint:` comment.
 */

import { describe, it, expect } from 'vitest';
import type { AssertTypeEquality } from '@ofzza/tsstd';
import type {
  JSONSchemaArrayTypeFragmentType,
  JSONSchemaCollection,
  JSONSchemaConstFragmentType,
  JSONSchemaEnumFragmentType,
  JSONSchemaFragmentIsArrayType,
  JSONSchemaFragmentIsCollection,
  JSONSchemaFragmentIsModel,
  JSONSchemaFragmentIsPrimitiveType,
  JSONSchemaDefinitionName,
  JSONSchemaDefinitions,
  JSONSchemaDefinitionsPath,
  JSONSchemaFragmentPropertyName,
  JSONSchemaFragmentType,
  JSONSchemaFragmentTypeBranch,
  JSONSchemaModelFragmentType,
  JSONSchemaPrimitiveTypeFromName,
  JSONSchemaPrimitiveTypeFragmentType,
  JSONSchemaReferenceDefinitionName,
  JSONSchemaReferenceFragmentType,
} from './index.js';

/**
 * The schema the examples below work with
 */
const schema = {
  $defs: {
    Person: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        nickname: { type: ['string', 'null'] },
        role: { $ref: '#/$defs/Role' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['name', 'role', 'tags'],
    },
    Role: { enum: ['student', 'teacher'] },
  },
} as const;
type Schema = typeof schema;

describe('Showcase', () => {
  // Internal showcase of src/schema/JSONSchema/, the JSON schema base of the type layer, walking through its utilities in the order they build on each other.
  // Every example works on the small inline `as const` collection above (a model with a nullable, a referenced and an array property, plus an enum), so each
  // inferred type stays short enough to read in a `// ^?` query.
  describe('JSONSchema type utilities', () => {
    // Each nested describe shows one group of utilities; src/reflection/JSONSchema/_showcase.test.ts walks through their runtime mirror, the fragment facets.
    describe('Collections and their fragments', () => {
      // Collections (CollectionFragment.ts): telling one apart, its definitions and their names, from `$defs`, a draft 4 to 7 (or Swagger 2.0) `definitions`,
      // or an OpenAPI 3 document's `components.schemas`.
      it('Tells a collection (a schema with $defs) apart from a fragment, and gets its definition names', () => {
        type IsCollection = JSONSchemaFragmentIsCollection<Schema>;
        //   ^?
        // IsCollection: true
        expect(true satisfies AssertTypeEquality<IsCollection, true>).toBe(true);
        type FragmentName = JSONSchemaDefinitionName<Schema>;
        //   ^?
        // FragmentName: 'Person' | 'Role'
        expect(true satisfies AssertTypeEquality<FragmentName, 'Person' | 'Role'>).toBe(true);

        const checked = schema satisfies JSONSchemaCollection;
        // Breakpoint: inspect `checked`, the schema itself: these utilities are all compile-time, with nothing to compute at runtime
        expect(checked).toBe(schema);
      });

      it('Reads the definitions of a draft 4 to 7 collection from `definitions`, unless it has `$defs`', () => {
        type Draft7 = { readonly definitions: { readonly Role: { readonly enum: readonly ['student', 'teacher'] } } };
        type Path = JSONSchemaDefinitionsPath<Draft7>;
        //   ^?
        // Path: 'definitions'
        expect(true satisfies AssertTypeEquality<Path, 'definitions'>).toBe(true);
        type Definitions = JSONSchemaDefinitions<Draft7>;
        //   ^?
        // Definitions: { readonly Role: { readonly enum: readonly ['student', 'teacher'] } }
        expect(true satisfies AssertTypeEquality<Definitions, Draft7['definitions']>).toBe(true);
        type Both = JSONSchemaDefinitionName<Schema & { readonly definitions: { readonly Ignored: {} } }>;
        //   ^?
        // Both: 'Person' | 'Role'
        expect(true satisfies AssertTypeEquality<Both, 'Person' | 'Role'>).toBe(true);
      });

      it('Reads the definitions of an OpenAPI 3 document from `components.schemas`', () => {
        // The path is the JSON pointer of the definitions, so `#/components/schemas/<name>` references a definition
        type OpenAPI = {
          readonly openapi: '3.0.3';
          readonly components: { readonly schemas: { readonly Role: { readonly type: 'string'; readonly enum: readonly ['student', 'teacher'] } } };
        };
        type Path = JSONSchemaDefinitionsPath<OpenAPI>;
        //   ^?
        // Path: 'components/schemas'
        expect(true satisfies AssertTypeEquality<Path, 'components/schemas'>).toBe(true);
        type FragmentName = JSONSchemaDefinitionName<OpenAPI>;
        //   ^?
        // FragmentName: 'Role'
        expect(true satisfies AssertTypeEquality<FragmentName, 'Role'>).toBe(true);
      });
    });

    describe('One utility trio per keyword', () => {
      // The per-keyword files: what every one of them defines, shown on a few of the keywords.
      it('Detects a fragment kind with JSONSchemaFragmentIs*', () => {
        // Every per-keyword file defines `JSONSchema<Kind>Fragment` (its shape), `JSONSchemaFragmentIs<Kind>` and `JSONSchema<Kind>FragmentType`
        type IsModel = JSONSchemaFragmentIsModel<Schema['$defs']['Person']>;
        //   ^?
        // IsModel: true
        expect(true satisfies AssertTypeEquality<IsModel, true>).toBe(true);
        type IsArray = JSONSchemaFragmentIsArrayType<Schema['$defs']['Person']['properties']['tags']>;
        //   ^?
        // IsArray: true
        expect(true satisfies AssertTypeEquality<IsArray, true>).toBe(true);
        // A type array naming `null` is not a primitive type: it is split into branches first (see below)
        type IsPrimitive = JSONSchemaFragmentIsPrimitiveType<Schema['$defs']['Person']['properties']['nickname']>;
        //   ^?
        // IsPrimitive: false
        expect(true satisfies AssertTypeEquality<IsPrimitive, false>).toBe(true);
      });

      it('Infers the type contributed by a single keyword with JSONSchema*FragmentType', () => {
        type Primitive = JSONSchemaPrimitiveTypeFragmentType<{ readonly type: readonly ['string', 'integer'] }>;
        //   ^?
        // Primitive: string | number
        expect(true satisfies AssertTypeEquality<Primitive, string | number>).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeFromName<'boolean'>, boolean>).toBe(true);
        type Enum = JSONSchemaEnumFragmentType<Schema['$defs']['Role']>;
        //   ^?
        // Enum: 'student' | 'teacher'
        expect(true satisfies AssertTypeEquality<Enum, 'student' | 'teacher'>).toBe(true);
        type Const = JSONSchemaConstFragmentType<{ readonly const: 42 }>;
        //   ^?
        // Const: 42
        expect(true satisfies AssertTypeEquality<Const, 42>).toBe(true);
        type Tags = JSONSchemaArrayTypeFragmentType<Schema['$defs']['Person']['properties']['tags']>;
        //   ^?
        // Tags: string[]
        expect(true satisfies AssertTypeEquality<Tags, string[]>).toBe(true);
      });

      it('Infers unknown, i.e. no constraint, from a keyword that is absent', () => {
        type NoEnum = JSONSchemaEnumFragmentType<{ readonly type: 'string' }>;
        //   ^?
        // NoEnum: unknown
        expect(true satisfies AssertTypeEquality<NoEnum, unknown>).toBe(true);
      });
    });

    describe('Models', () => {
      // The model fragment (ModelFragment.ts): property names and the model's value type, inferred without a collection.
      it('Gets the property names of a model, and infers its type', () => {
        type PropertyName = JSONSchemaFragmentPropertyName<Schema['$defs']['Person']>;
        //   ^?
        // PropertyName: 'name' | 'nickname' | 'role' | 'tags'
        expect(true satisfies AssertTypeEquality<PropertyName, 'name' | 'nickname' | 'role' | 'tags'>).toBe(true);
        // A property not listed in `required` (here, `nickname`) is optional. Without a collection, a `$ref` can not be resolved and infers `unknown`
        type Person = JSONSchemaModelFragmentType<Schema['$defs']['Person']>;
        //   ^?
        // Person: { name: string; nickname?: string | null; role: unknown; tags: string[] }
        expect(true satisfies AssertTypeEquality<Person, { name: string; nickname?: string | null; role: unknown; tags: string[] }>).toBe(true);
      });
    });

    describe('References', () => {
      // The reference fragment (ReferenceFragment.ts), with and without a collection to resolve against.
      it('Resolves a reference against a collection', () => {
        type Role = JSONSchemaReferenceFragmentType<{ readonly $ref: '#/$defs/Role' }, Schema>;
        //   ^?
        // Role: 'student' | 'teacher'
        expect(true satisfies AssertTypeEquality<Role, 'student' | 'teacher'>).toBe(true);
        type Unresolved = JSONSchemaReferenceFragmentType<{ readonly $ref: '#/$defs/Role' }>;
        //   ^?
        // Unresolved: unknown
        expect(true satisfies AssertTypeEquality<Unresolved, unknown>).toBe(true);
      });

      it('Gets the definition a reference names, by a single, unescaped JSON pointer segment', () => {
        type Escaped = JSONSchemaReferenceDefinitionName<'#/$defs/a~1b', { readonly $defs: { readonly 'a/b': {} } }>;
        //   ^?
        // Escaped: 'a/b'
        expect(true satisfies AssertTypeEquality<Escaped, 'a/b'>).toBe(true);
        type OtherKeyword = JSONSchemaReferenceDefinitionName<'#/definitions/Role', Schema>;
        //   ^?
        // OtherKeyword: never
        expect(true satisfies AssertTypeEquality<OtherKeyword, never>).toBe(true);
      });
    });

    describe('Any fragment', () => {
      // JSONSchemaFragmentType (Fragment.ts), the dispatcher intersecting what every keyword contributes.
      it('Intersects the types of every keyword a fragment carries', () => {
        // `JSONSchemaFragmentType` dispatches to every per-keyword type and intersects them, so sibling keywords narrow each other
        type Narrowed = JSONSchemaFragmentType<{ readonly type: 'string'; readonly enum: readonly ['a', 'b', 1] }>;
        //   ^?
        // Narrowed: 'a' | 'b'
        expect(true satisfies AssertTypeEquality<Narrowed, 'a' | 'b'>).toBe(true);
        type Conflicting = JSONSchemaFragmentType<{ readonly type: 'string'; readonly const: 1 }>;
        //   ^?
        // Conflicting: never
        expect(true satisfies AssertTypeEquality<Conflicting, never>).toBe(true);
      });

      it('Infers a fragment of a collection, resolving every reference', () => {
        type Person = JSONSchemaFragmentType<Schema['$defs']['Person'], Schema>;
        //   ^?
        // Person: { name: string; nickname?: string | null; role: 'student' | 'teacher'; tags: string[] }
        expect(true satisfies AssertTypeEquality<Person, { name: string; nickname?: string | null; role: 'student' | 'teacher'; tags: string[] }>).toBe(true);
      });
    });

    describe('Type array branches', () => {
      // JSONSchemaFragmentTypeBranch (Fragment.ts), splitting a type array naming non primitive types into alternatives.
      it('Splits a type array naming object, array and / or null into a branch per group of type names', () => {
        type Branch = JSONSchemaFragmentTypeBranch<{ readonly type: readonly ['object', 'string', 'integer', 'null']; readonly title: 'x' }>;
        //   ^?
        // Branch: { type: 'object'; title: 'x' } | { type: 'null'; title: 'x' } | { type: Array<'string' | 'integer'>; title: 'x' } (all readonly)
        expect(
          true satisfies AssertTypeEquality<
            Branch,
            | { readonly type: 'object'; readonly title: 'x' }
            | { readonly type: 'null'; readonly title: 'x' }
            | { readonly type: Array<'string' | 'integer'>; readonly title: 'x' }
          >,
        ).toBe(true);
      });

      it('Infers the union of the types of the branches, as alternatives', () => {
        type NullableModel = {
          readonly type: readonly ['object', 'null'];
          readonly properties: { readonly a: { readonly type: 'number' } };
          readonly required: readonly ['a'];
        };
        type Nullable = JSONSchemaFragmentType<NullableModel>;
        //   ^?
        // Nullable: { a: number } | null
        expect(true satisfies AssertTypeEquality<Nullable, { a: number } | null>).toBe(true);
      });
    });
  });
});
