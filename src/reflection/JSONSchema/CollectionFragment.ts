/**
 * Facets of JSON schema collections (schemas with `$defs`, or draft 4 to 7 `definitions`): each of the collection's definitions, parsed by name. A
 * collection facet is also the collection every other facet of the same schema resolves its `$ref` against.
 */

import type {
  JSONSchema,
  JSONSchemaCollection,
  JSONSchemaDefinitionName,
  JSONSchemaDefinitions,
  JSONSchemaDefinitionsKeyword,
  JSONSchemaNotCollectionFragment,
} from '../../schema/JSONSchema/index.js';
import { isJSONSchemaObject } from './JSONSchema.js';
import { JSONSchemaFragmentFacet } from './Fragment.js';
import { createJSONSchemaFragmentFacets, type JSONSchemaFragmentFacetOf, type JSONSchemaParsedFragment } from './FragmentFacets.js';

/**
 * Gets the keyword a JSON schema collection keeps its definitions in: `$defs` if it has a `$defs` object, which wins over any `definitions`, or else
 * `definitions`, or `undefined` if it has neither (it is not a collection). The runtime counterpart of `JSONSchemaDefinitionsKeyword`.
 * @param fragment JSON fragment to check
 * @returns Keyword the fragment's definitions are kept in, if any
 */
export function getJSONSchemaDefinitionsKeyword(fragment: JSONSchema): '$defs' | 'definitions' | undefined {
  return isJSONSchemaObject(fragment?.['$defs']) ? '$defs' : isJSONSchemaObject(fragment?.['definitions']) ? 'definitions' : undefined;
}

/**
 * Parses a JSON schema collection, which is any schema fragment containing a `$defs` object (drafts 2019-09 and later) or a `definitions` object
 * (drafts 4 to 7), `$defs` winning over `definitions` if it has both. Parses each of its definitions on construction.
 *
 * Only a schema's root can be a collection (`#/$defs/<name>` and `#/definitions/<name>` references always point into the root), so the router never parses one: it is parsed
 * by `parseJSONSchema`, next to the facets of the root's other keywords, all of which (and everything nested in them) resolve their `$ref` against
 * it.
 */
export class JSONSchemaCollectionFragmentFacet<TSchema extends JSONSchemaCollection> extends JSONSchemaFragmentFacet<TSchema, undefined, TSchema> {
  /**
   * Determines if a JSON schema fragment is a collection (i.e., contains a `$defs` or a `definitions` object). The runtime counterpart of
   * `JSONSchemaFragmentIsCollection`.
   * @param fragment JSON fragment to check
   * @returns `true` if the fragment is a collection
   */
  public static is(fragment: JSONSchema): fragment is JSONSchemaCollection {
    return getJSONSchemaDefinitionsKeyword(fragment) !== undefined;
  }

  /**
   * Keyword the collection keeps its definitions in (`$defs`, or `definitions` if it has no `$defs` object), which every `$ref` into the collection
   * must name
   */
  public readonly keyword: JSONSchemaDefinitionsKeyword<TSchema>;

  /**
   * Names of all the collection's definitions
   */
  public readonly names: Array<JSONSchemaDefinitionName<TSchema>>;

  /**
   * Facets of each of the collection's definitions (of its `$defs`, or of its `definitions`, see `keyword`), by definition name: the facets of all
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
    // Extract the definitions' keyword and names
    this.keyword = getJSONSchemaDefinitionsKeyword(fragment) as JSONSchemaDefinitionsKeyword<TSchema>;
    const definitions = fragment[this.keyword as '$defs' | 'definitions'] as Record<PropertyKey, JSONSchemaNotCollectionFragment>;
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
