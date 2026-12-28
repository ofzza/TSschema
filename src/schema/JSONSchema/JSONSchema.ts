/**
 * JSON schema type, read as a lenient superset of drafts 4, 6, 7, 2019-09 and 2020-12: an override of the Draft 7 type which accepts the draft 4
 * forms of keywords it types differently, and makes every property optionally read-only so that schemas can be referenced as `as const`
 * constants and keep their literal types for inference; and the primitive value type names and types it is built from.
 */

import type {
  JSONSchema7 as OriginalJSONSchema,
  JSONSchema7Array as OriginalJSONSchemaArray,
  JSONSchema7Object as OriginalJSONSchemaObject,
  JSONSchema7Type as OriginalJSONSchemaType,
  JSONSchema7TypeName as OriginalJSONSchemaTypeName,
} from 'json-schema';

/**
 * Keywords the Draft 7 type types differently from an earlier draft, with the union of their types in every supported draft: draft 4's boolean
 * `exclusiveMinimum` / `exclusiveMaximum` (modifiers of `minimum` / `maximum`) next to the number of drafts 6 and later
 */
type _SupersetKeywords = {
  exclusiveMinimum: number | boolean;
  exclusiveMaximum: number | boolean;
};

/**
 * Makes every property of a type, recursively, optional and read-only, and gives every schema object (the Draft 7 schema type itself, wherever it
 * is nested) the superset types of `_SupersetKeywords`. Only the schema type itself is widened, never a key of the same name elsewhere (e.g. a
 * property named `exclusiveMinimum` in `properties`).
 */
type _DeepOptionallyReadOnly<T> = T extends unknown
  ? // A schema object: widen the superset keywords
    [T] extends [OriginalJSONSchema]
    ? [OriginalJSONSchema] extends [T]
      ? { readonly [K in keyof T]?: K extends keyof _SupersetKeywords ? _SupersetKeywords[K] : _DeepOptionallyReadOnly<T[K]> }
      : { readonly [K in keyof T]?: _DeepOptionallyReadOnly<T[K]> }
    : // Anything else
      { readonly [K in keyof T]?: _DeepOptionallyReadOnly<T[K]> }
  : never;

/**
 * JSON schema type, read as a lenient superset of drafts 4, 6, 7, 2019-09 and 2020-12: the Draft 7 schema type, with draft 4's boolean
 * `exclusiveMinimum` / `exclusiveMaximum` accepted, and every property made optional and read-only recursively so that `as const` schemas are
 * assignable to it
 */
export type JSONSchema = _DeepOptionallyReadOnly<OriginalJSONSchema>;

/**
 * Primitive value type names. `null` is not a primitive type here: like `object` and `array`, it has a fragment type of its own.
 */
export type JSONSchemaPrimitiveTypeName = Exclude<OriginalJSONSchemaTypeName, 'array' | 'object' | 'null'>;
/**
 * Primitive value types
 */
export type JSONSchemaPrimitiveType = Exclude<OriginalJSONSchemaType, OriginalJSONSchemaObject | OriginalJSONSchemaArray | null>;
/**
 * Maps a primitive type name, or a union of primitive type names, to its corresponding TypeScript type
 */
export type JSONSchemaPrimitiveTypeFromName<TName extends JSONSchemaPrimitiveTypeName> =
  // string
  TName extends 'string'
    ? string
    : // number
      TName extends 'number' | 'integer'
      ? number
      : // boolean
        TName extends 'boolean'
        ? boolean
        : // Fall through to 'never'
          never;
