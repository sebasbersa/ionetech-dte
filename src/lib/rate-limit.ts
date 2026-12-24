interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutos
const DEFAULT_MAX_ATTEMPTS = 5;
const PRUNE_THRESHOLD = 500;

const buckets = new Map<string, RateLimitEntry>();

function pruneExpired(now: number): void {
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

/**
 * Rate limiter en memoria para endpoints sensibles en despliegues de instancia única.
 * Nota: en entornos multi-instancia/serverless debe respaldarse con Redis o BD compartida.
 */
export function checkLoginRateLimit(
  key: string,
  options?: { maxAttempts?: number; windowMs?: number; now?: number }
): RateLimitResult {
  const maxAttempts = options?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const now = options?.now ?? Date.now();
  const entry = buckets.get(key);

  if (!entry || entry.resetAt <= now) {
    if (entry) buckets.delete(key);
    return { allowed: true, retryAfterSeconds: 0, remaining: maxAttempts };
  }

  if (entry.count >= maxAttempts) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  return { allowed: true, retryAfterSeconds: 0, remaining: maxAttempts - entry.count };
}

export function registerLoginFailure(
  key: string,
  options?: { windowMs?: number; now?: number }
): void {
  const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
  const now = options?.now ?? Date.now();

  if (buckets.size > PRUNE_THRESHOLD) {
    pruneExpired(now);
  }

  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  entry.count += 1;
}

export function clearLoginRateLimit(key: string): void {
  buckets.delete(key);
}

export function _resetRateLimitStoreForTests(): void {
  buckets.clear();
}
