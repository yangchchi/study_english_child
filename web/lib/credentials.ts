import { randomInt } from "crypto";

export const DEFAULT_PARENT_PIN = "1234";

const USERNAME_RE = /^[\w\u4e00-\u9fff-]{2,32}$/;
const PIN_RE = /^\d{4}$/;

export function normalizeUsername(value: string): string {
  return value.trim();
}

export function isValidUsername(value: string): boolean {
  return USERNAME_RE.test(value);
}

export function isValidPassword(value: string): boolean {
  return value.length >= 8 && value.length <= 64;
}

export function isValidParentPin(value: string): boolean {
  return PIN_RE.test(value);
}

export function generateParentPin(): string {
  for (let i = 0; i < 8; i += 1) {
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    if (pin !== DEFAULT_PARENT_PIN) return pin;
  }
  return "5820";
}

export function isCalendarDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isWordId(value: string): boolean {
  return /^[a-z0-9_-]{8,64}$/i.test(value);
}
