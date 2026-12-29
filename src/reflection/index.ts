/**
 * Runtime reflection of JSON schemas. The package's main entry re-exports `reflect` and `asTypeGuard`, and as types only the reflection classes, the type
 * descriptors (with their constraints), the annotations and the validation errors and options; everything else here (the facets, property lookup, the
 * descriptor and annotation builders, the validator) is internal.
 *
 * Re-exports the JSON schema fragment facets in `./JSONSchema/` (the parsed form of a schema), the TSSchema* reflection classes wrapping them (`reflect`
 * reflecting a schema's root, its definitions and properties), the type descriptors describing their types, the annotations read from their fragments,
 * and the validation of values against them.
 */

export * from './JSONSchema/index.js';
export * from './TSSchemaReflection.js';
export * from './TypeDescriptor.js';
export * from './Annotations.js';
export * from './Validation.js';
