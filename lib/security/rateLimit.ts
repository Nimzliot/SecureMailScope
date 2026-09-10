// =============================================================================
// Rate Limiter — Lightweight sliding-window rate limiter for Next.js API routes
// Protects backend API routes against DoS / brute-force / API key exhaustion
// =============================================================================

interface RateLimitTracker {
  count: number;
  resetTime: number;
}

const ipMap = new Map<string, RateLimitTracker>();

export function checkRateLimit(
  identifier: string,
  limit: number = 10,
  windowMs: number = 60 * 1000
): { allowed: boolean; remaining: number; resetInMs: number } {
  const now = Date.now();
  const tracker = ipMap.get(identifier);

  if (!tracker || now > tracker.resetTime) {
    ipMap.set(identifier, {
      count: 1,
      resetTime: now + windowMs,
    });
    return { allowed: true, remaining: limit - 1, resetInMs: windowMs };
  }

  if (tracker.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetInMs: tracker.resetTime - now,
    };
  }

  tracker.count += 1;
  return {
    allowed: true,
    remaining: limit - tracker.count,
    resetInMs: tracker.resetTime - now,
  };
}
