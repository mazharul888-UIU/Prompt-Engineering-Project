"use client";

import { useActionState } from "react";
import type { Role, OrderStatus } from "@prisma/client";
import type { ActionState } from "@/app/actions/auth";
import { deleteCategoryAction, deleteUserAction, updateOrderStatusAdminAction, updateSellerProfileAdminAction, updateUserRoleAction, upsertCategoryAction } from "@/app/actions/admin";

export function UserRoleForm({ userId, role }: { userId: string; role: Role }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateUserRoleAction, {});
  return <form action={action} className="admin-inline-form"><input type="hidden" name="userId" value={userId} /><select name="role" defaultValue={role}><option value="CUSTOMER">Customer</option><option value="SELLER">Seller</option><option value="ADMIN">Admin</option></select><button disabled={pending}>{pending ? "…" : "Save"}</button>{state.error && <small className="form-error">{state.error}</small>}</form>;
}

export function DeleteUserForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteUserAction, {});
  return <form action={action} className="admin-delete-form"><input type="hidden" name="userId" value={userId} /><button disabled={pending}>{pending ? "…" : "Delete"}</button>{state.error && <small className="form-error">{state.error}</small>}</form>;
}

type SellerData = { id: string; shopName: string; slug: string; bio: string; user: { name: string; email: string } };
export function SellerProfileForm({ seller }: { seller: SellerData }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateSellerProfileAdminAction, {});
  return <details className="admin-edit-details"><summary>Edit shop</summary><form action={action} className="admin-record-form">
    <input type="hidden" name="profileId" value={seller.id} /><label>Shop name<input name="shopName" defaultValue={seller.shopName} required minLength={2} maxLength={80} /></label><label>Shop URL slug<input name="slug" defaultValue={seller.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={90} /></label><label>Bio<textarea name="bio" defaultValue={seller.bio} maxLength={1000} rows={3} /></label>
    {state.error && <p className="form-error">{state.error}</p>}{state.success && <p className="form-success">{state.success}</p>}<button disabled={pending}>{pending ? "Saving…" : "Save seller"}</button>
  </form></details>;
}

type CategoryData = { id: string; name: string; slug: string };
export function CategoryForm({ category }: { category?: CategoryData }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(upsertCategoryAction, {});
  return <form action={action} className="admin-category-form">{category && <input type="hidden" name="id" value={category.id} />}<label>Name<input name="name" defaultValue={category?.name} required minLength={2} maxLength={60} /></label><label>Slug<input name="slug" defaultValue={category?.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} /></label><button disabled={pending}>{pending ? "Saving…" : category ? "Save" : "Add category"}</button>{state.error && <small className="form-error">{state.error}</small>}</form>;
}

export function DeleteCategoryForm({ categoryId }: { categoryId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteCategoryAction, {});
  return <form action={action} className="admin-delete-form"><input type="hidden" name="categoryId" value={categoryId} /><button disabled={pending}>{pending ? "…" : "Delete"}</button>{state.error && <small className="form-error">{state.error}</small>}</form>;
}

export function AdminOrderStatusForm({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateOrderStatusAdminAction, {});
  const next = status === "PAID" ? "SHIPPED" : status === "SHIPPED" ? "DELIVERED" : null;
  return <form action={action} className="admin-inline-form"><input type="hidden" name="orderId" value={orderId} /><span className={`order-status status-${status.toLowerCase()}`}>{status.toLowerCase()}</span>{next && <><input type="hidden" name="status" value={next} /><button disabled={pending}>{pending ? "…" : `Mark ${next.toLowerCase()}`}</button></>}{state.error && <small className="form-error">{state.error}</small>}</form>;
}
