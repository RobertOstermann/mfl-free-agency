type Entry = { value: unknown; expiresAt: number };

const entries = new Map<string, Entry>();
const pending = new Map<string, Promise<unknown>>();

/**
 * Remember the result of a slow request. Requests made at the same time share
 * one call, and a failed refresh returns the last value there was.
 *
 * @param key - Identifies the request.
 * @param lifetime - How long to keep the value, in milliseconds.
 * @param load - Makes the request.
 */
export async function cached<TValue>(
  key: string,
  lifetime: number,
  load: () => Promise<TValue>,
): Promise<TValue> {
  const entry = entries.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.value as TValue;

  const current = pending.get(key);
  if (current) return current as Promise<TValue>;

  const request = load()
    .then((value) => {
      entries.set(key, { value, expiresAt: Date.now() + lifetime });

      return value;
    })
    .catch((error: unknown) => {
      if (!entry) throw error;
      console.error(`Couldn't refresh ${key}; using the last value`, error);

      return entry.value as TValue;
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);

  return request;
}

/** The last value there was, however old. */
export const getCached = <TValue>(key: string) =>
  (entries.get(key)?.value ?? null) as TValue | null;

/** Replace a value, such as after changing it. */
export function setCached(key: string, lifetime: number, value: unknown) {
  entries.set(key, { value, expiresAt: Date.now() + lifetime });
}

/** Forget a value, so the next request loads it again. */
export function clearCached(key: string) {
  entries.delete(key);
}

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
