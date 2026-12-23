import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireChildProfile, requireUser } from "@/lib/session-user";
import { DEFAULT_PARENT_PIN, isValidParentPin } from "@/lib/credentials";
import { rateLimit } from "@/lib/rate-limit";
import { publicProfile, readJsonBody, tooManyRequests } from "@/lib/http";

const pinSchema = z.object({ pin: z.string().length(4) });

async function pinStillDefault(hash: string | null | undefined): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(DEFAULT_PARENT_PIN, hash);
}

function rejectBadPin() {
  return NextResponse.json({ error: "PIN 错误" }, { status: 403 });
}

export async function POST(req: Request) {
  const ctx = await requireUser();
  if (!ctx) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const limited = rateLimit(`pin:user:${ctx.userId}`, 10, 15 * 60 * 1000);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

  const body = pinSchema.safeParse(await readJsonBody(req));
  if (!body.success || !isValidParentPin(body.data.pin)) {
    return NextResponse.json({ error: "PIN 格式错误" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: ctx.userId } });
  if (!user?.parentPinHash) {
    return NextResponse.json({ error: "未设置家长 PIN" }, { status: 400 });
  }
  const ok = await bcrypt.compare(body.data.pin, user.parentPinHash);
  if (!ok) return rejectBadPin();
  return NextResponse.json({
    ok: true,
    pinNeedsChange: await pinStillDefault(user.parentPinHash),
  });
}

export async function PATCH(req: Request) {
  const ctx = await requireChildProfile();
  if (!ctx) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const limited = rateLimit(`pin:user:${ctx.userId}`, 10, 15 * 60 * 1000);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

  const body = z
    .object({
      pin: z.string().length(4),
      dailyNewWords: z.number().int().min(10).max(20).optional(),
      newPin: z.string().length(4).optional(),
      nickname: z.string().min(1).max(20).optional(),
    })
    .safeParse(await readJsonBody(req));
  if (!body.success || !isValidParentPin(body.data.pin)) {
    return NextResponse.json({ error: "参数错误" }, { status: 400 });
  }
  if (body.data.newPin && !isValidParentPin(body.data.newPin)) {
    return NextResponse.json({ error: "新 PIN 必须是 4 位数字" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: ctx.userId } });
  if (!user?.parentPinHash) return NextResponse.json({ error: "未设置 PIN" }, { status: 400 });
  const ok = await bcrypt.compare(body.data.pin, user.parentPinHash);
  if (!ok) return rejectBadPin();

  const stillDefault = await pinStillDefault(user.parentPinHash);
  if (stillDefault && (!body.data.newPin || body.data.newPin === DEFAULT_PARENT_PIN)) {
    return NextResponse.json({ error: "请先修改默认家长 PIN" }, { status: 400 });
  }
  if (body.data.newPin === DEFAULT_PARENT_PIN) {
    return NextResponse.json({ error: "请设置更安全的家长 PIN" }, { status: 400 });
  }

  if (body.data.newPin) {
    await prisma.user.update({
      where: { id: ctx.userId },
      data: { parentPinHash: await bcrypt.hash(body.data.newPin, 12) },
    });
  }

  const profile = await prisma.childProfile.update({
    where: { id: ctx.profile.id },
    data: {
      dailyNewWords: body.data.dailyNewWords,
      nickname: body.data.nickname?.trim(),
    },
  });

  const weak = await prisma.wordProgress.groupBy({
    by: ["wordId"],
    where: { childId: ctx.profile.id, wrongCount: { gt: 0 } },
    _sum: { wrongCount: true },
    orderBy: { _sum: { wrongCount: "desc" } },
    take: 5,
  });

  return NextResponse.json({ profile: publicProfile(profile), weakCount: weak.length });
}

export async function GET() {
  const ctx = await requireChildProfile();
  if (!ctx) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { parentPinHash: true },
  });

  const total = await prisma.wordProgress.count({ where: { childId: ctx.profile.id } });
  const mastered = await prisma.wordProgress.count({
    where: { childId: ctx.profile.id, OR: [{ status: "mastered" }, { srsStep: { gte: 4 } }] },
  });
  const wrong = await prisma.wordProgress.count({
    where: { childId: ctx.profile.id, wrongCount: { gt: 0 } },
  });

  return NextResponse.json({
    stats: { total, mastered, wrong, dailyNewWords: ctx.profile.dailyNewWords },
    profile: publicProfile(ctx.profile),
    pinNeedsChange: await pinStillDefault(user?.parentPinHash),
  });
}
