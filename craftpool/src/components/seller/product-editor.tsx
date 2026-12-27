"use client";

import Image from "next/image";
import { useActionState, useEffect, useId, useState } from "react";
import type { ActionState } from "@/app/actions/auth";
import { createSellerCategoryAction, createSellerProductAction, updateSellerProductAction } from "@/app/actions/seller";
import type { SellerCategoryState } from "@/app/actions/seller";
import { createAdminProductAction, updateAdminProductAction } from "@/app/actions/admin";

type Category = { id: string; name: string };
type Product = { id: string; title: string; description: string; price: number; stock: number; categoryId: string; sellerId?: string; images: string[] };
type Seller = { id: string; shopName: string };

export function ProductEditor({ categories, product, mode = "seller", sellers = [] }: { categories: Category[]; product?: Product; mode?: "seller" | "admin"; sellers?: Seller[] }) {
  const actionToRun = mode === "admin" ? product ? updateAdminProductAction.bind(null, product.id) : createAdminProductAction : product ? updateSellerProductAction.bind(null, product.id) : createSellerProductAction;
  const [state, action, pending] = useActionState<ActionState, FormData>(actionToRun, {});
  const [categoryState, categoryAction, categoryPending] = useActionState<SellerCategoryState, FormData>(createSellerCategoryAction, {});
  const categoryFormId = useId();
  const categorySelectId = useId();
  const newCategoryInputId = useId();
  const categoryPanelId = useId();
  const [localCategories, setLocalCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(product?.categoryId ?? "");
  const [categoryOpen, setCategoryOpen] = useState(mode === "seller" && categories.length === 0);
  const [images, setImages] = useState(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const categoryOptions = [...categories, ...localCategories.filter((item) => !categories.some((category) => category.id === item.id))]
    .sort((first, second) => first.name.localeCompare(second.name));

  useEffect(() => {
    if (!categoryState.category) return;
    const category = categoryState.category;
    setLocalCategories((current) => current.some((item) => item.id === category.id) ? current : [...current, category]);
    setSelectedCategory(category.id);
    setCategoryOpen(false);
  }, [categoryState.category]);

  async function upload(files: File[]) {
    if (!files.length) return;
    if (images.length + files.length > 8) { setUploadError(`You can add ${8 - images.length} more image${8 - images.length === 1 ? "" : "s"}.`); return; }
    setUploading(true); setUploadError("");
    for (const file of files) {
      if (file.size > 4 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
        setUploadError("Use a JPEG, PNG, WebP, or AVIF image under 4 MB."); break;
      }
      const data = new FormData(); data.set("file", file);
      try {
        const response = await fetch("/api/seller/images", { method: "POST", body: data });
        const result = await response.json() as { url?: string; error?: string };
        if (!response.ok || !result.url) { setUploadError(result.error ?? "Upload failed. Please try again."); break; }
        setImages((current) => [...current, result.url!]);
      } catch { setUploadError("Upload failed. Please try again."); break; }
    }
    setUploading(false);
  }

  return <>
    {mode === "seller" && <form id={categoryFormId} action={categoryAction} />}
    <form action={action} className="seller-product-form">
      {mode === "admin" && sellers.length === 1 && <input type="hidden" name="sellerId" value={sellers[0].id} />}
      {mode === "admin" && sellers.length > 1 && <label>Seller<select name="sellerId" defaultValue={product?.sellerId ?? ""} required><option value="" disabled>Choose a seller</option>{sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.shopName}</option>)}</select></label>}
      <section className="seller-editor-section"><div className="seller-editor-section-heading"><span>01</span><div><h2>Product details</h2><p>Tell buyers what makes this item special.</p></div></div>
        <div className="seller-editor-fields"><label>Product name<input name="title" defaultValue={product?.title} placeholder="e.g. Hand-thrown ceramic mug" required minLength={3} maxLength={120} /></label>
          <label>Description<textarea name="description" defaultValue={product?.description} placeholder="Describe the material, size, care, and what is included." required minLength={10} maxLength={5000} rows={5} /><span>At least 10 characters.</span></label></div>
      </section>
      <section className="seller-editor-section"><div className="seller-editor-section-heading"><span>02</span><div><h2>Price &amp; availability</h2><p>Set a price in USD and the quantity ready to sell.</p></div></div>
        <div className="seller-editor-fields"><div className="seller-form-two"><label>Price (USD)<input name="price" type="text" inputMode="decimal" placeholder="24.99" defaultValue={product?.price} required /><span>Use up to 2 decimal places.</span></label><label>Available stock<input name="stock" type="number" min="0" max="999999" step="1" defaultValue={product?.stock ?? 0} required /><span>Enter 0 to show sold out.</span></label></div>
          <div className="seller-category-control"><label htmlFor={categorySelectId}>Category</label><select id={categorySelectId} name="categoryId" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} required><option value="" disabled>Choose a category</option>{categoryOptions.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
            {mode === "seller" && <><button type="button" className="seller-category-toggle" aria-expanded={categoryOpen} aria-controls={categoryOpen ? categoryPanelId : undefined} onClick={() => setCategoryOpen((open) => !open)}>{categoryOpen ? "Hide new category" : "+ Create a new category"}</button>
              {categoryOpen && <div id={categoryPanelId} className="seller-category-create"><p>Add a category that describes your product. It will also be available to other sellers.</p><label htmlFor={newCategoryInputId}>New category name</label><div><input id={newCategoryInputId} form={categoryFormId} name="name" placeholder="For example, Handmade candles" required minLength={2} maxLength={60} autoFocus /><button type="submit" form={categoryFormId} className="seller-secondary-button" disabled={categoryPending}>{categoryPending ? "Creating…" : "Create and select"}</button></div>{categoryState.error && <p className="form-error" role="alert">{categoryState.error}</p>}</div>}
              {!categoryOpen && categoryState.success && <p className="form-success" role="status">{categoryState.success}</p>}</>}
            {mode === "admin" && !categoryOptions.length && <p className="seller-muted">Create a category in the admin dashboard first.</p>}
          </div></div>
      </section>
      <section className="seller-editor-section"><div className="seller-editor-section-heading"><span>03</span><div><h2>Photos</h2><p>Add clear photos so buyers can see the details.</p></div></div>
        <div className="seller-editor-fields"><label>Upload images <span>{images.length} of 8 images · JPEG, PNG, WebP or AVIF · 4 MB each</span><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={uploading || images.length >= 8} onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void upload(files); }} /></label>
          {uploading && <p className="seller-muted" role="status">Uploading images…</p>}{uploadError && <p className="form-error" role="alert">{uploadError}</p>}
          <input type="hidden" name="images" value={JSON.stringify(images)} />
          {images.length > 0 && <div className="seller-image-previews">{images.map((url, index) => <div key={`${url}-${index}`}><Image src={url} alt={`Product image ${index + 1}`} fill sizes="80px" unoptimized /><button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button></div>)}</div>}</div>
      </section>
      <div className="seller-editor-footer">{state.error && <p className="form-error" role="alert">{state.error}</p>}{state.success && <p className="form-success" role="status">{state.success}</p>}
        {categoryOptions.length > 0 && (mode === "seller" || sellers.length > 0) && <button className="seller-button" disabled={pending || uploading || categoryPending}>{pending ? "Saving…" : product ? "Save product" : "Publish product"}</button>}
      </div>
    </form>
  </>;
}
