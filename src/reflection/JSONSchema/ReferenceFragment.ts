/**
 * Facets of JSON schema `$ref` fragments: the name of the referenced fragment, and its facets, resolved lazily against the collection.
 */

import type {
  JSONSchema,
  JSONSchemaCollection,
  JSONSchemaDefinitionName,
  JSONSchemaReferenceDefinitionName,
  JSONSchemaReferenceFragment,
} from '../../schema/JSONSchema/index.js';
import type { JSONSchemaCollectionParsedFragment } from './CollectionFragment.js';
import { JSONSchemaFragmentFacet, type JSONSchemaFragmentFacetOptions } from './Fragment.js';
import type { JSONSchemaFragmentFacetOf } from './FragmentFacets.js';

/**
 * Unescapes a JSON pointer segment: `~1` to `/`, then `~0` to `~` (in this order, so that `~01` unescapes to `~1`). Percent-encoding is not decoded.
 * The runtime counterpart of `JSONSchemaUnescapedPointerSegment`.
 * @param segment JSON pointer segment to unescape
 * @returns Unescaped segment
 */
export function unescapeJSONSchemaPointerSegment(segment: string): string {
  return segment.replaceAll('~1', '/').replaceAll('~0', '~');
}

/**
 * Parses a JSON schema reference definition, which is any schema fragment containing a `$ref` property.
 */
export class JSONSchemaReferenceFragmentFacet<
  TSchema extends JSONSchemaCollection,
  TName extends JSONSchemaDefinitionName<TSchema> | undefined = JSONSchemaDefinitionName<TSchema> | undefined,
  TFragment extends JSONSchemaReferenceFragment = JSONSchemaReferenceFragment,
> extends JSONSchemaFragmentFacet<TSchema, TName, TFragment> {
  /**
   * Determines if a JSON schema fragment is a reference definition (i.e., contains a `$ref` string). The runtime counterpart of
   * `JSONSchemaFragmentIsReference`.
   * @param fragment JSON fragment to check
   * @returns `true` if the fragment is a reference definition
   */
  public static is(fragment: JSONSchema): fragment is JSONSchemaReferenceFragment {
    return typeof fragment?.['$ref'] === 'string';
  }

  /**
   * Name of the referenced fragment, parsed from a `#/$defs/<name>`, `#/definitions/<name>` or `#/components/schemas/<name>` reference (whichever
   * path the collection keeps its definitions at), its single pointer segment unescaped (`~1`, `~0`), or `undefined` if the reference is of any other form, names no fragment of
   * the collection, or the parsed schema has no definitions to resolve it against. As in the type layer, a reference is not percent-decoded, and
   * can not point anywhere but directly at a definition (`JSONSchemaReferenceDefinitionName`).
   */
  public readonly refName: _JSONSchemaReferenceFragmentRefName<TSchema, TFragment>;

  /**
   * Facets of the referenced fragment, as held by the collection, or `undefined` if the reference can not be resolved. Resolved lazily on access,
   * unlike an array type fragment's `items`: the referenced fragment is shared, not owned by this fragment, and (in)directly recursive references would
   * never finish constructing if resolved eagerly. Besides, the collection's facets are not available yet while it is still constructing them.
   */
  public get ref(): _JSONSchemaReferenceFragmentRefFacets<TSchema, _JSONSchemaReferenceFragmentRefName<TSchema, TFragment>> {
    return (
      this.refName === undefined ? undefined : this._collection?.$defs[this.refName as JSONSchemaDefinitionName<TSchema>]
    ) as _JSONSchemaReferenceFragmentRefFacets<TSchema, _JSONSchemaReferenceFragmentRefName<TSchema, TFragment>>;
  }

  /**
   * Parses a JSON schema reference definition
   * @param fragment JSON fragment to parse
   * @param options Collection and name of the parsed fragment (see `JSONSchemaFragmentFacetOptions`)
   */
  public constructor(fragment: TFragment, options: JSONSchemaFragmentFacetOptions<TSchema, TName> = {}) {
    super(fragment, options);
    const [, path, segment] = /^#\/(\$defs|definitions|components\/schemas)\/([^/]*)$/.exec(fragment['$ref']) ?? [];
    const name = path !== undefined && path === this._collection?.path ? unescapeJSONSchemaPointerSegment(segment) : undefined;
    this.refName = (
      name !== undefined && (this._collection?.names as Array<string> | undefined)?.includes(name) ? name : undefined
    ) as _JSONSchemaReferenceFragmentRefName<TSchema, TFragment>;
  }
}

/**
 * Infers the name of the fragment referenced by a reference fragment (see `JSONSchemaReferenceDefinitionName`). A reference of any other form, or one
 * naming no fragment of the collection, infers `undefined`; an unspecified (`string`) reference infers any definition name or `undefined`.
 */
type _JSONSchemaReferenceFragmentRefName<TSchema extends JSONSchemaCollection, TFragment extends JSONSchemaReferenceFragment> =
  // Unspecified reference
  string extends TFragment['$ref']
    ? JSONSchemaDefinitionName<TSchema> | undefined
    : JSONSchemaReferenceDefinitionName<TFragment['$ref'], TSchema> extends infer N
      ? // Any other reference
        [N] extends [never]
        ? undefined
        : // Reference to a fragment of the collection
          N
      : never;

/**
 * Infers the facets of the fragment(s) referenced by name, distributing over a union of names, or `undefined` for an unresolved reference
 */
type _JSONSchemaReferenceFragmentRefFacets<TSchema extends JSONSchemaCollection, TRefName> =
  // Resolved reference
  TRefName extends JSONSchemaDefinitionName<TSchema>
    ? Array<JSONSchemaFragmentFacetOf<TSchema, TRefName, JSONSchemaCollectionParsedFragment<TSchema, TRefName>>>
    : // Unresolved reference
      undefined;
