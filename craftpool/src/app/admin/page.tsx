import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { AdminOrderStatusForm, CategoryForm, DeleteCategoryForm, DeleteUserForm, SellerProfileForm, UserRoleForm } from "@/components/admin/admin-forms";
import { AdminMessageUserButton } from "@/components/admin/admin-message-user-button";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");
const PAGE_SIZE = 10;
type Params = Promise<Record<string, string | string[] | undefined>>;
function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }

export default async function AdminDashboard({ searchParams }: { searchParams: Params }) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/account");
  const params = await searchParams;
  const requested = {
    users: Math.max(1, Number(pageSchema.parse(first(params.usersPage)))),
    sellers: Math.max(1, Number(pageSchema.parse(first(params.sellersPage)))),
    categories: Math.max(1, Number(pageSchema.parse(first(params.categoriesPage)))),
    orders: Math.max(1, Number(pageSchema.parse(first(params.ordersPage)))),
  };
  const [userCount, sellerCount, categoryCount, orderCount] = await Promise.all([
    prisma.user.count(), prisma.sellerProfile.count(), prisma.category.count(), prisma.order.count(),
  ]);
  const pages = {
    users: Math.max(1, Math.ceil(userCount / PAGE_SIZE)),
    sellers: Math.max(1, Math.ceil(sellerCount / PAGE_SIZE)),
    categories: Math.max(1, Math.ceil(categoryCount / PAGE_SIZE)),
    orders: Math.max(1, Math.ceil(orderCount / PAGE_SIZE)),
  };
  const current = {
    users: Math.min(requested.users, pages.users),
    sellers: Math.min(requested.sellers, pages.sellers),
    categories: Math.min(requested.categories, pages.categories),
    orders: Math.min(requested.orders, pages.orders),
  };
  const [users, sellers, categories, orders] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, skip: (current.users - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, name: true, email: true, role: true, createdAt: true, sellerProfile: { select: { shopName: true } } } }),
    prisma.sellerProfile.findMany({ orderBy: { createdAt: "desc" }, skip: (current.sellers - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, shopName: true, slug: true, bio: true, user: { select: { id: true, name: true, email: true } } } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, skip: (current.categories - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, name: true, slug: true, _count: { select: { products: true } } } }),
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, skip: (current.orders - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, status: true, total: true, createdAt: true, user: { select: { name: true, email: true } }, _count: { select: { items: true } } } }),
  ]);

  function paginationHref(key: "usersPage" | "sellersPage" | "categoriesPage" | "ordersPage", page: number) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(current)) {
      const param = `${name}Page`;
      const next = name === key.replace("Page", "") ? page : value;
      if (next > 1) query.set(param, String(next));
    }
    return `/admin?${query.toString()}#${key.replace("Page", "")}`;
  }

  function Pager({ name, page }: { name: "usersPage" | "sellersPage" | "categoriesPage" | "ordersPage"; page: number }) {
    const totalPages = pages[name.replace("Page", "") as keyof typeof pages];
    if (totalPages <= 1) return null;
    return <nav className="pagination" aria-label={`${name.replace("Page", "")} pages`}>{page > 1 ? <Link href={paginationHref(name, page - 1)}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{page} / {totalPages}</span>{page < totalPages ? <Link href={paginationHref(name, page + 1)}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>;
  }

  return <><SiteNav /><main className="store-wrap dashboard-page admin-page">
    <header className="dashboard-heading"><div><p className="store-eyebrow">CRAFTPOOL CONTROL ROOM</p><h1>Admin dashboard</h1><p>Manage accounts, shops, support, categories, and orders.</p></div><div className="seller-dashboard-actions"><Link className="seller-secondary-button" href="/account/profile">Profile &amp; addresses</Link><Link className="seller-secondary-button" href="/inbox">All messages</Link><Link className="seller-button" href="/admin/support">Support inbox</Link></div></header>
    <nav className="admin-jump-nav"><a href="#users">Users</a><a href="#sellers">Sellers</a><a href="#categories">Categories</a><a href="#orders">Orders</a><a href="/admin/support">Support inbox</a></nav>
    <section className="dashboard-section" id="users"><div className="dashboard-section-heading"><div><p className="store-eyebrow">MEMBERS</p><h2>Users</h2></div><span>{userCount} accounts</span></div>
      <div className="seller-table-wrap"><table className="seller-table admin-table"><thead><tr><th>Name</th><th>Email</th><th>Shop</th><th>Role</th><th>Manage</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><small>Joined {user.createdAt.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}</small></td><td>{user.email}</td><td>{user.sellerProfile?.shopName ?? "—"}</td><td><span className="admin-role">{user.role.toLowerCase()}</span></td><td><div className="admin-user-manage"><UserRoleForm userId={user.id} role={user.role} />{user.role !== "ADMIN" && <AdminMessageUserButton userId={user.id} />}<DeleteUserForm userId={user.id} /></div></td></tr>)}</tbody></table></div>
      <Pager name="usersPage" page={current.users} />
    </section>
    <section className="dashboard-section" id="sellers"><div className="dashboard-section-heading"><div><p className="store-eyebrow">MAKER SHOPS</p><h2>Sellers</h2></div><span>{sellerCount} shops</span></div>
      <div className="admin-seller-list">{sellers.map((seller) => <article className="admin-seller-card" key={seller.id}><div className="admin-seller-heading"><div><strong>{seller.shopName}</strong><span>{seller.user.name} · {seller.user.email}</span></div><span className="admin-role">/{seller.slug}</span></div><div className="admin-seller-actions"><SellerProfileForm seller={seller} /><Link className="seller-secondary-button" href={`/admin/sellers/${seller.id}/products`}>Manage products</Link><AdminMessageUserButton userId={seller.user.id} label="Message seller" /></div></article>)}</div>
      <Pager name="sellersPage" page={current.sellers} />
    </section>
    <section className="dashboard-section" id="categories"><div className="dashboard-section-heading"><div><p className="store-eyebrow">SHOP ORGANIZATION</p><h2>Categories</h2></div><span>{categoryCount} categories</span></div>
      <div className="seller-table-wrap"><table className="seller-table admin-table"><thead><tr><th>Category</th><th>Slug</th><th>Products</th><th>Manage</th></tr></thead><tbody>{categories.map((category) => <tr key={category.id}><td><strong>{category.name}</strong></td><td>{category.slug}</td><td>{category._count.products}</td><td><div className="admin-category-manage"><CategoryForm category={category} /><DeleteCategoryForm categoryId={category.id} /></div></td></tr>)}</tbody></table></div>
      <div className="new-category-panel"><p className="store-eyebrow">ADD CATEGORY</p><CategoryForm /></div><Pager name="categoriesPage" page={current.categories} />
    </section>
    <section className="dashboard-section" id="orders"><div className="dashboard-section-heading"><div><p className="store-eyebrow">PLATFORM-WIDE</p><h2>All orders</h2></div><span>{orderCount} orders</span></div>
      <div className="seller-table-wrap"><table className="seller-table admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><strong>#{order.id.slice(-8).toUpperCase()}</strong></td><td>{order.user.name}<small>{order.user.email}</small></td><td>{order.createdAt.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}</td><td>{order._count.items}</td><td>${Number(order.total).toFixed(2)}</td><td><AdminOrderStatusForm orderId={order.id} status={order.status} /></td></tr>)}</tbody></table></div>
      <Pager name="ordersPage" page={current.orders} />
    </section>
  </main><SiteFooter /></>;
}
