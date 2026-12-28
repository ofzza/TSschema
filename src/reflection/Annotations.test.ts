import { describe, it, expect } from 'vitest';
import type { AssertTypeEquality } from '@ofzza/tsstd';
import {
  getTSSchemaAnnotations,
  type TSSchemaAnnotations,
  type TSSchemaAnnotationsOf,
  type TSSchemaDecoratorDescriptor,
  type TSSchemaDiscriminatorDescriptor,
} from './Annotations.js';
import type { JSONSchemaNotCollectionFragment } from '../schema/JSONSchema/index.js';

import { default as jsonSchema } from '../../res/sidecar/schema.json';
import { default as openapi3Schema } from '../../res/sidecar/openapi3.json';
import { default as swagger2Schema } from '../../res/sidecar/swagger2.json';

/**
 * Reads the annotations of an inline fragment at runtime, and infers them at type level
 */
function _annotations<const TFragment>(fragment: TFragment): TSSchemaAnnotationsOf<TFragment> {
  return getTSSchemaAnnotations(fragment);
}

describe('Reflection', () => {
  // Annotations (Annotations.ts): getTSSchemaAnnotations, reading a fragment's `title`, `description`, `default`, `deprecated`, `examples` (or OpenAPI's
  // `example`), its decorators (`x-decorators`) and its OpenAPI `discriminator`, and its type-level mirror TSSchemaAnnotationsOf. Inline fragments (read
  // with `_annotations`) cover each annotation and malformed values, the res/sidecar/schema.json fixture the decorators the sibling dotnetschema project
  // generates from .NET attributes, and res/sidecar/openapi3.json / swagger2.json both forms of discriminators. Each runtime `expect` is
  // paired with an AssertTypeEquality on the literal type inferred for it.
  describe('Annotations', () => {
    describe('getTSSchemaAnnotations', () => {
      // One case per annotation, then decorators: their shapes as generated, and entries left out; then the OpenAPI `example` and `discriminator`.
      it('Reads every annotation of a fragment', () => {
        const annotations = _annotations({
          type: 'integer',
          title: 'Count',
          description: 'How many',
          default: 1,
          deprecated: true,
          examples: [1, 2],
        });
        expect(annotations).toEqual({ title: 'Count', description: 'How many', default: 1, deprecated: true, examples: [1, 2], decorators: [] });
        expect(
          true satisfies AssertTypeEquality<
            typeof annotations,
            {
              readonly title: 'Count';
              readonly description: 'How many';
              readonly default: 1;
              readonly deprecated: true;
              readonly examples: readonly [1, 2];
              readonly decorators: readonly [];
              readonly discriminator: undefined;
            }
          >,
        ).toBe(true);
      });

      it('Reads every annotation as undefined, and no decorators, for a fragment with none', () => {
        const annotations = _annotations({ type: 'string' });
        expect(annotations).toStrictEqual({
          title: undefined,
          description: undefined,
          default: undefined,
          deprecated: undefined,
          examples: undefined,
          decorators: [],
          discriminator: undefined,
        });
        expect(true satisfies AssertTypeEquality<typeof annotations.title, undefined>).toBe(true);
        expect(true satisfies AssertTypeEquality<typeof annotations.decorators, readonly []>).toBe(true);
      });

      it('Reads no annotations of a boolean schema', () => {
        const annotations = _annotations(true);
        expect(annotations.decorators).toEqual([]);
        expect(annotations.title).toBe(undefined);
        expect(true satisfies AssertTypeEquality<typeof annotations.decorators, readonly []>).toBe(true);
      });

      it('Leaves out an annotation of another value type', () => {
        // Cast, as the `JSONSchema` type would reject these values
        const annotations = getTSSchemaAnnotations({ title: 1, deprecated: 'yes', examples: 'a' } as any);
        expect([annotations.title, annotations.deprecated, annotations.examples]).toEqual([undefined, undefined, undefined]);
      });

      it('Reads a null default value as is', () => {
        // Unlike an absent `default`, which reads as undefined
        const annotations = _annotations({ type: ['string', 'null'], default: null });
        expect(annotations.default).toBe(null);
        expect(true satisfies AssertTypeEquality<typeof annotations.default, null>).toBe(true);
      });

      it('Reads the decorators of a fragment, with their arguments and properties', () => {
        // The fixture's `longitude` is decorated with a .NET RangeAttribute, constructed with two arguments and initialized with one property
        const annotations = getTSSchemaAnnotations(jsonSchema.$defs.Address.properties.longitude);
        expect(annotations.decorators).toEqual([
          {
            name: 'System.ComponentModel.DataAnnotations.RangeAttribute',
            arguments: { minimum: -180, maximum: 180 },
            properties: { MinimumIsExclusive: true },
          },
        ]);
        expect(
          true satisfies AssertTypeEquality<
            typeof annotations.decorators,
            readonly [
              TSSchemaDecoratorDescriptor<
                'System.ComponentModel.DataAnnotations.RangeAttribute',
                { readonly minimum: -180; readonly maximum: 180 },
                { readonly MinimumIsExclusive: true }
              >,
            ]
          >,
        ).toBe(true);
      });

      it('Reads the absent arguments or properties of a decorator as empty objects', () => {
        // `email` is decorated with no arguments and no properties, `isbn` with properties only
        const email = getTSSchemaAnnotations(jsonSchema.$defs.Person.properties.email);
        expect(email.decorators).toEqual([{ name: 'System.ComponentModel.DataAnnotations.EmailAddressAttribute', arguments: {}, properties: {} }]);
        expect(true satisfies AssertTypeEquality<(typeof email.decorators)[0]['arguments'], {}>).toBe(true);
        const isbn = getTSSchemaAnnotations(jsonSchema.$defs.Book.properties.isbn);
        expect(isbn.decorators[0].arguments).toEqual({});
        expect(isbn.decorators[0].properties).toEqual({ Description: 'ISBN-13, formatted with separators.', Name: 'ISBN-13' });
        expect(true satisfies AssertTypeEquality<(typeof isbn.decorators)[0]['properties']['Name'], 'ISBN-13'>).toBe(true);
      });

      it('Reads decorator values of any type as declared', () => {
        // `pageCount`'s RangeAttribute was constructed with a type and two strings, which dotnetschema writes as strings: a decorator's values are never
        // converted, nor checked against the fragment's type
        const pageCount = getTSSchemaAnnotations(jsonSchema.$defs.Book.properties.pageCount);
        expect(pageCount.decorators[0].arguments).toEqual({ type: 'System.UInt16', minimum: '1', maximum: '5000' });
        expect(true satisfies AssertTypeEquality<(typeof pageCount.decorators)[0]['arguments']['minimum'], '1'>).toBe(true);

        const mixed = _annotations({ 'x-decorators': [{ name: 'Mixed', arguments: { values: [1, 'two', null, [3, 4]], flag: false } }] });
        expect(mixed.decorators[0].arguments).toEqual({ values: [1, 'two', null, [3, 4]], flag: false });
        expect(true satisfies AssertTypeEquality<(typeof mixed.decorators)[0]['arguments']['values'], readonly [1, 'two', null, readonly [3, 4]]>).toBe(true);
      });

      it('Leaves out entries which are not decorators, and reads arguments or properties which are not objects as empty', () => {
        // An entry with no string `name` is no decorator; the type-level mirror leaves the same entries out of the tuple
        const annotations = _annotations({ 'x-decorators': [1, { arguments: {} }, { name: 'Kept', arguments: [1], properties: 'none' }] });
        expect(annotations.decorators).toEqual([{ name: 'Kept', arguments: {}, properties: {} }]);
        expect(true satisfies AssertTypeEquality<typeof annotations.decorators, readonly [TSSchemaDecoratorDescriptor<'Kept', {}, {}>]>).toBe(true);
        expect(getTSSchemaAnnotations({ 'x-decorators': 'none' } as any).decorators).toEqual([]);
      });

      it('Reads an OpenAPI example as the single example, unless there are examples', () => {
        // See PLAN.md › Segment 9 › Q8
        const example = _annotations({ type: 'string', example: 'Tom' });
        expect(example.examples).toEqual(['Tom']);
        expect(true satisfies AssertTypeEquality<typeof example.examples, readonly ['Tom']>).toBe(true);
        const both = _annotations({ type: 'string', example: 'Tom', examples: ['Jerry'] });
        expect(both.examples).toEqual(['Jerry']);
        expect(true satisfies AssertTypeEquality<typeof both.examples, readonly ['Jerry']>).toBe(true);
        const falsy = _annotations({ type: 'integer', example: 0 });
        expect(falsy.examples).toEqual([0]);
        // `examples` which are not an array are left out, as before, so `example` is read instead
        expect(getTSSchemaAnnotations({ examples: 'a', example: 'b' } as any).examples).toEqual(['b']);
      });

      it('Reads an OpenAPI 3 discriminator, with its mapping', () => {
        const discriminator = _annotations(openapi3Schema.components.schemas.Pet).discriminator;
        expect(discriminator).toEqual({
          propertyName: 'kind',
          mapping: { cat: '#/components/schemas/Cat', dog: '#/components/schemas/Dog' },
        });
        expect(
          true satisfies AssertTypeEquality<
            typeof discriminator,
            TSSchemaDiscriminatorDescriptor<'kind', { readonly cat: '#/components/schemas/Cat'; readonly dog: '#/components/schemas/Dog' }>
          >,
        ).toBe(true);
      });

      it('Reads a Swagger 2.0 discriminator, the property name alone, with an empty mapping', () => {
        const discriminator = _annotations(swagger2Schema.definitions.Pet).discriminator;
        expect(discriminator).toEqual({ propertyName: 'petType', mapping: {} });
        expect(true satisfies AssertTypeEquality<typeof discriminator, TSSchemaDiscriminatorDescriptor<'petType', {}>>).toBe(true);
      });

      it('Reads a discriminator with no mapping, or one which is not an object, with an empty mapping, and leaves out any other', () => {
        const noMapping = _annotations({ discriminator: { propertyName: 'kind' } });
        expect(noMapping.discriminator).toEqual({ propertyName: 'kind', mapping: {} });
        expect(true satisfies AssertTypeEquality<typeof noMapping.discriminator, TSSchemaDiscriminatorDescriptor<'kind', {}>>).toBe(true);
        expect(getTSSchemaAnnotations({ discriminator: { propertyName: 'kind', mapping: [] } } as any).discriminator).toEqual({
          propertyName: 'kind',
          mapping: {},
        });
        const malformed = _annotations({ discriminator: { mapping: {} } });
        expect(malformed.discriminator).toBe(undefined);
        expect(true satisfies AssertTypeEquality<typeof malformed.discriminator, undefined>).toBe(true);
        expect(getTSSchemaAnnotations({ discriminator: 1 } as any).discriminator).toBe(undefined);
      });

      it('Returns the same annotations for the same fragment', () => {
        const fragment = { title: 'A' };
        expect(getTSSchemaAnnotations(fragment)).toBe(getTSSchemaAnnotations(fragment));
      });
    });

    describe('TSSchemaAnnotationsOf', () => {
      // Type-level only cases, with no runtime counterpart.
      it('Infers any annotations for the unspecified fragment', () => {
        // It may hold keywords its type does not declare (`deprecated`, `x-decorators`), so they can not be inferred as absent
        expect(true satisfies AssertTypeEquality<TSSchemaAnnotationsOf<JSONSchemaNotCollectionFragment>, TSSchemaAnnotations>).toBe(true);
      });

      it('Infers the examples of an optional example or examples', () => {
        // The single example tuple only stands in for absent `examples`
        type _Examples = TSSchemaAnnotationsOf<{ examples?: readonly [1]; example?: 2 }>['examples'];
        expect(true satisfies AssertTypeEquality<_Examples, readonly [1] | readonly [2] | undefined>).toBe(true);
      });

      it('Infers the decorators of an array of decorators of unknown length', () => {
        type _Decorators = TSSchemaAnnotationsOf<{ 'x-decorators': Array<{ name: 'A' } | { name: 'B'; arguments: { a: 1 } }> }>['decorators'];
        expect(
          true satisfies AssertTypeEquality<
            _Decorators,
            ReadonlyArray<TSSchemaDecoratorDescriptor<'A', {}, {}> | TSSchemaDecoratorDescriptor<'B', { a: 1 }, {}>>
          >,
        ).toBe(true);
      });
    });
  });
});
