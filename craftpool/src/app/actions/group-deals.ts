"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { getCurrentSeller } from "@/lib/seller";
import { getPusher } from "@/lib/pusher";
import { parseTierInput } from "@/lib/group-deals";
import type { ActionState } from "@/app/actions/auth";

const joinSchema = z.object({ groupDealId: z.cuid() });

export async function createGroupDealAction(previousState: ActionState, formData: FormData): Promise<ActionState> {
  void previousState;
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const input = z.object({
    productId: z.cuid(),
    deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    timezoneOffset: z.string().regex(/^-?\d{1,4}$/).transform(Number).pipe(z.number().int().min(-840).max(720)),
    tiers: z.string().max(300).transform(parseTierInput),
  }).safeParse(Object.fromEntries(formData.entries()));
  if (!input.success || !input.data.tiers) return { error: input.success ? "Enter valid increasing buyer and discount tiers." : input.error.issues[0]?.message ?? "Check the deal details." };
  const deadline = new Date(`${input.data.deadline}:00Z`);
  deadline.setUTCMinutes(deadline.getUTCMinutes() + input.data.timezoneOffset);
  if (!Number.isFinite(deadline.getTime()) || deadline.getTime() <= Date.now()) return { error: "Choose a future deadline." };
  const product = await prisma.product.findFirst({ where: { id: input.data.productId, sellerId: access.seller.id, isActive: true, stock: { gt: 0 } }, select: { id: true, stock: true } });
  if (!product) return { error: "Choose an active product with stock from your shop." };
  if (input.data.tiers.at(-1)!.buyers > product.stock) return { error: "A buyer tier cannot be higher than the product’s available stock." };
  const existing = await prisma.groupDeal.findFirst({ where: { productId: product.id, status: { in: ["ACTIVE", "PROCESSING"] } }, select: { id: true } });
  if (existing) return { error: "This product already has an open group deal." };
  await prisma.groupDeal.create({ data: { productId: product.id, deadline, tiers: input.data.tiers } });
  revalidateTag("group-deals"); revalidatePath("/seller/group-deals"); revalidatePath("/group-deals"); revalidatePath("/");
  return { success: "Your group deal is live." };
}

export async function joinGroupDealAction(groupDealId: string, _: ActionState): Promise<ActionState> {
  void _;
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in as a customer to join." };
  if (session.user.role !== "CUSTOMER") return { error: "Only customer accounts can join a deal." };
  const parsed = joinSchema.safeParse({ groupDealId });
  if (!parsed.success) return { error: "This group deal could not be found." };
  const now = new Date();
  try {
    const joined = await prisma.$transaction(async (tx) => {
      const deals = await tx.$queryRaw<Array<{ id: string; status: string; deadline: Date; productId: string }>>`
        SELECT "id", "status", "deadline", "productId" FROM "GroupDeal" WHERE "id" = ${parsed.data.groupDealId} FOR UPDATE
      `;
      const deal = deals[0];
      if (!deal || deal.status !== "ACTIVE" || deal.deadline <= now) return { error: "This deal has closed." };
      const current = await tx.groupDealParticipant.findUnique({ where: { groupDealId_userId: { groupDealId: deal.id, userId: session.user!.id! } }, select: { id: true } });
      if (current) return { success: "You already joined this deal." };
      const [product, participantCount] = await Promise.all([
        tx.product.findUnique({ where: { id: deal.productId }, select: { stock: true, isActive: true } }),
        tx.groupDealParticipant.count({ where: { groupDealId: deal.id } }),
      ]);
      if (!product?.isActive || participantCount >= product.stock) return { error: "All available spots for this product are taken." };
      await tx.groupDealParticipant.create({ data: { groupDealId: deal.id, userId: session.user!.id! } });
      return { count: participantCount + 1 };
    }, { isolationLevel: "Serializable" });
    if ("error" in joined || "success" in joined) return joined;
    try { await getPusher().trigger(`group-deal-${parsed.data.groupDealId}`, "deal-count", { participantCount: joined.count }); } catch { /* Counts are persisted; subscribers refresh on the next page load. */ }
    revalidateTag("group-deals"); revalidatePath("/group-deals"); revalidatePath(`/group-deals/${parsed.data.groupDealId}`); revalidatePath("/");
    return { success: "You joined the group deal." };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return { success: "You already joined this deal." };
    return { error: "Could not join this deal. Please try again." };
  }
}
