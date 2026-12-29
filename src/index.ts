// Type inference utilities
export type * from './schema/index.js';

// Runtime reflection: the `reflect` entry point and the `asTypeGuard` adapter, the reflection classes it creates, the type descriptors they describe
// their types by (with their constraints), their annotations and their validation errors and options (exported as types only)
export type { TSSchemaFragmentReflection, TSSchemaDefinitionReflection, TSSchemaPropertyReflection } from './reflection/index.js';
export { reflect, asTypeGuard } from './reflection/index.js';
export type {
  TSSchemaTypeDescriptor,
  TSSchemaUnknownTypeDescriptor,
  TSSchemaConstTypeDescriptor,
  TSSchemaEnumTypeDescriptor,
  TSSchemaPrimitiveTypeDescriptor,
  TSSchemaNullTypeDescriptor,
  TSSchemaArrayTypeDescriptor,
  TSSchemaRecordTypeDescriptor,
  TSSchemaModelTypeDescriptor,
  TSSchemaModelPropertyDescriptor,
  TSSchemaReferenceTypeDescriptor,
  TSSchemaAnyOfTypeDescriptor,
  TSSchemaAllOfTypeDescriptor,
  TSSchemaOneOfTypeDescriptor,
  TSSchemaNotTypeDescriptor,
  TSSchemaConstraints,
  TSSchemaPrimitiveConstraints,
  TSSchemaNumberConstraints,
  TSSchemaStringConstraints,
  TSSchemaArrayConstraints,
  TSSchemaObjectConstraints,
  TSSchemaAnnotations,
  TSSchemaDecoratorDescriptor,
  TSSchemaDecoratorValue,
  TSSchemaDiscriminatorDescriptor,
  TSSchemaValidationError,
  TSSchemaValidationOptions,
} from './reflection/index.js';
