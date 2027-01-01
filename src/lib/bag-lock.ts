import type { Prisma } from "@/generated/prisma/client";

export async function lockAvailableBag(tx: Prisma.TransactionClient, id: string, bean: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Bag" WHERE "id" = ${id} AND "beanId" = ${bean}
    AND NOT "archived" AND NOT "frozen" FOR UPDATE`;
  return rows.length === 1;
}
