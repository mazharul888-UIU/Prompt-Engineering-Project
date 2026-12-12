import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { CartProvider } from "@/components/store/cart-provider";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")),
  title: { default: "CraftPool | Handmade goods found together", template: "%s | CraftPool" },
  description: "Discover independent makers and thoughtfully handmade goods.",
  applicationName: "CraftPool",
  openGraph: { type: "website", siteName: "CraftPool", title: "CraftPool | Handmade goods found together", description: "Discover independent makers and thoughtfully handmade goods." },
  twitter: { card: "summary_large_image", title: "CraftPool | Handmade goods found together", description: "Discover independent makers and thoughtfully handmade goods." },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${geistSans.variable} ${geistMono.variable} antialiased`}><CartProvider>{children}</CartProvider></body></html>;
}
