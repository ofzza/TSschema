/**
 * Typescript utilities for inferring value types from JSON schema fragments.
 *
 * Builds on `JSONSchema`, a lenient superset of drafts 4 to 2020-12 overriding the Draft 7 type, which makes every property optionally read-only, so
 * that schemas can be referenced as `as const` constants and keep their literal types for inference.
 */

export type { JSONSchema, JSONSchemaPrimitiveTypeName, JSONSchemaPrimitiveType, JSONSchemaPrimitiveTypeFromName } from './JSONSchema.js';
export type {
  JSONSchemaFragmentIsCollection,
  JSONSchemaCollection,
  JSONSchemaDefinitionName,
  JSONSchemaFragmentIsNotCollection,
  JSONSchemaNotCollectionFragment,
  JSONSchemaDefinitions,
  JSONSchemaDefinitionsPath,
} from './CollectionFragment.js';
export type {
  JSONSchemaFragmentType,
  JSONSchemaFragmentTypeBranch,
  JSONSchemaNullableFragment,
  JSONSchemaFragmentIsNullable,
  JSONSchemaNotNullableFragment,
} from './Fragment.js';
export type { JSONSchemaModelFragment, JSONSchemaFragmentIsModel, JSONSchemaFragmentPropertyName, JSONSchemaModelFragmentType } from './ModelFragment.js';
export type { JSONSchemaConstFragment, JSONSchemaFragmentIsConst, JSONSchemaConstFragmentType } from './ConstFragment.js';
export type { JSONSchemaEnumFragment, JSONSchemaFragmentIsEnum, JSONSchemaEnumFragmentType } from './EnumFragment.js';
export type { JSONSchemaPrimitiveTypeFragment, JSONSchemaFragmentIsPrimitiveType, JSONSchemaPrimitiveTypeFragmentType } from './PrimitiveTypeFragment.js';
export type { JSONSchemaNullTypeFragment, JSONSchemaFragmentIsNullType, JSONSchemaNullTypeFragmentType } from './NullTypeFragment.js';
export type { JSONSchemaArrayTypeFragment, JSONSchemaFragmentIsArrayType, JSONSchemaArrayTypeFragmentType } from './ArrayTypeFragment.js';
export type { JSONSchemaObjectTypeFragment, JSONSchemaFragmentIsObjectType, JSONSchemaObjectTypeFragmentType } from './ObjectTypeFragment.js';
export type { JSONSchemaAllOfTypeFragment, JSONSchemaFragmentIsAllOfType, JSONSchemaAllOfTypeFragmentType } from './AllOfTypeFragment.js';
export type { JSONSchemaAnyOfTypeFragment, JSONSchemaFragmentIsAnyOfType, JSONSchemaAnyOfTypeFragmentType } from './AnyOfTypeFragment.js';
export type { JSONSchemaOneOfTypeFragment, JSONSchemaFragmentIsOneOfType, JSONSchemaOneOfTypeFragmentType } from './OneOfTypeFragment.js';
export type { JSONSchemaNotTypeFragment, JSONSchemaFragmentIsNotType, JSONSchemaNotTypeFragmentType } from './NotTypeFragment.js';
export type {
  JSONSchemaReferenceFragment,
  JSONSchemaFragmentIsReference,
  JSONSchemaReferenceFragmentType,
  JSONSchemaReferenceDefinitionName,
  JSONSchemaUnescapedPointerSegment,
} from './ReferenceFragment.js';
