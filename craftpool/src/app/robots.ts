import type { MetadataRoute } from "next";

function siteUrl() {
  return new URL(process.env.AUTH_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"));
}

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/products", "/group-deals"], disallow: ["/account", "/seller", "/admin", "/checkout", "/cart", "/inbox", "/api"] },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString(),
  };
}
