import { describe, expect, it } from "vitest";
import { isStrongAuthSecret } from "./auth-secret";

describe("isStrongAuthSecret", () => {
  it("rejects empty, short, and known default secrets", () => {
    expect(isStrongAuthSecret(undefined)).toBe(false);
    expect(isStrongAuthSecret("short")).toBe(false);
    expect(isStrongAuthSecret("word-catch-dev-secret-change-me")).toBe(false);
    expect(isStrongAuthSecret("change-me-in-production")).toBe(false);
  });

  it("accepts a long random secret", () => {
    expect(isStrongAuthSecret("a".repeat(32))).toBe(true);
  });
});
