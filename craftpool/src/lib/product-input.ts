import { z } from "zod";

const imageList = z.string().transform((value, context) => {
  let data: unknown;
  try { data = JSON.parse(value); } catch { context.addIssue({ code: "custom", message: "Invalid image list." }); return z.NEVER; }
  const parsed = z.array(z.url({ protocol: /^https?$/ })).max(8).safeParse(data);
  if (!parsed.success) { context.addIssue({ code: "custom", message: "Use up to 8 valid image URLs." }); return z.NEVER; }
  return parsed.data;
});

export const productSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(5000),
  price: z.string().trim().regex(/^\$?(?:\d{1,7}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/, "Enter a price like 24.99 or 1,000.00.").transform((value) => Number(value.replace(/[$,]/g, ""))).pipe(z.number().finite().positive().max(1000000)),
  stock: z.string().trim().regex(/^\d{1,6}$/, "Stock must be a whole number between 0 and 999,999.").transform(Number).pipe(z.number().int().min(0).max(999999)),
  categoryId: z.cuid(),
  images: imageList,
});
