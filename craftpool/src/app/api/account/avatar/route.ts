import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/../auth";
import { consumeRateLimit, retryAfterSeconds } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_SIZE = 2 * 1024 * 1024;
const fileSchema = z.custom<File>((value) => value instanceof File)
  .refine((file) => file.size > 0 && file.size <= MAX_SIZE, "Choose an image under 2 MB.")
  .refine((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type), "Use a JPEG, PNG, or WebP image.");

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to upload an avatar." }, { status: 401 });
  const limit = await consumeRateLimit("avatar-upload-user", session.user.id);
  if (!limit.success) return NextResponse.json({ error: "Too many uploads. Try again later." }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds(limit)) } });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_SIZE + 32_000) return NextResponse.json({ error: "Choose an image under 2 MB." }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Invalid upload." }, { status: 400 }); }
  const parsed = fileSchema.safeParse(form.get("file"));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid image." }, { status: 400 });
  const file = parsed.data;
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const valid = file.type === "image/jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : file.type === "image/png" ? bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10"
      : new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
  if (!valid) return NextResponse.json({ error: "The image does not match its file type." }, { status: 400 });
  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  try {
    const blob = await put(`avatars/${session.user.id}/${crypto.randomUUID()}.${extension}`, file, { access: "public", contentType: file.type, addRandomSuffix: false });
    return NextResponse.json({ url: blob.url });
  } catch {
    return NextResponse.json({ error: "Photo upload failed. Please try again." }, { status: 502 });
  }
}
