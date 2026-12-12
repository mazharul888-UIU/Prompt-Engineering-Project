# Production test checklist

## Preflight

**Blocked right now:** Vercel reports no Production deployment and no Production environment variables for CraftPool. There is no production URL to test yet. Configure the required Production variables, apply the Prisma migration, create a Stripe test-mode webhook destination, and deploy before running these checks. Use a seeded seller/product or create one through the seller account.

Keep Stripe in **test mode** for this pass. The webhook route rejects live-mode events.

## Checks

1. **Customer registration and checkout**
   - Open the production URL, choose **Join free**, register as **Customer**, then open a product, select **Add to cart**, open the cart, and choose **Checkout**.
   - Expect the product and correct quantity in the cart, then the shipping form and matching order summary at checkout.
   - If it fails: check Vercel runtime logs and the `User`, `Cart`, and `CartItem` rows.

2. **Successful Stripe test payment**
   - Complete checkout with card `4242 4242 4242 4242`, any future expiry, any CVC, and any ZIP.
   - Expect Stripe’s success redirect and an order confirmation.

3. **Webhook, paid order, stock, and customer order list**
   - In Stripe Dashboard test mode, open **Workbench → Webhooks → your endpoint → Event deliveries**. Open `checkout.session.completed`; expect HTTP `200`.
   - In the database, expect the matching `Order.status` and `OrderItem.status` to be `PAID`, and `Product.stock` reduced by the purchased quantity.
   - Open **Account → Orders**; expect the order to appear.
   - If it fails: check Stripe’s event delivery response/body, Vercel function logs, and the `Order`, `OrderItem`, `Product`, and `CartItem` rows.

4. **Seller fulfillment and customer timeline**
   - Sign in as the product’s seller. Open **Seller → Orders**, mark the order **SHIPPED**, then **DELIVERED**.
   - In the customer account, open **Account → Orders → order**. Expect the timeline to show both status changes.
   - If it fails: check Vercel logs and the order’s `Order.status` plus `OrderItem.status` rows.

5. **Buyer ↔ seller chat**
   - Sign in as the buyer in one browser and seller in another. Open **Inbox** on both, send a message from one side, and watch the other inbox.
   - Expect it to appear without refreshing and remain after refresh. Check `Message` and `ConversationParticipant` rows if persistence or unread state fails; check Vercel logs and browser console for Pusher authorization/connection errors if live delivery fails.

6. **Group Deal live count**
   - As the seller, create a deal with a future deadline and a first tier reachable by two participants. Open it in two separate customer accounts and join once from each.
   - Expect the participant count and progress to update in the other browser without refreshing. Check `GroupDeal` and `GroupDealParticipant` rows, plus Pusher connection logs, if it fails.

7. **Health endpoint**
   - Open `/api/health` on the production domain.
   - Expect HTTP `200` and `{"status":"ok","database":"ok"}`. On failure, check Vercel function logs and the `DATABASE_URL` Production setting.

8. **Declined test card**
   - Start a separate checkout with `4000 0000 0000 0002` and any future expiry, CVC, and ZIP.
   - Expect Stripe to decline and the order to remain not paid. Check that `Order.status` is not `PAID` and `Product.stock` is unchanged. A failed payment attempt may leave the Checkout Session open; it can become `CANCELLED` after `checkout.session.expired`.

## If a check fails

From the linked project directory, inspect recent Production errors with:

```bash
vercel logs --environment production --level error --since 15m
```

Share the failing step, HTTP status/response, and relevant redacted log lines. Do not share API keys, webhook secrets, cookies, or full database connection strings.
