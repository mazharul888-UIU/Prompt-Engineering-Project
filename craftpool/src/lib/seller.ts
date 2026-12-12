import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";

export async function getCurrentSeller() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SELLER") return null;
  const seller = await prisma.sellerProfile.findUnique({ where: { userId: session.user.id }, select: { id: true, userId: true, shopName: true, slug: true } });
  return seller ? { session, seller } : null;
}
