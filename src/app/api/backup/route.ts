import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { backup, limit } from "@/lib/offline/schema";
import { guard, readJson, reply } from "@/lib/offline/http";

async function snapshot(tx: Prisma.TransactionClient) {
  const orderBy = { id: "asc" } as const;
  const json = JSON.stringify({
    version: 1,
    beans: await tx.bean.findMany({ orderBy }),
    methods: await tx.brewMethod.findMany({ orderBy }),
    profiles: await tx.pressureProfile.findMany({ orderBy }),
    phases: await tx.pressurePhase.findMany({ orderBy }),
    bags: await tx.bag.findMany({ orderBy }),
    recipes: await tx.recipe.findMany({ orderBy }),
    settings: await tx.settings.findUnique({ where: { id: "singleton" } }),
  });
  return { json, digest: createHash("sha256").update(json).digest("hex") };
}

export async function GET(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  const { json, digest } = await prisma.$transaction(snapshot, { isolationLevel: "RepeatableRead" });
  if (Buffer.byteLength(json) > limit) return reply(null, 413);
  // Nová pole schématu nesmí do exportu projít bez kontroly.
  if (!backup.safeParse(JSON.parse(json)).success) return reply(null, 422);
  return new Response(json, { headers: {
    "Content-Type": "application/json",
    "Content-Disposition": 'attachment; filename="coffee-log.json"',
    "Cache-Control": "private, no-store",
    "X-Backup-Version": digest,
  } });
}

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  const version = request.headers.get("x-backup-version");
  if (!version) return reply(null, 428);
  const parsed = backup.safeParse(await readJson(request, limit));
  if (!parsed.success) return reply(null, 400);
  const d = parsed.data;
  try {
    await prisma.$transaction(async tx => {
      // Zamezí souběžnému zápisu mezi kontrolou zálohy a výměnou dat.
      await tx.$executeRaw`LOCK TABLE "Bean", "Bag", "Recipe", "BrewMethod", "PressureProfile", "PressurePhase", "Settings" IN SHARE ROW EXCLUSIVE MODE`;
      if ((await snapshot(tx)).digest !== version) throw new Error("changed");
      await tx.recipe.deleteMany();
      await tx.bag.deleteMany();
      await tx.pressurePhase.deleteMany();
      await tx.pressureProfile.deleteMany();
      await tx.brewMethod.deleteMany();
      await tx.bean.deleteMany();
      await tx.settings.deleteMany({ where: { id: "singleton" } });
      await tx.bean.createMany({ data: d.beans });
      await tx.brewMethod.createMany({ data: d.methods });
      await tx.pressureProfile.createMany({ data: d.profiles });
      await tx.pressurePhase.createMany({ data: d.phases });
      await tx.bag.createMany({ data: d.bags });
      await tx.recipe.createMany({ data: d.recipes });
      if (d.settings) await tx.settings.create({ data: d.settings });
    }, { timeout: 30000 });
    return reply({ restored: true });
  } catch {
    return reply(null, 409);
  }
}
