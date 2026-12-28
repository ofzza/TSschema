/**
 * Base class of every JSON schema fragment facet, and the runtime counterpart of `JSONSchemaFragmentTypeBranch`, splitting a fragment's `type`
 * array into branches.
 *
 * Every per-keyword facet class extends the base class defined here, so this file must never import any of them (or the router in
 * `FragmentFacets.ts`, which does) as a value: it is kept out of the facet files' import cycle, so that it is always evaluated before any class
 * extending it.
 */

import type {
  JSONSchema,
  JSONSchemaCollection,
  JSONSchemaDefinitionName,
  JSONSchemaFragmentType,
  JSONSchemaFragmentTypeBranch,
  JSONSchemaNotCollectionFragment,
  JSONSchemaNotNullableFragment,
} from '../../schema/JSONSchema/index.js';
import type { JSONSchemaCollectionFragmentFacet } from './CollectionFragment.js';
import { isJSONSchemaPrimitiveTypeName } from './JSONSchema.js';

/**
 * Parses a JSON schema fragment. Base class of every per-keyword fragment facet: a fragment carrying several keywords is parsed by an instance
 * of each matching facet class (see `createJSONSchemaFragmentFacets`).
 */
export abstract class JSONSchemaFragmentFacet<
  TSchema extends JSONSchemaCollection,
  TName extends JSONSchemaDefinitionName<TSchema> | undefined = JSONSchemaDefinitionName<TSchema> | undefined,
  TFragment extends JSONSchema = JSONSchemaNotCollectionFragment,
> {
  /**
   * Value type inferred from the parsed fragment (see `JSONSchemaFragmentType`), or from its root fragment for a collection (see
   * `JSONSchemaCollectionRootFragment`). Only meant for type inference, as `typeof facet.Type`: it holds no value, and throws if accessed at runtime.
   */
  public get Type(): _JSONSchemaParsedFragmentType<TFragment, TSchema> {
    throw new Error('This accessor should never be accessed, it is only meant to be used for type inference convenience: `typeof facet.Type`');
  }

  /**
   * Name of the fragment within its collection, or `undefined` for a nested (or root) fragment
   */
  public get name(): TName {
    return this._name;
  }

  /**
   * The parsed JSON fragment
   */
  public get fragment(): TFragment {
    return this._fragment;
  }

  /**
   * Facet of the JSON schema collection the fragment belongs to, against which every `$ref` is resolved, or `undefined` if the parsed schema has
   * no `$defs`
   */
  public get collection(): JSONSchemaCollectionFragmentFacet<TSchema> | undefined {
    return this._collection;
  }

  /**
   * The parsed JSON fragment
   */
  protected _fragment: TFragment;

  /**
   * Facet of the JSON schema collection the fragment belongs to, against which every `$ref` is resolved, or `undefined` if the parsed schema has
   * no `$defs`
   */
  protected _collection: JSONSchemaCollectionFragmentFacet<TSchema> | undefined;

  /**
   * Name of the fragment within its collection, or `undefined` for a nested (or root) fragment
   */
  protected _name: TName;

  /**
   * Parses a JSON schema fragment
   * @param fragment JSON fragment to parse
   * @param options Collection and name of the parsed fragment (see `JSONSchemaFragmentFacetOptions`)
   */
  public constructor(fragment: TFragment, { collection, name }: JSONSchemaFragmentFacetOptions<TSchema, TName> = {}) {
    this._fragment = fragment;
    this._collection = collection;
    this._name = name as TName;
  }

  // TODO: Not implemented yet (as in the type layer): `readOnly`, `writeOnly`
}

/**
 * Options of a JSON schema fragment facet, naming the collection the fragment is parsed in
 */
export type JSONSchemaFragmentFacetOptions<TSchema extends JSONSchemaCollection, TName extends JSONSchemaDefinitionName<TSchema> | undefined> = {
  /**
   * Facet of the JSON schema collection the fragment belongs to, against which every `$ref` is resolved. Omitted if the parsed schema has no
   * `$defs`, leaving every `$ref` unresolved.
   */
  collection?: JSONSchemaCollectionFragmentFacet<TSchema>;
  /**
   * Name of the fragment within the collection. Omitted for a nested (or root) fragment.
   */
  name?: TName;
};

/**
 * Splits a fragment whose `type` is an array naming `object`, `array` and / or `null` into branches, one per group of type names (`object`, `array`,
 * `null`, and all primitive types together as an array of type names). Each branch is the fragment with `type` narrowed to the group, keeping every other
 * keyword. Any other fragment is its own single branch. The runtime counterpart of `JSONSchemaFragmentTypeBranch`.
 * @param fragment JSON fragment to split
 * @returns Branches of the fragment, or an array holding just the fragment itself if its `type` needs no splitting
 */
export function getJSONSchemaFragmentTypeBranches<TFragment extends JSONSchemaNotCollectionFragment>(
  fragment: TFragment,
): Array<JSONSchemaFragmentTypeBranch<TFragment>> {
  const type = fragment?.type;
  if (!(type instanceof Array) || !(type.includes('object') || type.includes('array') || type.includes('null')))
    return [fragment as JSONSchemaFragmentTypeBranch<TFragment>];
  const primitives = type.filter((name) => isJSONSchemaPrimitiveTypeName(name));
  const groups = [
    ...(type.includes('object') ? ['object' as const] : []),
    ...(type.includes('array') ? ['array' as const] : []),
    ...(type.includes('null') ? ['null' as const] : []),
    ...(primitives.length ? [primitives] : []),
  ];
  return groups.map((group) => ({ ...fragment, type: group }) as JSONSchemaFragmentTypeBranch<TFragment>);
}

/**
 * Splits a fragment flagged nullable (OpenAPI's `nullable: true`, or Swagger 2.0's `x-nullable: true`) into the branches it accepts: the fragment
 * without its nullable flags, and `{ type: 'null' }`. The runtime counterpart of `JSONSchemaNullableFragment` / `JSONSchemaNotNullableFragment`.
 * @param fragment JSON fragment to split
 * @returns Branches of the fragment, or `undefined` if it is not flagged nullable
 */
export function getJSONSchemaNullableFragmentBranches<TFragment extends JSONSchemaNotCollectionFragment>(
  fragment: TFragment,
): [JSONSchemaNotNullableFragment<TFragment>, { type: 'null' }] | undefined {
  const flags = fragment as { nullable?: unknown; 'x-nullable'?: unknown };
  if (flags?.nullable !== true && flags?.['x-nullable'] !== true) return undefined;
  const { nullable: _nullable, 'x-nullable': _xNullable, ...rest } = flags;
  return [rest as JSONSchemaNotNullableFragment<TFragment>, { type: 'null' }];
}

/**
 * Gets the root fragment of a JSON schema collection, i.e. the collection with its `$defs`, `definitions` and `components` left out (all of them, as
 * only one is read, see `JSONSchemaDefinitionsPath`, and the others are no fragments). For an OpenAPI document, that is the document's other
 * members (`openapi`, `info`, `paths`, ...), none of them a JSON schema keyword: sharing no keyword with the all optional `JSONSchema` type, they are
 * not assignable to it, so they are intersected with the fragment type, which leaves a fragment with no keywords it reads (no facets, `unknown`).
 */
export type JSONSchemaCollectionRootFragment<TSchema extends JSONSchemaCollection> =
  Omit<TSchema, '$defs' | 'definitions' | 'components'> extends infer F
    ? // A fragment
      F extends JSONSchemaNotCollectionFragment
      ? F
      : // Members sharing no keyword with a fragment (an OpenAPI document's)
        F & JSONSchemaNotCollectionFragment
    : never;

/**
 * Infers the value type of a parsed fragment: of its root fragment for a collection, of the fragment itself otherwise
 */
type _JSONSchemaParsedFragmentType<TFragment extends JSONSchema, TSchema extends JSONSchemaCollection> =
  // Collection
  TFragment extends JSONSchemaCollection
    ? JSONSchemaFragmentType<JSONSchemaCollectionRootFragment<TFragment>, TSchema>
    : // Any other fragment
      TFragment extends JSONSchemaNotCollectionFragment
      ? JSONSchemaFragmentType<TFragment, TSchema>
      : unknown;
