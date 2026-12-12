"use client";

import Image from "next/image";
import { useState, useActionState } from "react";
import type { ActionState } from "@/app/actions/auth";
import { createSellerProductAction, updateSellerProductAction } from "@/app/actions/seller";

type Category = { id: string; name: string };
type Product = { id: string; title: string; description: string; price: number; stock: number; categoryId: string; images: string[] };

export function ProductEditor({ categories, product }: { categories: Category[]; product?: Product }) {
  const actionToRun = product ? updateSellerProductAction.bind(null, product.id) : createSellerProductAction;
  const [state, action, pending] = useActionState<ActionState, FormData>(actionToRun, {});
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

  return <form action={action} className="seller-product-form">
    <label>Product name<input name="title" defaultValue={product?.title} required minLength={3} maxLength={120} /></label>
    <label>Description<textarea name="description" defaultValue={product?.description} required minLength={10} maxLength={5000} rows={4} /></label>
    <div className="seller-form-two"><label>Price (USD)<input name="price" type="number" min="0.01" step="0.01" defaultValue={product?.price} required /></label><label>Stock<input name="stock" type="number" min="0" max="999999" step="1" defaultValue={product?.stock ?? 0} required /></label></div>
    <label>Category<select name="categoryId" defaultValue={product?.categoryId ?? ""} required><option value="" disabled>Choose a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
    <label>Product images <span>(up to 8 · JPEG, PNG, WebP, AVIF · 4 MB max each)</span><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={uploading || images.length >= 8} onChange={(event) => void upload(event.target.files)} /></label>
    {uploading && <p className="seller-muted">Uploading images…</p>}{uploadError && <p className="form-error" role="alert">{uploadError}</p>}
    <input type="hidden" name="images" value={JSON.stringify(images)} />
    {images.length > 0 && <div className="seller-image-previews">{images.map((url, index) => <div key={`${url}-${index}`}><Image src={url} alt={`Product image ${index + 1}`} fill sizes="70px" unoptimized /><button type="button" aria-label="Remove image" onClick={() => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button></div>)}</div>}
    {state.error && <p className="form-error" role="alert">{state.error}</p>}{state.success && <p className="form-success" role="status">{state.success}</p>}
    <button className="seller-button" disabled={pending || uploading || categories.length === 0}>{pending ? "Saving…" : product ? "Save changes" : "Add product"}</button>
  </form>;
}
