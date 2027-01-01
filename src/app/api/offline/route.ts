import { stock } from "@/lib/stock";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { guard, readJson, reply } from "@/lib/offline/http";
import { pending } from "@/lib/offline/schema";
import { lockAvailableBag } from "@/lib/bag-lock";

export async function GET(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  const [beans, methods, profiles, bags] = await Promise.all([
    prisma.bean.findMany({ select: { id: true, coffeeName: true, roaster: true } }),
    prisma.brewMethod.findMany({ orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, kind: true, defaultDoseGrams: true, defaultRatio: true } }),
    prisma.pressureProfile.findMany({ select: { id: true, methodId: true, name: true } }),
    prisma.bag.findMany({ where: { frozen: false, archived: false },
      include: { recipes: { select: { doseGrams: true } } } }),
  ]);
  return reply({ beans, methods, profiles, bags: bags.filter(b => stock(b).remaining > 0)
    .map(({ id, beanId, grams, openedAt }) => ({ id, beanId, grams, openedAt })) });
}

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  const result = pending.safeParse(await readJson(request, 32768));
  if (!result.success) return reply(null, 400);
  const r = result.data;
  const where = { id: r.id };
  try {
    // Po ztrátě odpovědi může být mezitím balení archivované.
    if (!await prisma.recipe.findUnique({ where, select: { id: true } })) {
      const settings = await getSettings();
      await prisma.$transaction(async tx => {
        if (r.bagId && !await lockAvailableBag(tx, r.bagId, r.beanId)) throw new Error("bag");
        if (r.profileId && !await tx.pressureProfile.findFirst({ where: {
          id: r.profileId, methodId: r.methodId,
        }})) throw new Error("profile");
        await tx.recipe.createMany({ skipDuplicates: true, data: [{
          ...r, ratio: r.yieldGrams / r.doseGrams,
          grinderLabel: settings.grinderName, brewerLabel: settings.brewerName,
        }] });
      }, { isolationLevel: "Serializable" });
    }
    return reply(where);
  } catch {
    return reply(null, 409);
  }
}
