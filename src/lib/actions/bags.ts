"use server";

import { revalidatePath } from "next/cache";
import { adjustmentFor } from "@/lib/stock";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

export async function addBag(beanId: string, form: FormData) {
  await requireAuth();
  const grams = z.coerce.number().int().min(1).max(100000).parse(form.get("grams"));
  const price = form.get("price");
  const priceHaler = price ? Math.round(z.coerce.number().min(0).max(1000000).parse(price) * 100) : null;
  const date = form.get("openedAt");
  const openedAt = date ? new Date(z.iso.date().parse(date) + "T12:00:00Z") : new Date();
  await prisma.bag.create({ data: { beanId, grams, priceHaler, openedAt } });
  revalidatePath(`/beans/${beanId}`);
}

export async function changeBag(beanId: string, id: string, form: FormData) {
  await requireAuth();
  const state = z.enum(["active", "frozen", "archived"]).parse(form.get("state"));
  await prisma.bag.update({ where: { id, beanId },
    data: { archived: state === "archived", frozen: state === "frozen" } });
  revalidatePath(`/beans/${beanId}`);
}

export async function updateRemaining(beanId: string, id: string, form: FormData) {
  await requireAuth();
  const remaining = z.string().trim().min(1).pipe(z.coerce.number<string>().min(0).max(100000)).parse(form.get("remaining"));
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "Bag" WHERE "id" = ${id} AND "beanId" = ${beanId} FOR UPDATE`;
    const bag = await tx.bag.findUniqueOrThrow({ where: { id, beanId },
      include: { recipes: { select: { doseGrams: true } } } });
    await tx.bag.update({ where: { id, beanId }, data: { adjustment: adjustmentFor(bag, remaining) } });
  });
  revalidatePath("/", "layout");
}

export async function deleteBag(beanId: string, id: string) {
  await requireAuth();
  await prisma.bag.deleteMany({ where: { id, beanId } });
  revalidatePath("/", "layout");
}
