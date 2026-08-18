const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (arr.length > limit) {
    return false;
  }
  return true;
}
