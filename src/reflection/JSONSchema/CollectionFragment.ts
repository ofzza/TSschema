/**
 * Facets of JSON schema collections (schemas with `$defs`, draft 4 to 7 / Swagger 2.0 `definitions`, or OpenAPI 3 `components.schemas`): each of
 * the collection's definitions, parsed by name. A
 * collection facet is also the collection every other facet of the same schema resolves its `$ref` against.
 */

import type {
  JSONSchema,
  JSONSchemaCollection,
  JSONSchemaDefinitionName,
  JSONSchemaDefinitions,
  JSONSchemaDefinitionsPath,
  JSONSchemaNotCollectionFragment,
} from '../../schema/JSONSchema/index.js';
import { isJSONSchemaObject } from './JSONSchema.js';
import { JSONSchemaFragmentFacet } from './Fragment.js';
import { createJSONSchemaFragmentFacets, type JSONSchemaFragmentFacetOf, type JSONSchemaParsedFragment } from './FragmentFacets.js';

/**
 * Gets the path a JSON schema collection keeps its definitions at, as a JSON pointer relative to its root (without the leading `#/`): `$defs` if it
 * has a `$defs` object, else `definitions` if it has a `definitions` object, else `components/schemas` if it has a `components` object with a
 * `schemas` object, or `undefined` if it has none of them (it is not a collection). The runtime counterpart of `JSONSchemaDefinitionsPath`.
 * @param fragment JSON fragment to check
 * @returns Path the fragment's definitions are kept at, if any
 */
export function getJSONSchemaDefinitionsPath(fragment: JSONSchema | JSONSchemaCollection): JSONSchemaDefinitionsPath | undefined {
  const components = (fragment as { components?: unknown })?.components;
  return isJSONSchemaObject(fragment?.['$defs'])
    ? '$defs'
    : isJSONSchemaObject(fragment?.['definitions'])
      ? 'definitions'
      : isJSONSchemaObject(components) && isJSONSchemaObject((components as { schemas?: unknown }).schemas)
        ? 'components/schemas'
        : undefined;
}

/**
 * Gets the definitions of a JSON schema collection, by definition name: those at its definitions path (see `getJSONSchemaDefinitionsPath`), or
 * `undefined` if it is not a collection. The runtime counterpart of `JSONSchemaDefinitions`.
 * @param fragment JSON fragment to get the definitions of
 * @returns Definitions of the fragment, if it is a collection
 */
export function getJSONSchemaDefinitions<TSchema extends JSONSchema | JSONSchemaCollection>(
  fragment: TSchema,
): (TSchema extends JSONSchemaCollection ? JSONSchemaDefinitions<TSchema> : never) | undefined {
  const path = getJSONSchemaDefinitionsPath(fragment);
  return (path === undefined ? undefined : path.split('/').reduce((value: any, key) => value[key], fragment)) as
    (TSchema extends JSONSchemaCollection ? JSONSchemaDefinitions<TSchema> : never) | undefined;
}

/**
 * Parses a JSON schema collection, which is any schema fragment containing a `$defs` object (drafts 2019-09 and later), a `definitions` object
 * (drafts 4 to 7, Swagger 2.0) or a `components` object with a `schemas` object (OpenAPI 3), reading only one of them (see
 * `getJSONSchemaDefinitionsPath`). Parses each of its definitions on construction.
 *
 * Only a schema's root can be a collection (`#/$defs/<name>`, `#/definitions/<name>` and `#/components/schemas/<name>` references always point into
 * the root), so the router never parses one: it is parsed
 * by `parseJSONSchema`, next to the facets of the root's other keywords, all of which (and everything nested in them) resolve their `$ref` against
 * it.
 */
export class JSONSchemaCollectionFragmentFacet<TSchema extends JSONSchemaCollection> extends JSONSchemaFragmentFacet<TSchema, undefined, TSchema> {
  /**
   * Determines if a JSON schema fragment is a collection (i.e., contains a `$defs` or a `definitions` object, or a `components` object with a
   * `schemas` object). The runtime counterpart of
   * `JSONSchemaFragmentIsCollection`.
   * @param fragment JSON fragment to check
   * @returns `true` if the fragment is a collection
   */
  public static is(fragment: JSONSchema | JSONSchemaCollection): fragment is JSONSchemaCollection {
    return getJSONSchemaDefinitionsPath(fragment) !== undefined;
  }

  /**
   * Path the collection keeps its definitions at (`$defs`, `definitions` or `components/schemas`, see `getJSONSchemaDefinitionsPath`), which
   * every `$ref` into the collection must name, as `#/<path>/<name>`
   */
  public readonly path: JSONSchemaDefinitionsPath<TSchema>;

  /**
   * Names of all the collection's definitions
   */
  public readonly names: Array<JSONSchemaDefinitionName<TSchema>>;

  /**
   * Facets of each of the collection's definitions (of those at its `path`), by definition name: the facets of all
   * fragment types each fragment matches, or an empty array if it matches none
   */
  public readonly $defs: _JSONSchemaCollectionFragmentsFacets<TSchema>;

  /**
   * Parses a JSON schema collection. The collection is the collection its own fragments are parsed in.
   * @param fragment JSON schema collection to parse
   */
  public constructor(fragment: TSchema) {
    // The collection can not be passed to the base class as its own collection before it is constructed, so it is set as one right after
    super(fragment);
    this._collection = this;
    // Extract the definitions' path and names
    this.path = getJSONSchemaDefinitionsPath(fragment) as JSONSchemaDefinitionsPath<TSchema>;
    const definitions = getJSONSchemaDefinitions(fragment) as Record<PropertyKey, JSONSchemaNotCollectionFragment>;
    this.names = Object.keys(definitions) as Array<JSONSchemaDefinitionName<TSchema>>;
    // Extract fragments' facets
    this.$defs = Object.fromEntries(
      this.names.map((name) => [name, createJSONSchemaFragmentFacets(definitions[name], { collection: this, name })]),
    ) as unknown as _JSONSchemaCollectionFragmentsFacets<TSchema>;
  }
}

/**
 * Gets the fragment addressed by name from a JSON schema collection, as it is parsed (see `JSONSchemaParsedFragment`)
 */
export type JSONSchemaCollectionParsedFragment<
  TSchema extends JSONSchemaCollection,
  TName extends JSONSchemaDefinitionName<TSchema>,
> = JSONSchemaParsedFragment<JSONSchemaDefinitions<TSchema>[TName]>;

/**
 * Infers the facets of each of a JSON schema collection's definitions, by definition name
 */
type _JSONSchemaCollectionFragmentsFacets<TSchema extends JSONSchemaCollection> = {
  [TName in JSONSchemaDefinitionName<TSchema>]: Array<JSONSchemaFragmentFacetOf<TSchema, TName, JSONSchemaCollectionParsedFragment<TSchema, TName>>>;
};
