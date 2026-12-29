/**
 * Validation: checking a value against a JSON schema fragment, keyword by keyword, by walking the facets the fragment was parsed into.
 *
 * Only the keywords the facets parse are validated, so validation agrees with the value types inferred from the same fragment (see
 * `JSONSchemaFragmentType`), including where they deliberately read a schema differently from the JSON Schema specification (a fragment with `properties`
 * and no `type` is a model, keywords next to a `$ref` apply in every draft, OpenAPI's `nullable` means "or null" on any fragment). Keywords the facets
 * do not parse are ignored, as they are by type inference. A value accepted by validation is always of the inferred type, which is what makes a
 * reflection's `isValid` a sound type guard; validation may reject values the inferred type allows (e.g. a string too short for its `minLength`).
 *
 * This file imports facets only, never a reflection class, so it stays out of the reflection classes' import cycle.
 */

import {
  JSONSchemaAllOfTypeFragmentFacet,
  JSONSchemaAnyOfTypeFragmentFacet,
  JSONSchemaArrayTypeFragmentFacet,
  JSONSchemaConstFragmentFacet,
  JSONSchemaEnumFragmentFacet,
  JSONSchemaModelFragmentFacet,
  JSONSchemaNotTypeFragmentFacet,
  JSONSchemaNullTypeFragmentFacet,
  JSONSchemaObjectTypeFragmentFacet,
  JSONSchemaOneOfTypeFragmentFacet,
  JSONSchemaPrimitiveTypeFragmentFacet,
  JSONSchemaReferenceFragmentFacet,
  getJSONSchemaDefinitions,
  type JSONSchemaFragmentFacet,
} from './JSONSchema/index.js';

// #region Validation errors and options

/**
 * Represents a validation error: one keyword of a JSON schema a value failed, at one position within the value
 */
export interface TSSchemaValidationError {
  /**
   * JSON pointer of the failing value within the validated value (e.g. `/students/0/name`), or `''` for the validated value itself
   */
  path: string;
  /**
   * The keyword the value failed (e.g. `type`, `required`, `minLength`), or `false` for the boolean schema `false`
   */
  keyword: string;
  /**
   * Short English description of the failure
   */
  message: string;
}

/**
 * Represents the options of validating a value against a JSON schema fragment
 */
export interface TSSchemaValidationOptions {
  /**
   * Checkers of `format` values, by format name, each returning whether a value is of its format. No format is checked by default: a format with no
   * checker is accepted as is.
   */
  formats?: Record<string, (value: unknown) => boolean>;
}

// #endregion

// #region Validation

/**
 * Determines if a value is valid against a JSON schema fragment, stopping at its first failure
 * @param facets Facets the fragment was parsed into
 * @param fragment The fragment, as declared (so possibly a boolean schema)
 * @param value Value to validate
 * @param options Validation options (see `TSSchemaValidationOptions`)
 * @returns `true` if the value is valid against the fragment
 */
export function isTSSchemaValidValue(
  facets: ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>,
  fragment: unknown,
  value: unknown,
  options: TSSchemaValidationOptions = {},
): boolean {
  return _validateFragment(facets, fragment, value, '', { formats: options.formats ?? {}, references: [] });
}

/**
 * Validates a value against a JSON schema fragment, collecting every failure
 * @param facets Facets the fragment was parsed into
 * @param fragment The fragment, as declared (so possibly a boolean schema)
 * @param value Value to validate
 * @param options Validation options (see `TSSchemaValidationOptions`)
 * @returns Every validation error, or an empty array if the value is valid against the fragment
 */
export function getTSSchemaValidationErrors(
  facets: ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>,
  fragment: unknown,
  value: unknown,
  options: TSSchemaValidationOptions = {},
): Array<TSSchemaValidationError> {
  const errors: Array<TSSchemaValidationError> = [];
  _validateFragment(facets, fragment, value, '', { errors, formats: options.formats ?? {}, references: [] });
  return errors;
}

/**
 * State of one validation: where errors are collected (none when stopping at the first failure), the format checkers, and the references being
 * resolved, with the value each is resolved for (see `_validateReference`)
 */
type _TSSchemaValidationContext = {
  errors?: Array<TSSchemaValidationError>;
  formats: Record<string, (value: unknown) => boolean>;
  references: Array<{ facets: ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>; value: unknown }>;
};

/**
 * Validates a value against a fragment: against every facet of it at once, or rejected outright by the boolean schema `false`
 * @param facets Facets the fragment was parsed into
 * @param fragment The fragment, as declared
 * @param value Value to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the value is valid
 */
function _validateFragment(
  facets: ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>,
  fragment: unknown,
  value: unknown,
  path: string,
  context: _TSSchemaValidationContext,
): boolean {
  // The boolean schema `false` parses to no facets, but rejects every value
  if (fragment === false) return _fail(context, path, 'false', 'must not be present, as the schema is false');
  let valid = true;
  for (const facet of facets) {
    if (!_validateFacet(facet, value, path, context)) {
      valid = false;
      if (context.errors === undefined) return false;
    }
  }
  return valid;
}

/**
 * Validates a value against a single facet
 * @param facet Facet to validate against
 * @param value Value to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the value is valid
 */
function _validateFacet(facet: JSONSchemaFragmentFacet<any, any, any>, value: unknown, path: string, context: _TSSchemaValidationContext): boolean {
  // Model
  if (facet instanceof JSONSchemaModelFragmentFacet) return _validateModel(facet, value, path, context);
  // Const
  if (facet instanceof JSONSchemaConstFragmentFacet) return _isJSONEqual(value, facet.const) || _fail(context, path, 'const', 'must be equal to the constant');
  // Enum
  if (facet instanceof JSONSchemaEnumFragmentFacet)
    return (
      (facet.enum as ReadonlyArray<unknown>).some((member) => _isJSONEqual(value, member)) ||
      _fail(context, path, 'enum', 'must be equal to one of the allowed values')
    );
  // Primitive type(s)
  if (facet instanceof JSONSchemaPrimitiveTypeFragmentFacet) return _validatePrimitive(facet, value, path, context);
  // Null type
  if (facet instanceof JSONSchemaNullTypeFragmentFacet) return value === null || _fail(context, path, 'type', 'must be null');
  // Array type
  if (facet instanceof JSONSchemaArrayTypeFragmentFacet) return _validateArray(facet, value, path, context);
  // Object type
  if (facet instanceof JSONSchemaObjectTypeFragmentFacet) {
    if (!_isPlainObject(value)) return _fail(context, path, 'type', 'must be object');
    return _validateObject(facet, value, path, context);
  }
  // AllOf type: valid against every member
  if (facet instanceof JSONSchemaAllOfTypeFragmentFacet) {
    let valid = true;
    for (const [facets, fragment] of _members(facet.allOf, facet.fragment.allOf)) {
      if (!_validateFragment(facets, fragment, value, path, context)) {
        valid = false;
        if (context.errors === undefined) return false;
      }
    }
    return valid;
  }
  // AnyOf type, explicit or implicit (the branches of a `type` array, a nullable fragment, a property found in several models): valid against any member
  if (facet instanceof JSONSchemaAnyOfTypeFragmentFacet) {
    const members = _members(facet.anyOf, facet.fragment.anyOf);
    if (members.some(([facets, fragment]) => _probeFragment(facets, fragment, value, context))) return true;
    return _failMembers(members, 'anyOf', 'must be valid against at least one schema of anyOf', value, path, context);
  }
  // OneOf type: valid against exactly one member
  if (facet instanceof JSONSchemaOneOfTypeFragmentFacet) {
    const members = _members(facet.oneOf, facet.fragment.oneOf);
    let matches = 0;
    for (const [facets, fragment] of members) {
      if (_probeFragment(facets, fragment, value, context) && ++matches > 1)
        return _fail(context, path, 'oneOf', 'must be valid against exactly one schema of oneOf, but is valid against several');
    }
    if (matches === 1) return true;
    return _failMembers(members, 'oneOf', 'must be valid against exactly one schema of oneOf', value, path, context);
  }
  // Not type: not valid against its fragment
  if (facet instanceof JSONSchemaNotTypeFragmentFacet)
    return (
      !_probeFragment(facet.not as ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>, facet.fragment.not, value, context) ||
      _fail(context, path, 'not', 'must not be valid against the schema of not')
    );
  // Reference
  if (facet instanceof JSONSchemaReferenceFragmentFacet) return _validateReference(facet, value, path, context);
  // Any other facet
  return true;
}

/**
 * Determines if a value is valid against a fragment, collecting no errors, e.g. to find which members of an `anyOf` it is valid against
 * @param facets Facets the fragment was parsed into
 * @param fragment The fragment, as declared
 * @param value Value to validate
 * @param context State of the validation
 * @returns `true` if the value is valid
 */
function _probeFragment(
  facets: ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>,
  fragment: unknown,
  value: unknown,
  context: _TSSchemaValidationContext,
): boolean {
  return _validateFragment(facets, fragment, value, '', { ...context, errors: undefined });
}

/**
 * Pairs the facets of each member of an `allOf`, `anyOf` or `oneOf` with the member's fragment, as declared
 * @param facets Facets of each member
 * @param fragments Fragment of each member
 * @returns Facets and fragment of each member
 */
function _members(facets: unknown, fragments: unknown): Array<[ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>, unknown]> {
  return (facets as Array<ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>>).map((member, i) => [
    member,
    fragments instanceof Array ? fragments[i] : undefined,
  ]);
}

/**
 * Fails a value valid against no member of an `anyOf` or `oneOf`. If all members but one only accept `null` (e.g. a nullable type) and the value is
 * not `null`, the value fails with that member's own errors, which say more than the combinator failing as a whole.
 * @param members Facets and fragment of each member
 * @param keyword The combinator's keyword
 * @param message Description of the combinator failing as a whole
 * @param value Value validated
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `false`
 */
function _failMembers(
  members: Array<[ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>, unknown]>,
  keyword: string,
  message: string,
  value: unknown,
  path: string,
  context: _TSSchemaValidationContext,
): false {
  if (context.errors === undefined) return false;
  const others = members.filter(([facets]) => !(facets.length === 1 && facets[0] instanceof JSONSchemaNullTypeFragmentFacet));
  if (value !== null && others.length === 1) {
    const [[facets, fragment]] = others;
    _validateFragment(facets, fragment, value, path, context);
    return false;
  }
  return _fail(context, path, keyword, message);
}

/**
 * Validates a value against a reference, by the definition it resolves to. A reference which can not be resolved accepts every value, as its type is
 * unknown. A reference resolved again for the very same value while it is being resolved (e.g. `A` is `{ $ref: B }` and `B` is `{ $ref: A }`) would
 * never finish, so it fails instead: it can not add a way for the value to be valid.
 * @param facet Reference facet
 * @param value Value to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the value is valid
 */
function _validateReference(
  facet: JSONSchemaReferenceFragmentFacet<any, any, any>,
  value: unknown,
  path: string,
  context: _TSSchemaValidationContext,
): boolean {
  const facets = facet.ref as ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>> | undefined;
  if (facets === undefined) return true;
  if (context.references.some((reference) => reference.facets === facets && reference.value === value))
    return _fail(context, path, '$ref', 'must not resolve the same reference again for the same value');
  const fragment = (getJSONSchemaDefinitions(facet.collection!.fragment) as Record<string, unknown>)[facet.refName as string];
  context.references.push({ facets, value });
  try {
    return _validateFragment(facets, fragment, value, path, context);
  } finally {
    context.references.pop();
  }
}

/**
 * Validates a value against a model: an object, with its required properties present, each present property valid, and its constraints met. Properties
 * the model does not define are allowed. Every name `required` lists is required, even one the model does not define.
 * @param facet Model facet
 * @param value Value to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the value is valid
 */
function _validateModel(facet: JSONSchemaModelFragmentFacet<any, any, any>, value: unknown, path: string, context: _TSSchemaValidationContext): boolean {
  if (!_isPlainObject(value)) return _fail(context, path, 'type', 'must be object');
  let valid = true;
  const required = facet.fragment.required;
  for (const name of required instanceof Array ? required : []) {
    if (typeof name === 'string' && !Object.hasOwn(value, name)) {
      valid = _fail(context, path, 'required', `must have required property "${name}"`);
      if (context.errors === undefined) return false;
    }
  }
  const properties = facet.properties as Record<string, ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>>>;
  const fragments = facet.fragment.properties as Record<string, unknown>;
  for (const [name, facets] of Object.entries(properties)) {
    if (Object.hasOwn(value, name) && !_validateFragment(facets, fragments[name], value[name], `${path}/${_escapePointerSegment(name)}`, context)) {
      valid = false;
      if (context.errors === undefined) return false;
    }
  }
  return _validateObject(facet, value, path, context) && valid;
}

/**
 * Validates an object against the constraints of objects (`minProperties`, `maxProperties`) and the `format` of a model or object type facet
 * @param facet Model or object type facet
 * @param value Object to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the object meets every constraint and its format
 */
function _validateObject(
  facet: { readonly minProperties: unknown; readonly maxProperties: unknown; readonly format: unknown },
  value: object,
  path: string,
  context: _TSSchemaValidationContext,
): boolean {
  const constraints = _validateObjectConstraints(facet, value, path, context);
  if (!constraints && context.errors === undefined) return false;
  return _validateFormat(facet.format, value, path, context) && constraints;
}

/**
 * Validates an object against the constraints of objects (`minProperties`, `maxProperties`)
 * @param facet Model or object type facet
 * @param value Object to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the object meets every constraint
 */
function _validateObjectConstraints(
  facet: { readonly minProperties: unknown; readonly maxProperties: unknown },
  value: object,
  path: string,
  context: _TSSchemaValidationContext,
): boolean {
  const count = Object.keys(value).length;
  let valid = true;
  if (typeof facet.minProperties === 'number' && count < facet.minProperties)
    valid = _fail(context, path, 'minProperties', `must NOT have fewer than ${facet.minProperties} properties`);
  if (typeof facet.maxProperties === 'number' && count > facet.maxProperties && (valid || context.errors !== undefined))
    valid = _fail(context, path, 'maxProperties', `must NOT have more than ${facet.maxProperties} properties`);
  return valid;
}

/**
 * Validates a value against an array type: an array, with every item valid against `items` (if a single schema), and its constraints met
 * @param facet Array type facet
 * @param value Value to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the value is valid
 */
function _validateArray(facet: JSONSchemaArrayTypeFragmentFacet<any, any, any>, value: unknown, path: string, context: _TSSchemaValidationContext): boolean {
  if (!(value instanceof Array)) return _fail(context, path, 'type', 'must be array');
  let valid = true;
  const fail = (keyword: string, message: string): boolean => {
    valid = _fail(context, path, keyword, message);
    return context.errors === undefined;
  };
  const items = facet.items as ReadonlyArray<JSONSchemaFragmentFacet<any, any, any>> | undefined;
  if (items !== undefined) {
    for (let i = 0; i < value.length; i++) {
      if (!_validateFragment(items, facet.fragment.items, value[i], `${path}/${i}`, context)) {
        valid = false;
        if (context.errors === undefined) return false;
      }
    }
  }
  if (typeof facet.minItems === 'number' && value.length < facet.minItems && fail('minItems', `must NOT have fewer than ${facet.minItems} items`)) return false;
  if (typeof facet.maxItems === 'number' && value.length > facet.maxItems && fail('maxItems', `must NOT have more than ${facet.maxItems} items`)) return false;
  if (facet.uniqueItems === true) {
    const duplicate = _findDuplicate(value);
    if (duplicate !== undefined && fail('uniqueItems', `must NOT have duplicate items (items ${duplicate[0]} and ${duplicate[1]} are identical)`)) return false;
  }
  return _validateFormat(facet.format, value, path, context) && valid;
}

/**
 * Validates a value against a primitive type facet: of one of its types, and meeting the constraints of its kind of values (numbers, strings)
 * @param facet Primitive type facet
 * @param value Value to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if the value is valid
 */
function _validatePrimitive(
  facet: JSONSchemaPrimitiveTypeFragmentFacet<any, any, any>,
  value: unknown,
  path: string,
  context: _TSSchemaValidationContext,
): boolean {
  const types = (facet.type instanceof Array ? facet.type : [facet.type]) as Array<string>;
  if (!types.some((type) => _isOfPrimitiveType(value, type))) return _fail(context, path, 'type', `must be ${types.join(' or ')}`);
  let valid = true;
  const fail = (keyword: string, message: string): boolean => {
    valid = _fail(context, path, keyword, message);
    return context.errors === undefined;
  };
  if (typeof value === 'number') {
    const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf } = facet;
    if (typeof minimum === 'number' && value < minimum && fail('minimum', `must be >= ${minimum}`)) return false;
    if (typeof maximum === 'number' && value > maximum && fail('maximum', `must be <= ${maximum}`)) return false;
    if (typeof exclusiveMinimum === 'number' && value <= exclusiveMinimum && fail('exclusiveMinimum', `must be > ${exclusiveMinimum}`)) return false;
    if (typeof exclusiveMaximum === 'number' && value >= exclusiveMaximum && fail('exclusiveMaximum', `must be < ${exclusiveMaximum}`)) return false;
    if (typeof multipleOf === 'number' && multipleOf > 0 && !_isMultipleOf(value, multipleOf) && fail('multipleOf', `must be a multiple of ${multipleOf}`))
      return false;
  }
  if (typeof value === 'string') {
    const { minLength, maxLength, pattern } = facet;
    // Lengths in code points, not UTF-16 code units
    const length = minLength !== undefined || maxLength !== undefined ? [...value].length : 0;
    if (typeof minLength === 'number' && length < minLength && fail('minLength', `must NOT have fewer than ${minLength} characters`)) return false;
    if (typeof maxLength === 'number' && length > maxLength && fail('maxLength', `must NOT have more than ${maxLength} characters`)) return false;
    if (typeof pattern === 'string') {
      const regexp = _getPattern(pattern);
      if (regexp === undefined && fail('pattern', `must match pattern "${pattern}", which is no valid regular expression`)) return false;
      if (regexp !== undefined && !regexp.test(value) && fail('pattern', `must match pattern "${pattern}"`)) return false;
    }
  }
  return _validateFormat(facet.format, value, path, context) && valid;
}

/**
 * Validates a value against a `format`, by its checker, if one was given (see `TSSchemaValidationOptions`)
 * @param format The format's name, or `undefined` if there is none
 * @param value Value to validate
 * @param path JSON pointer of the value within the validated value
 * @param context State of the validation
 * @returns `true` if there is no format, no checker for it, or the checker accepts the value
 */
function _validateFormat(format: unknown, value: unknown, path: string, context: _TSSchemaValidationContext): boolean {
  if (typeof format !== 'string' || !Object.hasOwn(context.formats, format)) return true;
  return context.formats[format](value) || _fail(context, path, 'format', `must match format "${format}"`);
}

/**
 * Records a validation error, if errors are being collected
 * @param context State of the validation
 * @param path JSON pointer of the failing value within the validated value
 * @param keyword The keyword failed
 * @param message Description of the failure
 * @returns `false`
 */
function _fail(context: _TSSchemaValidationContext, path: string, keyword: string, message: string): false {
  context.errors?.push({ path, keyword, message });
  return false;
}

// #endregion

// #region Value checks

/**
 * Regular expressions of `pattern` values, by pattern, or `undefined` for a pattern which is no valid regular expression
 */
const _patterns = new Map<string, RegExp | undefined>();

/**
 * Gets the regular expression of a `pattern` (unanchored, with the `u` flag), compiled once per pattern
 * @param pattern The pattern
 * @returns The regular expression, or `undefined` if the pattern is no valid regular expression
 */
function _getPattern(pattern: string): RegExp | undefined {
  if (!_patterns.has(pattern)) {
    let regexp: RegExp | undefined;
    try {
      regexp = new RegExp(pattern, 'u');
    } catch {
      regexp = undefined;
    }
    _patterns.set(pattern, regexp);
  }
  return _patterns.get(pattern);
}

/**
 * Determines if a value is of a primitive type. Only JSON values are: a `number` or `integer` is finite (never `NaN` or an infinity), and an `integer`
 * any number with no fractional part (so `1.0` too).
 * @param value Value to check
 * @param type Primitive type name
 * @returns `true` if the value is of the type
 */
function _isOfPrimitiveType(value: unknown, type: string): boolean {
  if (type === 'string') return typeof value === 'string';
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'boolean') return typeof value === 'boolean';
  return false;
}

/**
 * Determines if a number is a multiple of another, tolerating floating point error (e.g. `0.3` is a multiple of `0.1`, though `0.3 / 0.1` is
 * `2.9999999999999996`)
 * @param value Number to check
 * @param divisor Positive divisor
 * @returns `true` if the number is a multiple of the divisor
 */
function _isMultipleOf(value: number, divisor: number): boolean {
  const quotient = value / divisor;
  return Number.isInteger(quotient) || Math.abs(quotient - Math.round(quotient)) <= Number.EPSILON * Math.max(1, Math.abs(quotient));
}

/**
 * Determines if a value is a plain object (a JSON object): neither an array, `null`, nor an instance of any class but `Object`
 * @param value Value to check
 * @returns `true` if the value is a plain object
 */
function _isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || value instanceof Array) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Determines if two values are equal as JSON values: equal primitives, arrays of equal items in order, or plain objects with the same keys and equal
 * values, whatever their key order
 * @param a Value to compare
 * @param b Value to compare
 * @returns `true` if the values are equal
 */
function _isJSONEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a instanceof Array) return b instanceof Array && a.length === b.length && a.every((item, i) => _isJSONEqual(item, b[i]));
  if (!_isPlainObject(a) || !_isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && _isJSONEqual(a[key], b[key]));
}

/**
 * Finds the first two equal items of an array (see `_isJSONEqual`)
 * @param items Items to search
 * @returns Indexes of the first two equal items, or `undefined` if all items differ
 */
function _findDuplicate(items: ReadonlyArray<unknown>): [number, number] | undefined {
  for (let j = 1; j < items.length; j++) {
    for (let i = 0; i < j; i++) if (_isJSONEqual(items[i], items[j])) return [i, j];
  }
  return undefined;
}

/**
 * Escapes a property name as a JSON pointer segment (`~` as `~0`, `/` as `~1`)
 * @param name Property name
 * @returns The escaped segment
 */
function _escapePointerSegment(name: string): string {
  return name.replaceAll('~', '~0').replaceAll('/', '~1');
}

// #endregion
