import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  generateParentPin,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
} from "@/lib/credentials";
import { clientIpFromRequest, rateLimit } from "@/lib/rate-limit";
import { readJsonBody, tooManyRequests } from "@/lib/http";

const schema = z.object({
  username: z.string().min(2).max(32),
  password: z.string().min(8).max(64),
  nickname: z.string().min(1).max(20).optional(),
});

export async function POST(req: Request) {
  const ip = clientIpFromRequest(req);
  const limited = rateLimit(`register:ip:${ip}`, 5, 60 * 60 * 1000);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

  const parsed = schema.safeParse(await readJsonBody(req));
  if (!parsed.success) {
    return NextResponse.json({ error: "请检查用户名和密码（密码至少 8 位）" }, { status: 400 });
  }

  const username = normalizeUsername(parsed.data.username);
  if (!isValidUsername(username) || !isValidPassword(parsed.data.password)) {
    return NextResponse.json({ error: "用户名仅支持文字、数字、下划线和短横线" }, { status: 400 });
  }

  const exists = await prisma.user.findUnique({
    where: { username },
  });
  if (exists) {
    return NextResponse.json({ error: "注册失败，请更换用户名或稍后重试" }, { status: 409 });
  }

  const parentPin = generateParentPin();
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const parentPinHash = await bcrypt.hash(parentPin, 12);

  await prisma.user.create({
    data: {
      username,
      passwordHash,
      parentPinHash,
      profiles: {
        create: {
          nickname: parsed.data.nickname?.trim() || "小探险家",
          avatarEmoji: "🦊",
          dailyNewWords: 20,
        },
      },
    },
  });

  return NextResponse.json({
    ok: true,
    parentPin,
  });
}
