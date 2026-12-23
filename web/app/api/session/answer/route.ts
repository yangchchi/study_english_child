import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireChildProfile } from "@/lib/session-user";
import { applyAnswer, dateKey } from "@/lib/srs";
import { isGrainDateKey } from "@/lib/pet";
import { isCalendarDateKey, isWordId } from "@/lib/credentials";
import { readJsonBody } from "@/lib/http";

const schema = z.object({
  wordId: z.string().min(8).max(64),
  correct: z.boolean(),
  phase: z.enum(["morning", "afternoon", "evening"]),
  dateKey: z.string().max(32).optional(),
});

function asWordIds(value: unknown): string[] {
  if (Array.isArray(value) && value.every((x) => typeof x === "string")) {
    return value;
  }
  return [];
}

export async function POST(req: Request) {
  const ctx = await requireChildProfile();
  if (!ctx) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const parsed = schema.safeParse(await readJsonBody(req));
  if (!parsed.success || !isWordId(parsed.data.wordId)) {
    return NextResponse.json({ error: "参数错误" }, { status: 400 });
  }

  const { wordId, correct, phase } = parsed.data;
  const childId = ctx.profile.id;
  const today = dateKey();
  const key = parsed.data.dateKey ?? today;
  if (key !== today && !isGrainDateKey(key)) {
    return NextResponse.json({ error: "学习轮次无效" }, { status: 400 });
  }
  if (parsed.data.dateKey && isCalendarDateKey(parsed.data.dateKey) && parsed.data.dateKey !== today) {
    return NextResponse.json({ error: "学习轮次无效" }, { status: 400 });
  }

  const session = await prisma.studySession.findUnique({
    where: { childId_dateKey_phase: { childId, dateKey: key, phase } },
  });
  if (!session || !asWordIds(session.wordIds).includes(wordId)) {
    return NextResponse.json({ error: "题目不在本轮练习中" }, { status: 400 });
  }

  const word = await prisma.word.findUnique({ where: { id: wordId }, select: { id: true } });
  if (!word) {
    return NextResponse.json({ error: "单词不存在" }, { status: 400 });
  }

  const existing = await prisma.wordProgress.findUnique({
    where: { childId_wordId: { childId, wordId } },
  });

  const base = existing ?? {
    status: "new" as const,
    srsStep: 0,
    nextReviewAt: null,
    wrongCount: 0,
    correctStreak: 0,
    lastResult: null,
  };

  // Morning "建立" always counts as soft correct exposure unless marked wrong
  const next = applyAnswer(
    {
      status: base.status as "new" | "learning" | "reviewing" | "mastered",
      srsStep: base.srsStep,
      nextReviewAt: base.nextReviewAt,
      wrongCount: base.wrongCount,
      correctStreak: base.correctStreak,
      lastResult: (base.lastResult as "correct" | "wrong" | null) ?? null,
    },
    phase === "morning" ? true : correct,
  );

  const progress = await prisma.wordProgress.upsert({
    where: { childId_wordId: { childId, wordId } },
    update: next,
    create: {
      childId,
      wordId,
      ...next,
    },
  });

  if (correct || phase === "morning") {
    await prisma.studySession.updateMany({
      where: { childId, dateKey: key, phase },
      data: { score: { increment: 1 } },
    });
  }

  return NextResponse.json({ progress });
}
