import "server-only";
import Stripe from "stripe";

let stripe: Stripe | undefined;

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith("sk_test_")) throw new Error("Configure a Stripe test secret key in STRIPE_SECRET_KEY.");
  stripe ??= new Stripe(key);
  return stripe;
}
