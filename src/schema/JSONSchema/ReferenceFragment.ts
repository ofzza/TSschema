/**
 * Typescript utilities for JSON schema `$ref` fragments: detection and value type inference, resolving references against a JSON schema collection.
 */

import type { JSONSchema } from './JSONSchema.js';
import type {
  JSONSchemaCollection,
  JSONSchemaDefinitionName,
  JSONSchemaDefinitions,
  JSONSchemaDefinitionsPath,
  JSONSchemaNotCollectionFragment,
} from './CollectionFragment.js';
import type { JSONSchemaFragmentType } from './Fragment.js';

/**
 * Represents a JSON schema reference definition, which is any schema fragment containing a `$ref` property.
 */
export type JSONSchemaReferenceFragment = JSONSchemaNotCollectionFragment & {
  $ref: string;
};
/**
 * Determines if a JSON schema fragment is a reference definition (i.e., contains a `$ref` property).
 */
export type JSONSchemaFragmentIsReference<T extends JSONSchema> = T extends JSONSchemaReferenceFragment ? true : false;
/**
 * Replaces every occurrence of a substring in a string
 */
type _ReplaceAll<TString extends string, TFrom extends string, TTo extends string> = TString extends `${infer THead}${TFrom}${infer TRest}`
  ? `${THead}${TTo}${_ReplaceAll<TRest, TFrom, TTo>}`
  : TString;
/**
 * Unescapes a JSON pointer segment: `~1` to `/`, then `~0` to `~` (in this order, so that `~01` unescapes to `~1`). Percent-encoding is not decoded.
 */
export type JSONSchemaUnescapedPointerSegment<T extends string> = _ReplaceAll<_ReplaceAll<T, '~1', '/'>, '~0', '~'>;
/**
 * Gets the name of the definition a `$ref` points to in a JSON schema collection: a `#/$defs/<name>`, `#/definitions/<name>` or
 * `#/components/schemas/<name>` reference, whichever path the collection keeps its definitions at (see `JSONSchemaDefinitionsPath`), with a single,
 * unescaped pointer segment naming one of its definitions. Any other reference (a deeper pointer, another path, a missing definition, an
 * unspecified `string`) infers `never`.
 */
export type JSONSchemaReferenceDefinitionName<TRef extends string, TSchemaCollection extends JSONSchemaCollection = JSONSchemaCollection> =
  // Reference into the collection's definitions
  TRef extends `#/${JSONSchemaDefinitionsPath<TSchemaCollection>}/${infer TSegment}`
    ? // A deeper pointer: not a definition
      TSegment extends `${string}/${string}`
      ? never
      : // A single segment: the definition it names, if any
        JSONSchemaUnescapedPointerSegment<TSegment> extends infer TName extends JSONSchemaDefinitionName<TSchemaCollection>
        ? TName
        : never
    : // Any other reference
      never;
/**
 * Infers a value type from a JSON schema reference definition, by resolving a `#/$defs/<name>` (or `#/definitions/<name>`, or
 * `#/components/schemas/<name>`) reference against the given schema collection (see `JSONSchemaReferenceDefinitionName`). Any other reference, or a
 * reference to a definition missing from the collection, places no constraint and infers `unknown`.
 */
export type JSONSchemaReferenceFragmentType<
  T extends JSONSchemaNotCollectionFragment,
  TSchemaCollection extends JSONSchemaCollection = JSONSchemaCollection,
> = T extends {
  $ref: infer P extends string;
}
  ? JSONSchemaReferenceDefinitionName<P, TSchemaCollection> extends infer N
    ? // Unresolved reference
      [N] extends [never]
      ? unknown
      : // Resolved reference
        N extends keyof JSONSchemaDefinitions<TSchemaCollection>
        ? JSONSchemaDefinitions<TSchemaCollection>[N] extends infer M extends JSONSchemaNotCollectionFragment
          ? JSONSchemaFragmentType<M, TSchemaCollection>
          : unknown
        : unknown
    : unknown
  : unknown;
