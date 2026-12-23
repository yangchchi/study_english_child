import { NextResponse } from "next/server";

const MAX_JSON_BYTES = 16 * 1024;

export async function readJsonBody(req: Request): Promise<unknown | null> {
  const length = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > MAX_JSON_BYTES) return null;
  const text = await req.text().catch(() => "");
  if (!text || text.length > MAX_JSON_BYTES) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function tooManyRequests(retryAfterSec: number) {
  return NextResponse.json(
    { error: "尝试次数过多，请稍后再试" },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}

export function publicProfile(profile: {
  id: string;
  nickname: string;
  avatarEmoji: string;
  dailyNewWords: number;
}) {
  return {
    id: profile.id,
    nickname: profile.nickname,
    avatarEmoji: profile.avatarEmoji,
    dailyNewWords: profile.dailyNewWords,
  };
}
