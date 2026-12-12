import { redirect } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

type Props = { searchParams: Promise<{ cancelled?: string }> };

export default async function CheckoutPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/checkout");
  const [cart, user, query] = await Promise.all([
    prisma.cart.findUnique({
      where: { userId: session.user.id },
      select: { items: { select: { productId: true, quantity: true, product: { select: {
        id: true, title: true, slug: true, price: true, images: true, stock: true, isActive: true,
      } } } } },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], take: 1, select: { id: true, recipient: true, line1: true, line2: true, city: true, region: true, postalCode: true, country: true } } },
    }),
    searchParams,
  ]);
  const validatedQuery = z.object({ cancelled: z.enum(["1"]).optional().catch(undefined) }).parse(query);
  const items = cart?.items ?? [];
  if (!items.length) redirect("/cart");
  const subtotalCents = items.reduce((sum, item) => sum + Number(item.product.price.mul(100)) * item.quantity, 0);
  const subtotal = subtotalCents / 100;
  const hasStockIssue = items.some((item) => !item.product.isActive || item.product.stock < item.quantity);
  const address = user?.addresses[0];

  return <><SiteNav /><main className="store-wrap checkout-page">
    <div className="checkout-title"><p className="store-eyebrow">ONE LAST THING</p><h1>Let’s get it <em>to you.</em></h1><p>Your handmade finds are almost home.</p></div>
    {validatedQuery.cancelled && <p className="checkout-notice">Payment wasn’t completed. Your cart is still here when you’re ready.</p>}
    <div className="checkout-layout"><CheckoutForm address={address} total={subtotal} disabled={hasStockIssue} />
      <aside className="checkout-summary"><p className="store-eyebrow">YOUR ORDER</p><h2>Order summary</h2><div className="checkout-summary-items">{items.map((item) => <div className="checkout-summary-item" key={item.productId}><div><strong>{item.product.title}</strong><span>Qty {item.quantity} · ${Number(item.product.price).toFixed(2)} each</span></div><b>${(Number(item.product.price) * item.quantity).toFixed(2)}</b></div>)}</div>
        <div className="checkout-total"><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div><p className="checkout-total-note">Shipping and taxes are calculated by the seller and shown before payment.</p>
        {hasStockIssue && <p className="form-error">One or more items no longer have enough stock. <Link href="/cart">Update your cart</Link>.</p>}
      </aside>
    </div>
  </main><SiteFooter /></>;
}
