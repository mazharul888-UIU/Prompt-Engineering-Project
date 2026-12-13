import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, retryAfterSeconds } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_SIZE = 4 * 1024 * 1024;
const imageSchema = z.custom<File>((value) => value instanceof File)
  .refine((file) => file.size > 0 && file.size <= MAX_SIZE, "Images must be smaller than 4 MB.")
  .refine((file) => ["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type), "Use a JPEG, PNG, WebP, or AVIF image.");

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || !["SELLER", "ADMIN"].includes(session.user.role)) return NextResponse.json({ error: "Seller or admin access required." }, { status: 403 });
  const limit = await consumeRateLimit("seller-upload-user", session.user.id);
  if (!limit.success) return NextResponse.json({ error: "Upload limit reached. Try again shortly." }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds(limit)) } });
  const seller = session.user.role === "SELLER" ? await prisma.sellerProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } }) : null;
  if (session.user.role === "SELLER" && !seller) return NextResponse.json({ error: "Seller profile not found." }, { status: 403 });
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_SIZE + 32_000) return NextResponse.json({ error: "Images must be smaller than 4 MB." }, { status: 413 });

  let formData: FormData;
  try { formData = await request.formData(); } catch { return NextResponse.json({ error: "Invalid image upload." }, { status: 400 }); }
  const parsed = imageSchema.safeParse(formData.get("file"));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid image." }, { status: 400 });
  const bytes = new Uint8Array(await parsed.data.slice(0, 16).arrayBuffer());
  const signatureMatches = parsed.data.type === "image/jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : parsed.data.type === "image/png" ? bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10"
      : parsed.data.type === "image/webp" ? new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
        : new TextDecoder().decode(bytes.slice(4, 12)).startsWith("ftypavif") || new TextDecoder().decode(bytes.slice(4, 12)).startsWith("ftypavis");
  if (!signatureMatches) return NextResponse.json({ error: "The image file does not match its content type." }, { status: 400 });
  const file = parsed.data;
  const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" } as const)[file.type as "image/jpeg" | "image/png" | "image/webp" | "image/avif"];
  try {
    const blob = await put(`${seller ? `sellers/${seller.id}` : `admins/${session.user.id}`}/${crypto.randomUUID()}.${extension}`, file, { access: "public", contentType: file.type, addRandomSuffix: false });
    return NextResponse.json({ url: blob.url });
  } catch {
    return NextResponse.json({ error: "Image upload failed. Try again." }, { status: 502 });
  }
}
