import { describe, expect, it } from "vitest";
import {
  generateParentPin,
  isCalendarDateKey,
  isValidParentPin,
  isValidPassword,
  isValidUsername,
  isWordId,
} from "./credentials";

describe("credentials validators", () => {
  it("accepts simple usernames and rejects injection-like input", () => {
    expect(isValidUsername("xiaoming")).toBe(true);
    expect(isValidUsername("小明_01")).toBe(true);
    expect(isValidUsername("a")).toBe(false);
    expect(isValidUsername("bad name")).toBe(false);
    expect(isValidUsername("../etc")).toBe(false);
  });

  it("requires passwords of at least 8 characters", () => {
    expect(isValidPassword("12345678")).toBe(true);
    expect(isValidPassword("1234")).toBe(false);
  });

  it("requires a 4-digit parent PIN", () => {
    expect(isValidParentPin("5820")).toBe(true);
    expect(isValidParentPin("12a4")).toBe(false);
    expect(isValidParentPin("12345")).toBe(false);
  });

  it("generates a 4-digit PIN that is not the old default", () => {
    const pin = generateParentPin();
    expect(isValidParentPin(pin)).toBe(true);
    expect(pin).not.toBe("1234");
  });

  it("validates calendar date keys and word ids", () => {
    expect(isCalendarDateKey("2026-12-23")).toBe(true);
    expect(isCalendarDateKey("grain:abcd")).toBe(false);
    expect(isWordId("clxyz1234abcd")).toBe(true);
    expect(isWordId("no")).toBe(false);
  });
});
