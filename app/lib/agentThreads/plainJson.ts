export type PlainJson = null | boolean | number | string | PlainJson[] | { [key: string]: PlainJson };

/**
 * A copy of `value` that Postgres `jsonb` stores and returns unchanged. Class instances, functions and other values
 * that JSON would silently flatten are refused: nothing revives them on load, so saving one would lose it. NUL
 * characters and lone surrogates, which `jsonb` rejects, are removed from text.
 */
export function toPlainJson(value: unknown, path = "state"): PlainJson {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.replaceAll("\u0000", "").toWellFormed();
  if (typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map((item, index) => toPlainJson(item, `${path}[${index}]`));
  if (typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);
    if (prototype === null || prototype === Object.prototype) {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([, item]) => item !== undefined)
          .map(([key, item]) => [key, toPlainJson(item, `${path}.${key}`)]),
      );
    }
  }
  throw new TypeError(`Saved agent state must be plain JSON; ${path} is not.`);
}
