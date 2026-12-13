export const locales = ['en', 'th', 'ja', 'zh', 'es', 'fr', 'de', 'ar', 'hi', 'pt', 'ru'];
export class ApiError extends Error {
  status: number;
  code: string;
  field: string | null;
  constructor(status: number, code: string, message: string, field: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}
export function invalid(field: string, message: string): never {
  throw new ApiError(400, 'INVALID_PARAMETER', message, field);
}
export function locale(tag: string) {
  if (!tag || tag.length > 80) invalid('locale', 'Use a valid BCP 47 language tag.');
  try {
    const { language } = new Intl.Locale(tag);
    return locales.includes(language) ? language : 'en';
  } catch {
    return invalid('locale', 'Use a valid BCP 47 language tag.');
  }
}
export function choice<T extends string>(value: string | null, allowed: readonly T[], field: string): T {
  if (!allowed.includes(value as T)) invalid(field, 'Choose one of ' + allowed.join(', ') + '.');
  return value as T;
}
export function integer(value: string, field: string, min: number, max: number) {
  if (!/^\d+$/.test(value) || +value < min || +value > max)
    invalid(field, 'Use an integer between ' + min + ' and ' + max + '.');
  return +value;
}
export function date(value: string) {
  if (
    !/^\d{4}-\d\d-\d\d$/.test(value) ||
    isNaN(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value ||
    value < '1800-01-01' ||
    value > '2050-12-31'
  )
    invalid('at', 'Use a real YYYY-MM-DD date from 1800 through 2050.');
  return value;
}
export function decimal(value: string, field: string, min: number, max: number) {
  if (!/^-?\d+(?:\.\d+)?$/.test(value) || +value < min || +value > max)
    invalid(field, 'Use a number from ' + min + ' to ' + max + '.');
  return +value;
}
// An instant in UTC, to the minute or second, from 1800 through 2050.
export function instant(value: string) {
  const ok =
    /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?Z$/.test(value) &&
    !isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, value.length - 1) === value.slice(0, -1) &&
    value >= '1800-01-01' &&
    value < '2051-01-01';
  if (!ok) invalid('at', 'Use a real UTC time such as 2026-12-13T14:00Z, from 1800 through 2050.');
  return new Date(value);
}
