import "server-only";
import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const policies = {
  "auth-login-ip": [20, "15 m"],
  "auth-login-email": [6, "15 m"],
  "auth-register-ip": [5, "1 h"],
  "auth-register-email": [3, "1 h"],
  "chat-start-ip": [20, "1 h"],
  "chat-start-user": [10, "1 h"],
  "chat-message-ip": [60, "1 m"],
  "chat-message-user": [20, "1 m"],
  "chat-read-user": [120, "1 m"],
  "chat-api-ip": [60, "1 m"],
  "chat-api-user": [60, "1 m"],
  "seller-upload-user": [20, "1 m"],
  "avatar-upload-user": [6, "1 h"],
} as const;

export type RateLimitScope = keyof typeof policies;
type LimitResult = { success: boolean; limit: number; remaining: number; reset: number; unavailable?: boolean };

let redis: Redis | undefined;
const limiters = new Map<RateLimitScope, Ratelimit>();

function configured() {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

function getLimiter(scope: RateLimitScope) {
  let limiter = limiters.get(scope);
  if (limiter) return limiter;
  redis ??= Redis.fromEnv();
  const [requests, window] = policies[scope];
  limiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(requests, window), prefix: `craftpool:${scope}`, analytics: false });
  limiters.set(scope, limiter);
  return limiter;
}

export function clientAddress(headers: Headers) {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 80);
  const forwarded = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return forwarded?.slice(0, 80) || "unknown";
}

export async function consumeRateLimit(scope: RateLimitScope, identifier: string): Promise<LimitResult> {
  if (!configured()) {
    return process.env.NODE_ENV === "development"
      ? { success: true, limit: 0, remaining: 0, reset: 0 }
      : { success: false, limit: 0, remaining: 0, reset: Date.now() + 60_000, unavailable: true };
  }
  const key = createHash("sha256").update(identifier.trim().toLowerCase()).digest("hex");
  try {
    return await getLimiter(scope).limit(key);
  } catch {
    return process.env.NODE_ENV === "development"
      ? { success: true, limit: 0, remaining: 0, reset: 0 }
      : { success: false, limit: 0, remaining: 0, reset: Date.now() + 60_000, unavailable: true };
  }
}

export function retryAfterSeconds(result: LimitResult) {
  return Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
}
