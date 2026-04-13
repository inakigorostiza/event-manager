const SNAKE_CASE_REGEX = /^[a-z][a-z0-9_]*$/;
const FORBIDDEN_PREFIXES = ['firebase_', 'google_', 'ga_'];
const MAX_EVENT_NAME_LENGTH = 40;
const MAX_PARAM_NAME_LENGTH = 40;
const MAX_PARAM_STRING_VALUE_LENGTH = 100;

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateEventName(name: string): ValidationResult {
  if (!name) return { valid: false, error: 'Event name is required' };
  if (name.length > MAX_EVENT_NAME_LENGTH)
    return { valid: false, error: `Event name must be ${MAX_EVENT_NAME_LENGTH} characters or fewer` };
  if (!SNAKE_CASE_REGEX.test(name))
    return { valid: false, error: 'Event name must be snake_case (lowercase letters, numbers, underscores, starting with a letter)' };
  for (const prefix of FORBIDDEN_PREFIXES) {
    if (name.startsWith(prefix))
      return { valid: false, error: `Event name cannot start with "${prefix}"` };
  }
  return { valid: true };
}

export function validateParameterName(name: string): ValidationResult {
  if (!name) return { valid: false, error: 'Parameter name is required' };
  if (name.length > MAX_PARAM_NAME_LENGTH)
    return { valid: false, error: `Parameter name must be ${MAX_PARAM_NAME_LENGTH} characters or fewer` };
  if (!SNAKE_CASE_REGEX.test(name))
    return { valid: false, error: 'Parameter name must be snake_case' };
  for (const prefix of FORBIDDEN_PREFIXES) {
    if (name.startsWith(prefix))
      return { valid: false, error: `Parameter name cannot start with "${prefix}"` };
  }
  return { valid: true };
}

export function validateParameterStringValue(value: string): ValidationResult {
  if (value.length > MAX_PARAM_STRING_VALUE_LENGTH)
    return { valid: false, error: `String value must be ${MAX_PARAM_STRING_VALUE_LENGTH} characters or fewer` };
  return { valid: true };
}

export function toSnakeCase(input: string): string {
  return input
    .replace(/([A-Z])/g, '_$1')
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^_+/, '')
    .replace(/_+/g, '_');
}
