import { describe, it, expect } from 'vitest';
import type { AssertTypeEquality, AssertTypeAssignable } from '@ofzza/tsstd';
import type {
  JSONSchemaFragmentIsReference,
  JSONSchemaFragmentType,
  JSONSchemaModelFragmentType,
  JSONSchemaReferenceDefinitionName,
  JSONSchemaReferenceFragment,
  JSONSchemaReferenceFragmentType,
  JSONSchemaUnescapedPointerSegment,
} from './index.js';

import type { default as jsonSchema } from '../../../res/sidecar/schema.json';
type JSONSchemaFixtureCollection = typeof jsonSchema;
//   ^?
type AssessmentModel = JSONSchemaFixtureCollection['$defs']['Assessment'];

import type { default as draft7Schema } from '../../../res/sidecar/draft7.json';
type JSONSchemaDraft7Collection = typeof draft7Schema;
//   ^?
import type { default as edgeSchema } from '../../../res/sidecar/edge.json';
type JSONSchemaEdgeCollection = typeof edgeSchema;
//   ^?
import type { default as openapi3Schema } from '../../../res/sidecar/openapi3.json';
type JSONSchemaOpenAPI3Collection = typeof openapi3Schema;
//   ^?

/**
 * Infers the type of a model definition from the fixture schema collection, addressed by name
 */
type _FixtureModel<TName extends string> = JSONSchemaFragmentType<{ readonly $ref: `#/$defs/${TName}` }, JSONSchemaFixtureCollection>;

/**
 * Self-referencing schema collection: a tree of nodes
 */
type _JSONSchemaTreeCollection = {
  readonly $defs: {
    readonly Node: {
      readonly type: 'object';
      readonly properties: {
        readonly value: { readonly type: 'string' };
        readonly children: { readonly type: 'array'; readonly items: { readonly $ref: '#/$defs/Node' } };
      };
      readonly required: readonly ['value', 'children'];
    };
  };
};

describe('JSONSchema', () => {
  // Type layer tests of ReferenceFragment.ts. The `JSONSchema > JSONSchema fragments > <Kind> fragment` tree is kept from when src/schema/JSONSchema/ was a
  // single file; src/reflection/JSONSchema/ReferenceFragment.test.ts mirrors it at runtime.
  describe('JSONSchema fragments', () => {
    // Each file in this directory holds the tests of one fragment kind under this describe.
    describe('$Ref fragment', () => {
      // JSONSchemaReferenceFragment / JSONSchemaFragmentIsReference, the value type JSONSchemaReferenceFragmentType, resolving `#/$defs/<name>` (or
      // `#/definitions/<name>`, or `#/components/schemas/<name>`) against a collection, and the JSONSchemaReferenceDefinitionName /
      // JSONSchemaUnescapedPointerSegment utilities it resolves with. Tested at type level only, against the res/schema.json fixture (whose models reference
      // each other and enums), res/draft7.json (a collection of `definitions`), res/openapi3.json (an OpenAPI 3 document, of `components.schemas`),
      // res/edge.json (definition names needing JSON pointer escapes) and a small inline recursive collection, by AssertTypeEquality and
      // AssertTypeAssignable.
      it('Detects a reference', () => {
        const _refTypeFragment = { $ref: '#/$defs/Assessment' } as const;
        //    ^?
        expect(true satisfies AssertTypeEquality<JSONSchemaFragmentIsReference<typeof _refTypeFragment>, true>).toBe(true);
        expect(true satisfies AssertTypeAssignable<typeof _refTypeFragment, JSONSchemaReferenceFragment>).toBe(true);
      });

      it('Rejects a non-reference', () => {
        expect(true satisfies AssertTypeEquality<JSONSchemaFragmentIsReference<AssessmentModel>, false>).toBe(true);
      });

      it('Resolves a reference against a collection', () => {
        // `kind` and `class` are not in Assessment's `required`, so they are compared through `Pick`, keeping them optional, where indexing the type would add
        // `undefined`.
        const _refTypeFragment = { $ref: '#/$defs/Assessment' } as const;
        type AssessmentType = JSONSchemaReferenceFragmentType<typeof _refTypeFragment, JSONSchemaFixtureCollection>;
        //   ^?
        expect(true satisfies AssertTypeEquality<AssessmentType, JSONSchemaModelFragmentType<AssessmentModel, JSONSchemaFixtureCollection>>).toBe(true);
        expect(true satisfies AssertTypeEquality<AssessmentType['id'], string>).toBe(true);
        expect(true satisfies AssertTypeEquality<Pick<AssessmentType, 'kind'>, { kind?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 }>).toBe(true);
        expect(true satisfies AssertTypeEquality<Pick<AssessmentType, 'class'>, { class?: _FixtureModel<'Class'> | null }>).toBe(true);
        expect(true satisfies AssertTypeEquality<AssessmentType['record']['battery']['isProctored'], boolean>).toBe(true);
      });

      it('Intersects a reference with its sibling keywords', () => {
        type Address = JSONSchemaFragmentType<{ readonly $ref: '#/$defs/Address'; readonly type: 'object' }, JSONSchemaFixtureCollection>;
        expect(true satisfies AssertTypeEquality<Address['city'], string>).toBe(true);
        expect(true satisfies AssertTypeEquality<Address['latitude'], number>).toBe(true);
      });

      it('Resolves a recursive reference', () => {
        type TreeNode = JSONSchemaFragmentType<{ readonly $ref: '#/$defs/Node' }, _JSONSchemaTreeCollection>;
        expect(true satisfies AssertTypeEquality<TreeNode['value'], string>).toBe(true);
        expect(true satisfies AssertTypeEquality<TreeNode['children'][number]['children'][number]['value'], string>).toBe(true);
      });

      it('Infers unknown from an unresolvable reference', () => {
        // A missing definition, a reference not of the `#/$defs/<name>` form and any reference with no collection given (the unspecified collection) all place
        // no constraint.
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceFragmentType<{ $ref: '#/$defs/Missing' }, JSONSchemaFixtureCollection>, unknown>).toBe(
          true,
        );
        expect(
          true satisfies AssertTypeEquality<JSONSchemaReferenceFragmentType<{ $ref: '#/definitions/Address' }, JSONSchemaFixtureCollection>, unknown>,
        ).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceFragmentType<{ $ref: '#/$defs/Address' }>, unknown>).toBe(true);
      });

      it('Resolves a reference into a draft 4 to 7 collection, of `definitions`', () => {
        type Person = JSONSchemaReferenceFragmentType<{ $ref: '#/definitions/Person' }, JSONSchemaDraft7Collection>;
        expect(true satisfies AssertTypeEquality<Person['name'], string>).toBe(true);
        expect(true satisfies AssertTypeEquality<Person['role'], 'admin' | 'user'>).toBe(true);
        expect(true satisfies AssertTypeEquality<NonNullable<Person['mentor']>['name'], string>).toBe(true);
      });

      it('Infers unknown from a reference naming the keyword the collection does not read', () => {
        // See PLAN.md › Segment 8 › Q1: a `#/$defs/` reference into a collection of `definitions` (and vice versa) points to nothing
        type Person = JSONSchemaReferenceFragmentType<{ $ref: '#/definitions/Person' }, JSONSchemaDraft7Collection>;
        expect(true satisfies AssertTypeEquality<Person['stale'], unknown>).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceFragmentType<{ $ref: '#/$defs/Role' }, JSONSchemaDraft7Collection>, unknown>).toBe(true);
      });

      it('Resolves a reference into an OpenAPI 3 document, of `components.schemas`', () => {
        type Owner = JSONSchemaReferenceFragmentType<{ $ref: '#/components/schemas/Owner' }, JSONSchemaOpenAPI3Collection>;
        expect(true satisfies AssertTypeEquality<Owner, { name: string; email: string | null }>).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/components/schemas/Owner', JSONSchemaOpenAPI3Collection>, 'Owner'>).toBe(
          true,
        );
        // A reference to another path, or deeper than a definition, points to nothing
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/definitions/Owner', JSONSchemaOpenAPI3Collection>, never>).toBe(true);
        expect(
          true satisfies AssertTypeEquality<
            JSONSchemaReferenceDefinitionName<'#/components/schemas/Owner/properties/name', JSONSchemaOpenAPI3Collection>,
            never
          >,
        ).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/components/responses/Owner', JSONSchemaOpenAPI3Collection>, never>).toBe(
          true,
        );
      });

      it('Resolves a reference whose definition name needs JSON pointer escapes', () => {
        type Escaped = JSONSchemaReferenceFragmentType<{ $ref: '#/$defs/Escaped' }, JSONSchemaEdgeCollection>;
        expect(true satisfies AssertTypeEquality<Escaped, { slash: string; tilde: number }>).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/$defs/a~1b', JSONSchemaEdgeCollection>, 'a/b'>).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/$defs/a~0b', JSONSchemaEdgeCollection>, 'a~b'>).toBe(true);
        // An unescaped `/` separates pointer segments: it never names `a/b`
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/$defs/a/b', JSONSchemaEdgeCollection>, never>).toBe(true);
      });

      it('Unescapes JSON pointer segments, `~1` before `~0`', () => {
        // `~01` is an escaped `~` followed by `1`, so it must unescape to `~1`, never to `/`
        expect(true satisfies AssertTypeEquality<JSONSchemaUnescapedPointerSegment<'a~1b~0c'>, 'a/b~c'>).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaUnescapedPointerSegment<'~01'>, '~1'>).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaUnescapedPointerSegment<'a%20b'>, 'a%20b'>).toBe(true);
      });

      it('Gets no definition name from a pointer deeper than a definition', () => {
        expect(
          true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/$defs/Assessment/properties/id', JSONSchemaFixtureCollection>, never>,
        ).toBe(true);
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceDefinitionName<'#/$defs/Assessment', JSONSchemaFixtureCollection>, 'Assessment'>).toBe(
          true,
        );
      });

      it('Infers unknown from a non-reference', () => {
        expect(true satisfies AssertTypeEquality<JSONSchemaReferenceFragmentType<{ type: 'string' }, JSONSchemaFixtureCollection>, unknown>).toBe(true);
      });
    });
  });
});
