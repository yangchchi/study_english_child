import { describe, expect, it, beforeEach } from "vitest";
import { rateLimit, resetRateLimitBuckets } from "./rate-limit";

describe("rateLimit", () => {
  beforeEach(() => {
    resetRateLimitBuckets();
  });

  it("allows requests under the limit", () => {
    expect(rateLimit("k", 2, 1000, 0).ok).toBe(true);
    expect(rateLimit("k", 2, 1000, 10).ok).toBe(true);
  });

  it("blocks after the limit until the window resets", () => {
    rateLimit("k", 1, 1000, 0);
    const blocked = rateLimit("k", 1, 1000, 10);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(rateLimit("k", 1, 1000, 1000).ok).toBe(true);
  });
});
