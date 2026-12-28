/**
 * Typescript utilities for telling JSON schema collections (schemas containing `$defs`, or draft 4 to 7 `definitions`) apart from other JSON schema
 * fragments, and for getting a collection's definitions and their names.
 */

import type { JSONSchema } from './JSONSchema.js';

/**
 * Determines if a JSON schema fragment is a collection (i.e., contains a `$defs` or a `definitions` object).
 */
export type JSONSchemaFragmentIsCollection<T extends JSONSchema> = T extends JSONSchemaCollection ? true : false;
/**
 * Represents a JSON schema collection, which is any schema fragment containing a `$defs` object (drafts 2019-09 and later) or a `definitions` object
 * (drafts 4 to 7).
 */
export type JSONSchemaCollection = JSONSchema & ({ $defs: Record<string, JSONSchema> } | { definitions: Record<string, JSONSchema> });
/**
 * Gets the keyword a JSON schema collection keeps its definitions in: `$defs` if it has a `$defs` object, which wins over any `definitions`, or else
 * `definitions`. The default, unspecified collection infers either.
 */
export type JSONSchemaDefinitionsKeyword<T extends JSONSchemaCollection = JSONSchemaCollection> =
  // `$defs` (wins over `definitions`)
  T extends { $defs: Record<string, JSONSchema> }
    ? '$defs'
    : // `definitions`
      T extends { definitions: Record<string, JSONSchema> }
      ? 'definitions'
      : never;
/**
 * Gets the definitions of a JSON schema collection, by definition name: its `$defs` if it has a `$defs` object, which wins over any `definitions`,
 * or else its `definitions`. The default, unspecified collection infers a record of any fragments.
 */
export type JSONSchemaDefinitions<T extends JSONSchemaCollection = JSONSchemaCollection> =
  // `$defs` (wins over `definitions`)
  T extends { $defs: infer TDefinitions extends Record<string, JSONSchema> }
    ? TDefinitions
    : // `definitions`
      T extends { definitions: infer TDefinitions extends Record<string, JSONSchema> }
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
export type JSONSchemaFragmentIsNotCollection<T extends JSONSchema> = JSONSchemaFragmentIsCollection<T> extends true ? false : true;
/**
 * Represents a JSON schema definition, which is any schema fragment that is not a collection. Only a schema's root can be a collection, as
 * `#/$defs/<name>` and `#/definitions/<name>` references always point into the root.
 */
export type JSONSchemaNotCollectionFragment = JSONSchema & { $defs?: never; definitions?: never };
