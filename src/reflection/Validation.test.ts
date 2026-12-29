import { describe, it, expect } from 'vitest';
import type { AssertTypeEquality } from '@ofzza/tsstd';
import { asTypeGuard, reflect } from './TSSchemaReflection.js';
import { getTSSchemaValidationErrors, isTSSchemaValidValue } from './Validation.js';
import { parseJSONSchema } from './JSONSchema/index.js';

import { default as draft4JsonSchema } from '../../res/sidecar/draft4.json';
import { default as jsonSchema } from '../../res/sidecar/schema.json';
import { default as openapi3JsonSchema } from '../../res/sidecar/openapi3.json';
import { default as untypedJsonSchema } from '../../res/sidecar/untyped.json';

/**
 * Gets every validation error of a value against an inline schema with no `$defs`, parsed with no collection
 */
function _errors(fragment: unknown, value: unknown, formats?: Record<string, (value: unknown) => boolean>) {
  return getTSSchemaValidationErrors(parseJSONSchema(fragment as any), fragment, value, { formats });
}

/**
 * Determines if a value is valid against an inline schema with no `$defs`, parsed with no collection
 */
function _isValid(fragment: unknown, value: unknown, formats?: Record<string, (value: unknown) => boolean>) {
  return isTSSchemaValidValue(parseJSONSchema(fragment as any), fragment, value, { formats });
}

/**
 * A valid res/schema.json `Person`, with every required property and a nullable `mentor`
 */
const _person = {
  id: '6a1f0c2e-6c8d-4c35-9a47-3c1c2b8f7e01',
  givenName: 'Ada',
  familyName: 'Lovelace',
  role: 1 as const,
  bornOn: '1815-12-10',
  isActive: true,
  gradePointAverage: null,
  classes: [],
  mentor: null,
};

describe('Reflection', () => {
  // Validation (Validation.ts): isTSSchemaValidValue and getTSSchemaValidationErrors, validating a value against a fragment by walking the facets it
  // was parsed into, keyword by keyword, and the reflections' isValid / validate and asTypeGuard built on them (TSSchemaReflection.ts). Inline schemas
  // (validated with `_isValid` / `_errors`, parsed with no collection) cover each keyword the facets parse and each deliberate reading of the spec;
  // res/sidecar/schema.json a recursive collection with nullable references, as the sibling dotnetschema generates it; draft4.json, openapi3.json and
  // untyped.json the draft 4 bounds, OpenAPI's `nullable` and models with no `type`. Runtime `expect`s on the errors are paired, for valid values, with
  // AssertTypeEquality on the type isValid narrows to (or `satisfies` of it), as validation must never accept a value its inferred type rejects.
  describe('Validation', () => {
    describe('Types', () => {
      // `type` of every kind: primitive types, `null`, objects (plain ones only) and arrays, and type arrays of a single group or several.
      it('Validates primitive types, null, objects and arrays', () => {
        expect(_isValid({ type: 'string' }, 'a')).toBe(true);
        expect(_isValid({ type: 'boolean' }, false)).toBe(true);
        expect(_isValid({ type: 'number' }, 1.5)).toBe(true);
        expect(_isValid({ type: 'null' }, null)).toBe(true);
        expect(_isValid({ type: 'object' }, {})).toBe(true);
        expect(_isValid({ type: 'object' }, Object.create(null))).toBe(true);
        expect(_isValid({ type: 'array' }, [])).toBe(true);
        expect(_errors({ type: 'string' }, 1)).toEqual([{ path: '', keyword: 'type', message: 'must be string' }]);
        expect(_errors({ type: 'null' }, 0)).toEqual([{ path: '', keyword: 'type', message: 'must be null' }]);
        expect(_errors({ type: 'object' }, [])).toEqual([{ path: '', keyword: 'type', message: 'must be object' }]);
        expect(_errors({ type: 'array' }, {})).toEqual([{ path: '', keyword: 'type', message: 'must be array' }]);
      });

      it('Validates an integer as a number with no fractional part', () => {
        expect(_isValid({ type: 'integer' }, 1)).toBe(true);
        expect(_isValid({ type: 'integer' }, 1.0)).toBe(true);
        expect(_errors({ type: 'integer' }, 1.5)).toEqual([{ path: '', keyword: 'type', message: 'must be integer' }]);
        expect(_isValid({ type: 'number' }, 1)).toBe(true);
      });

      // Only JSON values are valid against a typed schema, as only they are what a schema describes. See AGENTS.md › Validation is sound.
      it('Rejects values which are no JSON values', () => {
        expect(_isValid({ type: 'number' }, NaN)).toBe(false);
        expect(_isValid({ type: 'number' }, Infinity)).toBe(false);
        expect(_isValid({ type: 'integer' }, -Infinity)).toBe(false);
        expect(_isValid({ type: 'object' }, new Date())).toBe(false);
        expect(_isValid({ type: 'object' }, () => {})).toBe(false);
        expect(_isValid({ type: 'string' }, undefined)).toBe(false);
        expect(_isValid({ const: null }, undefined)).toBe(false);
      });

      it('Validates a type array of primitive types, as any of them', () => {
        expect(_isValid({ type: ['string', 'integer'] }, 'a')).toBe(true);
        expect(_isValid({ type: ['string', 'integer'] }, 1)).toBe(true);
        expect(_errors({ type: ['string', 'integer'] }, true)).toEqual([{ path: '', keyword: 'type', message: 'must be string or integer' }]);
      });

      // A nullable type is an implicit `anyOf` of its branches: a non-null value fails with the errors of its only other branch.
      it('Validates a type array naming null, with the errors of the type it makes nullable', () => {
        expect(_isValid({ type: ['string', 'null'], minLength: 2 }, null)).toBe(true);
        expect(_isValid({ type: ['string', 'null'], minLength: 2 }, 'ab')).toBe(true);
        expect(_errors({ type: ['string', 'null'], minLength: 2 }, 'a')).toEqual([
          { path: '', keyword: 'minLength', message: 'must NOT have fewer than 2 characters' },
        ]);
        expect(_errors({ type: ['object', 'array'] }, 1)).toEqual([
          { path: '', keyword: 'anyOf', message: 'must be valid against at least one schema of anyOf' },
        ]);
      });
    });

    describe('Number and string constraints', () => {
      // The constraints the primitive type facet parses, each applied only to values of its kind.
      it('Validates the bounds of a number', () => {
        const schema = { type: 'number', minimum: 1, maximum: 5 };
        expect(_isValid(schema, 1)).toBe(true);
        expect(_isValid(schema, 5)).toBe(true);
        expect(_errors(schema, 0)).toEqual([{ path: '', keyword: 'minimum', message: 'must be >= 1' }]);
        expect(_errors(schema, 6)).toEqual([{ path: '', keyword: 'maximum', message: 'must be <= 5' }]);
        const exclusive = { type: 'number', exclusiveMinimum: 1, exclusiveMaximum: 5 };
        expect(_isValid(exclusive, 3)).toBe(true);
        expect(_errors(exclusive, 1)).toEqual([{ path: '', keyword: 'exclusiveMinimum', message: 'must be > 1' }]);
        expect(_errors(exclusive, 5)).toEqual([{ path: '', keyword: 'exclusiveMaximum', message: 'must be < 5' }]);
      });

      // The facet normalizes draft 4's boolean exclusive bounds to the draft 6+ numbers, so validation reads only those.
      it("Validates draft 4's boolean exclusive bounds", () => {
        const measure = reflect(draft4JsonSchema).getDefinition('Measure');
        const exclusive = measure.getProperty('exclusive');
        expect(exclusive.isValid(50)).toBe(true);
        expect(exclusive.validate(0)).toEqual([{ path: '', keyword: 'exclusiveMinimum', message: 'must be > 0' }]);
        expect(exclusive.validate(100)).toEqual([{ path: '', keyword: 'exclusiveMaximum', message: 'must be < 100' }]);
        expect(measure.getProperty('inclusive').isValid(0)).toBe(true);
      });

      it('Validates multipleOf, tolerating floating point error', () => {
        expect(_isValid({ type: 'number', multipleOf: 0.1 }, 0.3)).toBe(true);
        expect(_isValid({ type: 'integer', multipleOf: 3 }, 9)).toBe(true);
        expect(_errors({ type: 'integer', multipleOf: 3 }, 10)).toEqual([{ path: '', keyword: 'multipleOf', message: 'must be a multiple of 3' }]);
      });

      it('Validates lengths in code points, not UTF-16 code units', () => {
        expect(_isValid({ type: 'string', maxLength: 1 }, '😀')).toBe(true);
        expect(_errors({ type: 'string', minLength: 2 }, '😀')).toEqual([{ path: '', keyword: 'minLength', message: 'must NOT have fewer than 2 characters' }]);
        expect(_errors({ type: 'string', maxLength: 1 }, 'ab')).toEqual([{ path: '', keyword: 'maxLength', message: 'must NOT have more than 1 characters' }]);
      });

      it('Validates a pattern, unanchored and with the u flag, failing values for an invalid pattern', () => {
        expect(_isValid({ type: 'string', pattern: 'b' }, 'abc')).toBe(true);
        expect(_isValid({ type: 'string', pattern: '^\\p{Lu}' }, 'Ab')).toBe(true);
        expect(_errors({ type: 'string', pattern: '^b' }, 'abc')).toEqual([{ path: '', keyword: 'pattern', message: 'must match pattern "^b"' }]);
        expect(_errors({ type: 'string', pattern: '(' }, 'a')).toEqual([
          { path: '', keyword: 'pattern', message: 'must match pattern "(", which is no valid regular expression' },
        ]);
      });

      it('Applies number constraints to numbers and string constraints to strings only', () => {
        const schema = { type: ['string', 'number'], minimum: 5, minLength: 5 };
        expect(_isValid(schema, 'abcde')).toBe(true);
        expect(_isValid(schema, 5)).toBe(true);
        expect(_isValid(schema, 'a')).toBe(false);
        expect(_isValid(schema, 1)).toBe(false);
      });
    });

    describe('Arrays', () => {
      // `items` (a single schema only, as the facet parses no tuples), and the constraints of arrays.
      it('Validates every item, at its index', () => {
        expect(_isValid({ type: 'array', items: { type: 'string' } }, ['a', 'b'])).toBe(true);
        expect(_errors({ type: 'array', items: { type: 'string' } }, ['a', 1, 2])).toEqual([
          { path: '/1', keyword: 'type', message: 'must be string' },
          { path: '/2', keyword: 'type', message: 'must be string' },
        ]);
      });

      // Tuples (an `items` array) are not parsed yet, and inferred as an array of unknown items, so any items are valid.
      it('Accepts any items of a tuple', () => {
        expect(_isValid({ type: 'array', items: [{ type: 'string' }] }, [1, 2])).toBe(true);
      });

      it('Validates the constraints of an array, comparing items as JSON values', () => {
        expect(_errors({ type: 'array', minItems: 2 }, [1])).toEqual([{ path: '', keyword: 'minItems', message: 'must NOT have fewer than 2 items' }]);
        expect(_errors({ type: 'array', maxItems: 1 }, [1, 2])).toEqual([{ path: '', keyword: 'maxItems', message: 'must NOT have more than 1 items' }]);
        expect(_isValid({ type: 'array', uniqueItems: true }, [{ a: 1 }, { a: 2 }])).toBe(true);
        expect(_errors({ type: 'array', uniqueItems: true }, [1, { a: 1, b: [2] }, { b: [2], a: 1 }])).toEqual([
          { path: '', keyword: 'uniqueItems', message: 'must NOT have duplicate items (items 1 and 2 are identical)' },
        ]);
      });
    });

    describe('Models and records', () => {
      // Models (`properties`, with `type: 'object'` or no `type`) and records (`type: 'object'` alone), with the constraints of objects.
      it('Validates required properties and every present property, at its JSON pointer', () => {
        const schema = {
          type: 'object',
          properties: { name: { type: 'string' }, 'a/b~c': { type: 'integer' } },
          required: ['name', 'a/b~c'],
        };
        expect(_isValid(schema, { name: 'x', 'a/b~c': 1 })).toBe(true);
        expect(_errors(schema, { 'a/b~c': 'x' })).toEqual([
          { path: '', keyword: 'required', message: 'must have required property "name"' },
          { path: '/a~1b~0c', keyword: 'type', message: 'must be integer' },
        ]);
      });

      // Models are inferred as closed object types, but a value with more properties is still assignable to them, as it is valid in JSON Schema.
      it('Allows properties a model does not define', () => {
        expect(_isValid({ type: 'object', properties: { a: { type: 'string' } } }, { a: 'x', b: 1 })).toBe(true);
      });

      // The type layer ignores required names a model does not define; requiring them anyway only rejects more values, as JSON Schema does.
      it('Requires names a model does not define', () => {
        expect(_errors({ type: 'object', properties: { a: { type: 'string' } }, required: ['b'] }, { a: 'x' })).toEqual([
          { path: '', keyword: 'required', message: 'must have required property "b"' },
        ]);
      });

      it('Validates a property present with an undefined value against its schema', () => {
        expect(_isValid({ type: 'object', properties: { a: { type: 'string' } } }, { a: undefined })).toBe(false);
      });

      it('Validates the constraints of a model and of a record', () => {
        expect(_errors({ type: 'object', minProperties: 1 }, {})).toEqual([
          { path: '', keyword: 'minProperties', message: 'must NOT have fewer than 1 properties' },
        ]);
        expect(_errors({ type: 'object', properties: {}, maxProperties: 1 }, { a: 1, b: 2 })).toEqual([
          { path: '', keyword: 'maxProperties', message: 'must NOT have more than 1 properties' },
        ]);
      });

      // See AGENTS.md › A fragment with properties and no type is a model.
      it('Validates properties with no type as a model, and ignores properties next to another type', () => {
        const untyped = reflect(untypedJsonSchema);
        const model = untyped.getDefinition('Untyped');
        expect(model.validate('x')).toEqual([{ path: '', keyword: 'type', message: 'must be object' }]);
        expect(model.validate({ name: 'x', address: {} })).toEqual([{ path: '/address', keyword: 'required', message: 'must have required property "city"' }]);
        const derived = untyped.getDefinition('Derived');
        expect(derived.validate({ id: 'x', extra: 1 })).toEqual([{ path: '/extra', keyword: 'type', message: 'must be boolean' }]);
        expect(untyped.getDefinition('Text').isValid('x')).toBe(true);
        expect(untyped.getDefinition('Text').isValid({ ignored: 'x' })).toBe(false);
      });
    });

    describe('Const and enum', () => {
      it('Compares values as JSON values, whatever their key order', () => {
        expect(_isValid({ const: { a: 1, b: [1, 2] } }, { b: [1, 2], a: 1 })).toBe(true);
        expect(_errors({ const: { a: 1 } }, { a: 1, b: 2 })).toEqual([{ path: '', keyword: 'const', message: 'must be equal to the constant' }]);
        expect(_isValid({ enum: ['a', 1, null] }, null)).toBe(true);
        expect(_errors({ enum: ['a', 1] }, '1')).toEqual([{ path: '', keyword: 'enum', message: 'must be equal to one of the allowed values' }]);
      });

      it('Validates an enum next to its type with both', () => {
        expect(_errors({ type: 'string', enum: ['a'] }, 1)).toEqual([
          { path: '', keyword: 'enum', message: 'must be equal to one of the allowed values' },
          { path: '', keyword: 'type', message: 'must be string' },
        ]);
      });
    });

    describe('Combinators', () => {
      // `allOf`, `anyOf`, `oneOf` and `not`: members are checked without collecting errors, and a combinator failing as a whole reports itself, unless
      // all of its members but one only accept `null`.
      it('Validates allOf against every member, with every member reporting its errors', () => {
        const schema = { allOf: [{ type: 'string' }, { minLength: 2, type: 'string' }, { maxLength: 0, type: 'string' }] };
        expect(_errors(schema, 'a')).toEqual([
          { path: '', keyword: 'minLength', message: 'must NOT have fewer than 2 characters' },
          { path: '', keyword: 'maxLength', message: 'must NOT have more than 0 characters' },
        ]);
      });

      it('Validates anyOf against any member', () => {
        const schema = { anyOf: [{ type: 'string' }, { type: 'integer' }] };
        expect(_isValid(schema, 1)).toBe(true);
        expect(_errors(schema, true)).toEqual([{ path: '', keyword: 'anyOf', message: 'must be valid against at least one schema of anyOf' }]);
      });

      it('Validates a nullable anyOf with the errors of the member it makes nullable', () => {
        const schema = { anyOf: [{ type: 'string', minLength: 2 }, { type: 'null' }] };
        expect(_isValid(schema, null)).toBe(true);
        expect(_errors(schema, 'a')).toEqual([{ path: '', keyword: 'minLength', message: 'must NOT have fewer than 2 characters' }]);
      });

      // `oneOf` is inferred as the union of its members; requiring exactly one only rejects more values, as JSON Schema does.
      it('Validates oneOf against exactly one member', () => {
        const schema = { oneOf: [{ type: 'integer' }, { type: 'number', minimum: 10 }] };
        expect(_isValid(schema, 1)).toBe(true);
        expect(_isValid(schema, 10.5)).toBe(true);
        expect(_errors(schema, 10)).toEqual([
          { path: '', keyword: 'oneOf', message: 'must be valid against exactly one schema of oneOf, but is valid against several' },
        ]);
        expect(_errors(schema, 'a')).toEqual([{ path: '', keyword: 'oneOf', message: 'must be valid against exactly one schema of oneOf' }]);
      });

      it('Validates not as not valid against its schema', () => {
        expect(_isValid({ not: { type: 'string' } }, 1)).toBe(true);
        expect(_errors({ not: { type: 'string' } }, 'a')).toEqual([{ path: '', keyword: 'not', message: 'must not be valid against the schema of not' }]);
      });
    });

    describe('References', () => {
      // `$ref`s resolved through the collection, recursive ones included, unresolvable ones accepting every value, and cycles consuming no value.
      it('Validates a recursive model, by every reference it holds', () => {
        const person = reflect(jsonSchema).getDefinition('Person');
        expect(person.validate(_person)).toEqual([]);
        expect(person.validate({ ..._person, mentor: { ..._person, givenName: 'A', role: 7 } })).toEqual([
          { path: '/mentor/givenName', keyword: 'minLength', message: 'must NOT have fewer than 2 characters' },
          { path: '/mentor/role', keyword: 'oneOf', message: 'must be valid against exactly one schema of oneOf' },
        ]);
        expect(person.validate({ ..._person, advisees: [_person, { ..._person, isActive: 'yes' }] })).toEqual([
          { path: '/advisees/1/isActive', keyword: 'type', message: 'must be boolean' },
        ]);
        const _typed = _person satisfies typeof person.Type;
      });

      // An unresolvable reference is of unknown type, as when inferred (see AGENTS.md › The collection facet is also what every $ref resolves against).
      it('Accepts every value for a reference which can not be resolved', () => {
        expect(_isValid({ $ref: '#/$defs/Missing' }, 1)).toBe(true);
        expect(
          reflect({ $defs: { A: { $ref: '#/$defs/Missing' } } } as const)
            .getDefinition('A')
            .isValid('x'),
        ).toBe(true);
      });

      // Resolving `A` for a value while resolving `A` for the same value would never finish, so it fails rather than recurse forever.
      it('Fails references resolved again for the same value, rather than looping', () => {
        const schema = { $defs: { A: { $ref: '#/$defs/B' }, B: { anyOf: [{ $ref: '#/$defs/A' }, { type: 'string' }] } } } as const;
        const a = reflect(schema).getDefinition('A');
        expect(a.isValid('x')).toBe(true);
        expect(a.validate(1)).toEqual([{ path: '', keyword: 'anyOf', message: 'must be valid against at least one schema of anyOf' }]);
        const loop = reflect({ $defs: { L: { $ref: '#/$defs/L' } } } as const).getDefinition('L');
        expect(loop.validate(1)).toEqual([{ path: '', keyword: '$ref', message: 'must not resolve the same reference again for the same value' }]);
      });
    });

    describe('Boolean schemas, unknown shapes and formats', () => {
      // The boolean schema `false` parses to no facets (and is inferred as unknown), but rejects every value, as JSON Schema says.
      it('Rejects every value against the boolean schema false, and accepts it against true and {}', () => {
        expect(_errors({ type: 'object', properties: { a: false } }, { a: 1 })).toEqual([
          { path: '/a', keyword: 'false', message: 'must not be present, as the schema is false' },
        ]);
        expect(_isValid({ type: 'object', properties: { a: false } }, {})).toBe(true);
        expect(_isValid({ type: 'object', properties: { a: true } }, { a: 1 })).toBe(true);
        expect(_isValid({}, undefined)).toBe(true);
      });

      it('Checks formats only by the checkers given', () => {
        const schema = { type: 'string', format: 'upper' };
        const formats = { upper: (value: unknown) => typeof value === 'string' && value === value.toUpperCase() };
        expect(_isValid(schema, 'a')).toBe(true);
        expect(_isValid(schema, 'A', formats)).toBe(true);
        expect(_errors(schema, 'a', formats)).toEqual([{ path: '', keyword: 'format', message: 'must match format "upper"' }]);
        expect(_isValid({ type: 'number', format: 'decimal' }, 1, { decimal: () => false })).toBe(false);
        expect(_isValid({ type: 'string', format: 'toString' }, 'a', formats)).toBe(true);
      });
    });

    describe('TSSchemaFragmentReflection', () => {
      // isValid and validate on the reflections: isValid narrows to the inferred type of the reflection's fragment, for the root, definitions,
      // properties and paths alike; a property validates its own value only.
      it('Narrows a valid value to the type inferred from the reflected fragment', () => {
        const person = reflect(jsonSchema).getDefinition('Person');
        const value: unknown = _person;
        expect(person.isValid(value)).toBe(true);
        if (person.isValid(value)) expect(true satisfies AssertTypeEquality<typeof value, typeof person.Type>).toBe(true);
        const givenName = person.getProperty('givenName');
        const name: unknown = 'Ada';
        expect(givenName.isValid(name)).toBe(true);
        if (givenName.isValid(name)) expect(true satisfies AssertTypeEquality<typeof name, string>).toBe(true);
        const mentorName = person.getProperty('mentor.givenName');
        expect(mentorName.validate('A')).toEqual([{ path: '', keyword: 'minLength', message: 'must NOT have fewer than 2 characters' }]);
      });

      it('Narrows a valid value of an inline schema to its inferred type', () => {
        const model = reflect({ type: 'object', properties: { a: { type: ['string', 'null'] }, b: { type: 'integer' } }, required: ['a'] } as const);
        const value: unknown = { a: null };
        expect(model.isValid(value)).toBe(true);
        if (model.isValid(value)) expect(true satisfies AssertTypeEquality<typeof value, { a: string | null; b?: number }>).toBe(true);
        const values: Array<unknown> = [{ a: 'x' }, { b: 1 }, { a: null, b: 1.5 }];
        const valid = values.filter((value) => model.isValid(value));
        expect(valid).toEqual([{ a: 'x' }]);
        expect(true satisfies AssertTypeEquality<typeof valid, Array<{ a: string | null; b?: number }>>).toBe(true);
      });

      // See AGENTS.md › OpenAPI's nullable: true is read as "or null".
      it("Validates OpenAPI's nullable as or null", () => {
        const dog = reflect(openapi3JsonSchema).getDefinition('Dog');
        const value = { id: 1, kind: 'dog', name: null, owner: null } as const;
        expect(dog.validate(value)).toEqual([]);
        const _typed = value satisfies typeof dog.Type;
        expect(dog.validate({ ...value, id: 0, owner: { name: 'x' } })).toEqual([
          { path: '/id', keyword: 'exclusiveMinimum', message: 'must be > 0' },
          { path: '/owner', keyword: 'required', message: 'must have required property "email"' },
        ]);
      });

      it('Stops at the first failure in isValid, and collects every failure in validate', () => {
        const model = reflect({ type: 'object', properties: { a: { type: 'string' }, b: { type: 'string' } }, required: ['a', 'b'] } as const);
        expect(model.isValid({ a: 1, b: 1 })).toBe(false);
        expect(model.validate({ a: 1, b: 1 }).length).toBe(2);
        expect(model.validate({}, {}).length).toBe(2);
      });
    });

    describe('asTypeGuard', () => {
      // asTypeGuard only types a validator: the guard's result is the validator's.
      it('Wraps a validator as a type guard of the type inferred from a reflection', () => {
        const person = reflect(jsonSchema).getDefinition('Person');
        const guard = asTypeGuard(person, (value) => typeof value === 'object' && value !== null && 'givenName' in value);
        const value: unknown = _person;
        expect(guard(value)).toBe(true);
        expect(guard('x')).toBe(false);
        if (guard(value)) expect(true satisfies AssertTypeEquality<typeof value, typeof person.Type>).toBe(true);
      });
    });
  });
});
