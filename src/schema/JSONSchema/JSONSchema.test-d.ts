import { describe, it, expect } from 'vitest';
import type { AssertTypeEquality, AssertTypeInequality } from '@ofzza/tsstd';
import type { JSONSchema, JSONSchemaPrimitiveType, JSONSchemaPrimitiveTypeFromName, JSONSchemaPrimitiveTypeName } from './index.js';

import type { default as jsonSchema } from '../../../res/sidecar/schema.json';
type JSONSchemaFixtureCollection = typeof jsonSchema;
//   ^?

describe('JSONSchema', () => {
  // Type layer tests of JSONSchema.ts: the importing of the res/schema.json fixture with literal types, and the primitive type name / value type utilities.
  // Tested at type level only, by AssertTypeEquality (and AssertTypeInequality) against hand-written types, with a `@ts-expect-error` for what must not
  // compile. Kept as `JSONSchema > Primitive types` from when src/schema/JSONSchema/ was a single file; src/reflection/JSONSchema/JSONSchema.test.ts mirrors
  // it at runtime.
  it('Imports the testing schema with literal types', () => {
    // Every other test relies on the sidecar typing the fixture's JSON with literal types: if it were `any`, their assertions would hold vacuously.
    expect(true satisfies AssertTypeInequality<JSONSchemaFixtureCollection, any>).toBe(true);
  });

  describe('Primitive types', () => {
    // JSONSchemaPrimitiveTypeName, JSONSchemaPrimitiveType and JSONSchemaPrimitiveTypeFromName, which cover `string`, `number`, `integer` and `boolean`.
    it('Lists all primitive type names', () => {
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeName, 'string' | 'boolean' | 'number' | 'integer'>).toBe(true);
    });

    it('Lists all primitive value types', () => {
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveType, string | number | boolean>).toBe(true);
    });

    it('Maps primitive type names to their types', () => {
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeFromName<'string'>, string>).toBe(true);
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeFromName<'number'>, number>).toBe(true);
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeFromName<'integer'>, number>).toBe(true);
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeFromName<'boolean'>, boolean>).toBe(true);
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeFromName<'string' | 'boolean'>, string | boolean>).toBe(true);
    });

    it('Does not treat null as a primitive type', () => {
      // See AGENTS.md › `null` is not a primitive type.
      // @ts-expect-error `null` is not a primitive type name
      expect(true satisfies AssertTypeEquality<JSONSchemaPrimitiveTypeFromName<'null'>, null>).toBe(true);
    });
  });

  describe('Superset of drafts', () => {
    // JSONSchema as a lenient superset of drafts 4 to 2020-12: the keywords the Draft 7 type types differently from draft 4 accept both forms, at any
    // depth, while a key of the same name which is not a schema keyword keeps its own type. Checked by `satisfies` against `as const` schemas, with
    // `@ts-expect-error` for what must still not compile.
    it('Accepts the draft 4 boolean and the draft 6+ number exclusive bounds', () => {
      expect(true satisfies AssertTypeEquality<NonNullable<JSONSchema['exclusiveMinimum']>, number | boolean>).toBe(true);
      expect(true satisfies AssertTypeEquality<NonNullable<JSONSchema['exclusiveMaximum']>, number | boolean>).toBe(true);
      const draft4 = { type: 'number', minimum: 5, exclusiveMinimum: true, maximum: 9, exclusiveMaximum: false } as const satisfies JSONSchema;
      const draft6 = { type: 'number', exclusiveMinimum: 5, exclusiveMaximum: 9 } as const satisfies JSONSchema;
      const nested = { $defs: { A: { type: 'object', properties: { n: { type: 'integer', minimum: 0, exclusiveMinimum: true } } } } } as const;
      expect([draft4, draft6, nested satisfies JSONSchema].length).toBe(3);
    });

    it('Rejects exclusive bounds of any other type', () => {
      // @ts-expect-error A string is neither a draft 4 nor a draft 6+ exclusive bound
      expect({ type: 'number', exclusiveMinimum: '5' } as const satisfies JSONSchema).toBeDefined();
    });

    it('Widens only schema keywords, never a property of the same name', () => {
      // A property named `exclusiveMinimum` is a schema, not a bound: a number there must stay an error, as it would be if the key were widened.
      expect({ type: 'object', properties: { exclusiveMinimum: { type: 'string' } } } as const satisfies JSONSchema).toBeDefined();
      // @ts-expect-error A number is not a property schema, whatever the property's name
      expect({ type: 'object', properties: { exclusiveMinimum: 5 } } as const satisfies JSONSchema).toBeDefined();
    });
  });
});
