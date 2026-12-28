/**
 * Typescript utilities for telling JSON schema collections (schemas containing `$defs`, draft 4 to 7 / Swagger 2.0 `definitions`, or OpenAPI 3
 * `components.schemas`) apart from other JSON schema fragments, and for getting a collection's definitions and their names.
 */

import type { JSONSchema } from './JSONSchema.js';

/**
 * Determines if a JSON schema fragment is a collection (i.e., contains a `$defs` or a `definitions` object, or a `components` object with a `schemas`
 * object).
 */
export type JSONSchemaFragmentIsCollection<T extends JSONSchema | JSONSchemaCollection> = T extends JSONSchemaCollection ? true : false;
/**
 * Represents a JSON schema collection, which is any schema fragment containing a `$defs` object (drafts 2019-09 and later), a `definitions` object
 * (drafts 4 to 7, and Swagger 2.0 documents) or a `components` object with a `schemas` object (OpenAPI 3 documents).
 */
export type JSONSchemaCollection = JSONSchema &
  ({ $defs: Record<string, JSONSchema> } | { definitions: Record<string, JSONSchema> } | { components: { schemas: { [name: string]: JSONSchema } } });
/**
 * Gets the path a JSON schema collection keeps its definitions at, as a JSON pointer relative to its root (without the leading `#/`), so that
 * `#/<path>/<name>` references a definition: `$defs` if it has a `$defs` object, else `definitions` if it has a `definitions` object, else
 * `components/schemas`. Only one is ever read. The default, unspecified collection infers any of them.
 */
export type JSONSchemaDefinitionsPath<T extends JSONSchemaCollection = JSONSchemaCollection> =
  // `$defs` (wins over the others)
  T extends { $defs: Record<string, JSONSchema> }
    ? '$defs'
    : // `definitions` (wins over `components.schemas`)
      T extends { definitions: Record<string, JSONSchema> }
      ? 'definitions'
      : // `components.schemas`
        T extends { components: { schemas: Record<string, JSONSchema> } }
        ? 'components/schemas'
        : never;
/**
 * Gets the definitions of a JSON schema collection, by definition name: those at its definitions path (see `JSONSchemaDefinitionsPath`). The default,
 * unspecified collection infers a record of any fragments.
 */
export type JSONSchemaDefinitions<T extends JSONSchemaCollection = JSONSchemaCollection> =
  // `$defs` (wins over the others)
  T extends { $defs: infer TDefinitions extends Record<string, JSONSchema> }
    ? TDefinitions
    : // `definitions` (wins over `components.schemas`)
      T extends { definitions: infer TDefinitions extends Record<string, JSONSchema> }
      ? TDefinitions
      : // `components.schemas`
        T extends { components: { schemas: infer TDefinitions extends Record<string, JSONSchema> } }
        ? TDefinitions
        : never;
/**
 * Gets the names of all definitions of a JSON schema collection (see `JSONSchemaDefinitions`). The default, unspecified collection infers
 * `string | number`.
 */
export type JSONSchemaDefinitionName<T extends JSONSchemaCollection = JSONSchemaCollection> = keyof JSONSchemaDefinitions<T>;
/**
 * Determines if a JSON schema fragment is a definition (i.e., not a collection).
 */
export type JSONSchemaFragmentIsNotCollection<T extends JSONSchema | JSONSchemaCollection> = JSONSchemaFragmentIsCollection<T> extends true ? false : true;
/**
 * Represents a JSON schema definition, which is any schema fragment that is not a collection. Only a schema's root can be a collection, as
 * `#/$defs/<name>`, `#/definitions/<name>` and `#/components/schemas/<name>` references always point into the root, so nested `$defs`, `definitions`
 * and `components` are forbidden.
 */
export type JSONSchemaNotCollectionFragment = JSONSchema & { $defs?: never; definitions?: never; components?: never };
