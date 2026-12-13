"use client";

import Image from "next/image";
import { useState, useActionState } from "react";
import type { ActionState } from "@/app/actions/auth";
import { createInitialSellerCategoryAction, createSellerProductAction, updateSellerProductAction } from "@/app/actions/seller";
import { createAdminProductAction, updateAdminProductAction } from "@/app/actions/admin";

type Category = { id: string; name: string };
type Product = { id: string; title: string; description: string; price: number; stock: number; categoryId: string; sellerId?: string; images: string[] };
type Seller = { id: string; shopName: string };

export function ProductEditor({ categories, product, mode = "seller", sellers = [] }: { categories: Category[]; product?: Product; mode?: "seller" | "admin"; sellers?: Seller[] }) {
  const actionToRun = mode === "admin" ? product ? updateAdminProductAction.bind(null, product.id) : createAdminProductAction : product ? updateSellerProductAction.bind(null, product.id) : createSellerProductAction;
  const [state, action, pending] = useActionState<ActionState, FormData>(actionToRun, {});
  const [categoryState, categoryAction, categoryPending] = useActionState<ActionState, FormData>(createInitialSellerCategoryAction, {});
  const [images, setImages] = useState(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true); setUploadError("");
    for (const file of Array.from(files)) {
      const data = new FormData(); data.set("file", file);
      try {
        const response = await fetch("/api/seller/images", { method: "POST", body: data });
        const result = await response.json() as { url?: string; error?: string };
        if (!response.ok || !result.url) { setUploadError(result.error ?? "Upload failed."); break; }
        setImages((current) => current.length < 8 ? [...current, result.url!] : current);
      } catch { setUploadError("Upload failed. Please try again."); break; }
    }
    setUploading(false);
  }

  return <>
    {mode === "seller" && !categories.length && <div className="seller-category-bootstrap"><p>No categories exist yet. Create the first category to enable product listings.</p><form action={categoryAction}><label>First category<input name="name" placeholder="For example, Ceramics" required minLength={2} maxLength={60} /></label>{categoryState.error && <p className="form-error" role="alert">{categoryState.error}</p>}{categoryState.success && <p className="form-success" role="status">{categoryState.success}</p>}<button className="seller-secondary-button" disabled={categoryPending}>{categoryPending ? "Creating…" : "Create category"}</button></form></div>}
    <form action={action} className="seller-product-form">
    {mode === "admin" && sellers.length === 1 && <input type="hidden" name="sellerId" value={sellers[0].id} />}
    {mode === "admin" && sellers.length > 1 && <label>Seller<select name="sellerId" defaultValue={product?.sellerId ?? ""} required><option value="" disabled>Choose a seller</option>{sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.shopName}</option>)}</select></label>}
    <label>Product name<input name="title" defaultValue={product?.title} required minLength={3} maxLength={120} /></label>
    <label>Description<textarea name="description" defaultValue={product?.description} required minLength={10} maxLength={5000} rows={4} /><span>Write at least 10 characters about your product.</span></label>
    <div className="seller-form-two"><label>Price (USD)<input name="price" type="text" inputMode="decimal" placeholder="e.g. 24.99" defaultValue={product?.price} required /><span>Up to 2 decimal places; commas and $ are optional.</span></label><label>Stock<input name="stock" type="number" min="0" max="999999" step="1" defaultValue={product?.stock ?? 0} required /></label></div>
    {categories.length > 0 && <label>Category<select name="categoryId" defaultValue={product?.categoryId ?? ""} required><option value="" disabled>Choose a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>}
    <label>Product images <span>(up to 8 · JPEG, PNG, WebP, AVIF · 4 MB max each)</span><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={uploading || images.length >= 8} onChange={(event) => void upload(event.target.files)} /></label>
    {uploading && <p className="seller-muted">Uploading images…</p>}{uploadError && <p className="form-error" role="alert">{uploadError}</p>}
    <input type="hidden" name="images" value={JSON.stringify(images)} />
    {images.length > 0 && <div className="seller-image-previews">{images.map((url, index) => <div key={`${url}-${index}`}><Image src={url} alt={`Product image ${index + 1}`} fill sizes="70px" unoptimized /><button type="button" aria-label="Remove image" onClick={() => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button></div>)}</div>}
    {state.error && <p className="form-error" role="alert">{state.error}</p>}{state.success && <p className="form-success" role="status">{state.success}</p>}
    {categories.length > 0 && (mode === "seller" || sellers.length > 0) && <button className="seller-button" disabled={pending || uploading}>{pending ? "Saving…" : product ? "Save changes" : "Add product"}</button>}
    </form>
  </>;
}
