/**
 * Facets of JSON schema primitive `type` fragments (`string`, `number`, `integer`, `boolean`; `null` has a fragment facet of its own): the
 * primitive type name(s), and the validation keywords applying to numbers and strings.
 */

import type { JSONSchema, JSONSchemaCollection, JSONSchemaDefinitionName, JSONSchemaPrimitiveTypeFragment } from '../../schema/JSONSchema/index.js';
import { JSONSchemaFragmentFacet, type JSONSchemaFragmentFacetOptions } from './Fragment.js';
import { getJSONSchemaKeyword, isJSONSchemaPrimitiveTypeName, type JSONSchemaKeyword } from './JSONSchema.js';

/**
 * Parses a JSON schema primitive type definition, which is any schema fragment containing a `type` property naming a primitive type, or an array of
 * primitive type names. Parses the validation keywords of numbers and strings too, each `undefined` if absent or not of the keyword's value type: which
 * of them apply depends on the type, so the type descriptor of each primitive type keeps only its own (see `getTSSchemaTypeDescriptor`).
 */
export class JSONSchemaPrimitiveTypeFragmentFacet<
  TSchema extends JSONSchemaCollection,
  TName extends JSONSchemaDefinitionName<TSchema> | undefined = JSONSchemaDefinitionName<TSchema> | undefined,
  TFragment extends JSONSchemaPrimitiveTypeFragment = JSONSchemaPrimitiveTypeFragment,
> extends JSONSchemaFragmentFacet<TSchema, TName, TFragment> {
  /**
   * Determines if a JSON schema fragment is a primitive type definition (i.e., contains a `type` property naming a primitive type, or an array of
   * primitive type names only). The runtime counterpart of `JSONSchemaFragmentIsPrimitiveType`.
   * @param fragment JSON fragment to check
   * @returns `true` if the fragment is a primitive type definition
   */
  public static is(fragment: JSONSchema): fragment is JSONSchemaPrimitiveTypeFragment {
    const type = fragment?.type;
    return type instanceof Array ? type.every((name) => isJSONSchemaPrimitiveTypeName(name)) : isJSONSchemaPrimitiveTypeName(type);
  }

  /**
   * The fragment's `type`: a primitive type name, or an array of primitive type names
   */
  public readonly type: TFragment['type'];

  /**
   * The fragment's `minimum` (an inclusive lower bound of a number), or `undefined` if it has none, or if a draft 4 `exclusiveMinimum: true` makes
   * it exclusive (see `exclusiveMinimum`)
   */
  public readonly minimum: _JSONSchemaInclusiveBound<TFragment, 'minimum', 'exclusiveMinimum'>;

  /**
   * The fragment's `maximum` (an inclusive upper bound of a number), or `undefined` if it has none, or if a draft 4 `exclusiveMaximum: true` makes
   * it exclusive (see `exclusiveMaximum`)
   */
  public readonly maximum: _JSONSchemaInclusiveBound<TFragment, 'maximum', 'exclusiveMaximum'>;

  /**
   * The fragment's `exclusiveMinimum` (an exclusive lower bound of a number), or `undefined` if it has none. The draft 4 boolean form is normalized
   * to the draft 6+ number: `true` makes `minimum` the exclusive bound, `false` is no exclusive bound.
   */
  public readonly exclusiveMinimum: _JSONSchemaExclusiveBound<TFragment, 'minimum', 'exclusiveMinimum'>;

  /**
   * The fragment's `exclusiveMaximum` (an exclusive upper bound of a number), or `undefined` if it has none. The draft 4 boolean form is normalized
   * to the draft 6+ number: `true` makes `maximum` the exclusive bound, `false` is no exclusive bound.
   */
  public readonly exclusiveMaximum: _JSONSchemaExclusiveBound<TFragment, 'maximum', 'exclusiveMaximum'>;

  /**
   * The fragment's `multipleOf` (a number must be a multiple of it), or `undefined` if it has none
   */
  public readonly multipleOf: JSONSchemaKeyword<TFragment, 'multipleOf', number>;

  /**
   * The fragment's `minLength` (the minimum length of a string), or `undefined` if it has none
   */
  public readonly minLength: JSONSchemaKeyword<TFragment, 'minLength', number>;

  /**
   * The fragment's `maxLength` (the maximum length of a string), or `undefined` if it has none
   */
  public readonly maxLength: JSONSchemaKeyword<TFragment, 'maxLength', number>;

  /**
   * The fragment's `pattern` (a regular expression a string must match), or `undefined` if it has none
   */
  public readonly pattern: JSONSchemaKeyword<TFragment, 'pattern', string>;

  /**
   * The fragment's `format` (e.g. `"date"`, `"uuid"` for a string, or a custom format like `"decimal"` for a number), or `undefined` if it has none
   */
  public readonly format: JSONSchemaKeyword<TFragment, 'format', string>;

  /**
   * The fragment's `contentEncoding` (e.g. `"base64"`), or `undefined` if it has none
   */
  public readonly contentEncoding: JSONSchemaKeyword<TFragment, 'contentEncoding', string>;

  /**
   * Parses a JSON schema primitive type definition
   * @param fragment JSON fragment to parse
   * @param options Collection and name of the parsed fragment (see `JSONSchemaFragmentFacetOptions`)
   */
  public constructor(fragment: TFragment, options: JSONSchemaFragmentFacetOptions<TSchema, TName> = {}) {
    super(fragment, options);
    this.type = fragment['type'];
    const [minimum, exclusiveMinimum] = _getJSONSchemaBounds(fragment, 'minimum', 'exclusiveMinimum');
    const [maximum, exclusiveMaximum] = _getJSONSchemaBounds(fragment, 'maximum', 'exclusiveMaximum');
    this.minimum = minimum as _JSONSchemaInclusiveBound<TFragment, 'minimum', 'exclusiveMinimum'>;
    this.maximum = maximum as _JSONSchemaInclusiveBound<TFragment, 'maximum', 'exclusiveMaximum'>;
    this.exclusiveMinimum = exclusiveMinimum as _JSONSchemaExclusiveBound<TFragment, 'minimum', 'exclusiveMinimum'>;
    this.exclusiveMaximum = exclusiveMaximum as _JSONSchemaExclusiveBound<TFragment, 'maximum', 'exclusiveMaximum'>;
    this.multipleOf = getJSONSchemaKeyword(fragment, 'multipleOf', 'number') as JSONSchemaKeyword<TFragment, 'multipleOf', number>;
    this.minLength = getJSONSchemaKeyword(fragment, 'minLength', 'number') as JSONSchemaKeyword<TFragment, 'minLength', number>;
    this.maxLength = getJSONSchemaKeyword(fragment, 'maxLength', 'number') as JSONSchemaKeyword<TFragment, 'maxLength', number>;
    this.pattern = getJSONSchemaKeyword(fragment, 'pattern', 'string') as JSONSchemaKeyword<TFragment, 'pattern', string>;
    this.format = getJSONSchemaKeyword(fragment, 'format', 'string') as JSONSchemaKeyword<TFragment, 'format', string>;
    this.contentEncoding = getJSONSchemaKeyword(fragment, 'contentEncoding', 'string') as JSONSchemaKeyword<TFragment, 'contentEncoding', string>;
  }
}

/**
 * Gets a bound of a number from a fragment, as its inclusive and exclusive bound, normalizing the draft 4 boolean exclusive keyword to the draft 6+
 * number: `true` makes the inclusive keyword's value the exclusive bound (leaving no inclusive bound), `false` (or any other value but a number) is
 * no exclusive bound
 * @param fragment JSON fragment to read the bound of
 * @param inclusive Inclusive keyword (`minimum` / `maximum`)
 * @param exclusive Exclusive keyword (`exclusiveMinimum` / `exclusiveMaximum`)
 * @returns The inclusive and the exclusive bound, each `undefined` if there is none
 */
function _getJSONSchemaBounds(fragment: unknown, inclusive: string, exclusive: string): [number | undefined, number | undefined] {
  const bound = getJSONSchemaKeyword(fragment, inclusive, 'number') as number | undefined;
  const exclusiveBound = getJSONSchemaKeyword(fragment, exclusive, 'unknown');
  return exclusiveBound === true ? [undefined, bound] : [bound, typeof exclusiveBound === 'number' ? exclusiveBound : undefined];
}

/**
 * Infers a fragment's inclusive bound of a number (see `_getJSONSchemaBounds`): the inclusive keyword's value, or `undefined` if a draft 4 `true`
 * exclusive keyword makes it exclusive. Distributes over a union of fragments.
 */
type _JSONSchemaInclusiveBound<TFragment, TInclusive extends string, TExclusive extends string> = TFragment extends unknown
  ? JSONSchemaKeyword<TFragment, TExclusive, number | boolean> extends infer TExclusiveBound
    ? // Distribute over the exclusive keyword's values: `true` makes the bound exclusive
      TExclusiveBound extends true
      ? undefined
      : JSONSchemaKeyword<TFragment, TInclusive, number>
    : never
  : never;

/**
 * Infers a fragment's exclusive bound of a number (see `_getJSONSchemaBounds`): the exclusive keyword's number, the inclusive keyword's value if a
 * draft 4 exclusive keyword is `true`, or `undefined`. Distributes over a union of fragments.
 */
type _JSONSchemaExclusiveBound<TFragment, TInclusive extends string, TExclusive extends string> = TFragment extends unknown
  ? JSONSchemaKeyword<TFragment, TExclusive, number | boolean> extends infer TExclusiveBound
    ? // Distribute over the exclusive keyword's values
      TExclusiveBound extends number
      ? TExclusiveBound
      : // Draft 4 `true`: the inclusive keyword's value is the exclusive bound
        TExclusiveBound extends true
        ? JSONSchemaKeyword<TFragment, TInclusive, number>
        : // Draft 4 `false`, or none
          undefined
    : never
  : never;
