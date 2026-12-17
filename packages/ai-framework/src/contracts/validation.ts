/**
 * Bounded structural validation; never an authorization decision.
 * @package @vxturestudio/ai-framework
 * @layer Shared
 * @category contracts
 * @author AI-Generated
 * @date 2026-12-01
 */
export class AiContractError extends Error {
  constructor() { super("Invalid AI contract"); this.name = "AiContractError"; }
}
export function invalid(): never { throw new AiContractError(); }
export function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return invalid();
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const actual = Reflect.ownKeys(descriptors);
  if (actual.length !== keys.length || actual.some(k => typeof k !== "string" || !keys.includes(k))) return invalid();
  for (const key of keys) if (!descriptors[key] || !('value' in descriptors[key])) return invalid();
  return value as Record<string, unknown>;
}
export function text(value: unknown, max: number, empty = false): string {
  if (typeof value !== "string" || value.length > max || (!empty && value.length === 0) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) return invalid();
  return value;
}
export function id(value: unknown): string {
  const result = text(value, 160);
  if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(result)) return invalid();
  return result;
}
export function integer(value: unknown, min = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min) return invalid();
  return value;
}
export function choice<const T extends readonly string[]>(value: unknown, choices: T): T[number] {
  if (typeof value !== "string" || !choices.includes(value)) return invalid();
  return value as T[number];
}
export function boolean(value: unknown): boolean { if (typeof value !== "boolean") return invalid(); return value; }
export function nullableId(value: unknown): string | null { return value === null ? null : id(value); }
export function timestamp(value: unknown): number { return integer(value, 1); }
export function list<T>(value: unknown, max: number, parse: (entry: unknown) => T): readonly T[] {
  if (!Array.isArray(value) || value.length > max) return invalid();
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(descriptors).length !== value.length + 1) return invalid();
  const result: T[] = [];
  for (let i = 0; i < value.length; i++) { const descriptor = descriptors[i]; if (!descriptor || !('value' in descriptor)) return invalid(); result.push(parse(descriptor.value)); }
  return Object.freeze(result);
}
export function unique<T>(items: readonly T[], key: (entry: T) => string): void {
  if (new Set(items.map(key)).size !== items.length) invalid();
}
