"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { z } from "zod";
import { addToCartAction, mergeGuestCartAction, removeFromCartAction, updateCartQuantityAction, validateGuestCartItemAction } from "@/app/actions/cart";

export type CartLine = { productId: string; title: string; slug: string; price: number; images: string[]; stock: number; quantity: number };
type GuestLine = { productId: string; quantity: number };
type CartContextValue = {
  items: CartLine[]; count: number; subtotal: number; ready: boolean; authenticated: boolean;
  addItem: (productId: string, quantity: number) => Promise<{ error?: string; success?: string }>;
  setQuantity: (productId: string, quantity: number) => Promise<{ error?: string }>;
  removeItem: (productId: string) => Promise<void>;
  refresh: () => Promise<void>;
};

const STORAGE_KEY = "craftpool-cart";
const guestSchema = z.array(z.object({ productId: z.cuid(), quantity: z.number().int().min(1).max(99) })).max(50);
const CartContext = createContext<CartContextValue | null>(null);

function readGuestCart(): GuestLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = guestSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) { localStorage.removeItem(STORAGE_KEY); return []; }
    return [...new Map(parsed.data.map((line) => [line.productId, line])).values()];
  } catch { return []; }
}

function saveGuestCart(items: CartLine[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.map(({ productId, quantity }) => ({ productId, quantity }))));
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [ready, setReady] = useState(false);
  const initialLoad = useRef(false);
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  const refresh = useCallback(async () => {
    const guest = readGuestCart();
    const ids = guest.map((line) => line.productId).join(",");
    const response = await fetch(`/api/cart${ids ? `?ids=${encodeURIComponent(ids)}` : ""}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load cart.");
    const data = await response.json() as { authenticated: boolean; items?: CartLine[]; products?: Omit<CartLine, "quantity">[] };

    if (data.authenticated) {
      setAuthenticated(true);
      if (guest.length) {
        const merged = await mergeGuestCartAction(guest);
        if (merged.success) localStorage.removeItem(STORAGE_KEY);
        const dbResponse = await fetch("/api/cart", { cache: "no-store" });
        const dbData = await dbResponse.json() as { items?: CartLine[] };
        setItems(dbData.items ?? []);
      } else setItems(data.items ?? []);
    } else {
      setAuthenticated(false);
      const productMap = new Map((data.products ?? []).map((product) => [product.productId, product]));
      const hydrated = guest.flatMap((line) => {
        const product = productMap.get(line.productId);
        return product && product.stock > 0 ? [{ ...product, quantity: Math.min(line.quantity, product.stock) }] : [];
      });
      setItems(hydrated);
      saveGuestCart(hydrated);
    }
  }, []);

  useEffect(() => {
    if (initialLoad.current) return;
    initialLoad.current = true;
    void refresh().catch(() => undefined).finally(() => setReady(true));
  }, [refresh]);

  useEffect(() => {
    if (!ready || previousPath.current === pathname) return;
    previousPath.current = pathname;
    void refresh().catch(() => undefined);
  }, [pathname, ready, refresh]);

  const addItem = useCallback(async (productId: string, quantity: number) => {
    if (authenticated) {
      const result = await addToCartAction(productId, quantity);
      if (result.success) await refresh();
      return result;
    }
    const existing = items.find((item) => item.productId === productId);
    const validation = await validateGuestCartItemAction(productId, (existing?.quantity ?? 0) + quantity);
    if (validation.error) return { error: validation.error };
    const response = await fetch(`/api/cart?ids=${encodeURIComponent(productId)}`, { cache: "no-store" });
    if (!response.ok) return { error: "Could not load this item." };
    const data = await response.json() as { products: Omit<CartLine, "quantity">[] };
    const product = data.products[0];
    if (!product) return { error: "This item is no longer available." };
    const next = items.some((item) => item.productId === productId)
      ? items.map((item) => item.productId === productId ? { ...item, quantity: item.quantity + quantity, stock: product.stock } : item)
      : [...items, { ...product, quantity }];
    setItems(next);
    saveGuestCart(next);
    return { success: "Added to your cart." };
  }, [authenticated, items, refresh]);

  const setQuantity = useCallback(async (productId: string, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1) return { error: "Choose a valid quantity." };
    if (authenticated) {
      const result = await updateCartQuantityAction(productId, quantity);
      if (result.success) await refresh();
      return result.error ? { error: result.error } : {};
    }
    const validation = await validateGuestCartItemAction(productId, quantity);
    if (validation.error) return { error: validation.error };
    const next = items.map((item) => item.productId === productId ? { ...item, quantity, stock: validation.stock ?? item.stock } : item);
    setItems(next);
    saveGuestCart(next);
    return {};
  }, [authenticated, items, refresh]);

  const removeItem = useCallback(async (productId: string) => {
    if (authenticated) {
      const result = await removeFromCartAction(productId);
      if (result.error) return;
      await refresh();
      return;
    }
    const next = items.filter((item) => item.productId !== productId);
    setItems(next);
    if (!authenticated) saveGuestCart(next);
  }, [authenticated, items, refresh]);

  const value = useMemo(() => ({
    items, ready, authenticated,
    count: items.reduce((total, item) => total + item.quantity, 0),
    subtotal: items.reduce((total, item) => total + item.price * item.quantity, 0),
    addItem, setQuantity, removeItem, refresh,
  }), [items, ready, authenticated, addItem, setQuantity, removeItem, refresh]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider.");
  return value;
}
