/**
 * Joins conditional class name strings while omitting falsy values.
 */
export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(' ');
}
