import { hash } from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();
const categories = ["Ceramics", "Textiles", "Jewelry", "Home & Living", "Art & Prints"];
const sellers = [
  { name: "Maya Chen", email: "maya@craftpool.test", shopName: "Moss & Kiln", slug: "moss-and-kiln" },
  { name: "Samira Rahman", email: "samira@craftpool.test", shopName: "Sunday Stitches", slug: "sunday-stitches" },
  { name: "Leo Brooks", email: "leo@craftpool.test", shopName: "Little Ember Studio", slug: "little-ember-studio" },
];

const products = [
  ["Speckled stoneware mug", 32, 18, 0], ["Hand-thrown breakfast bowl", 38, 12, 0],
  ["Sculptural bud vase", 44, 8, 0], ["Everyday ramen bowl", 42, 14, 0],
  ["Moon phase incense holder", 26, 20, 0], ["Handwoven market tote", 48, 15, 1],
  ["Linen table runner", 56, 10, 1], ["Patchwork cushion cover", 42, 13, 1],
  ["Cotton scrunchie set", 18, 30, 1], ["Woven wall hanging", 72, 6, 1],
  ["Wildflower pendant necklace", 64, 9, 2], ["Tiny sun stud earrings", 28, 22, 2],
  ["Riverstone stacking rings", 52, 11, 2], ["Botanical clay earrings", 34, 16, 2],
  ["Brass moon charm bracelet", 46, 10, 2], ["Wildflower candle trio", 38, 20, 3],
  ["Carved oak catchall tray", 58, 7, 3], ["Beeswax taper pair", 24, 24, 3],
  ["Garden in spring print", 30, 25, 4], ["Coastal shapes art print", 34, 18, 4],
] as const;

async function main() {
  const seedPassword = process.env.SEED_SELLER_PASSWORD;
  if (!seedPassword) throw new Error("Set SEED_SELLER_PASSWORD before running the seed script.");
  const passwordHash = await hash(seedPassword, 12);
  const categoryRecords = await Promise.all(categories.map((name) => prisma.category.upsert({
    where: { slug: name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-") },
    update: { name },
    create: { name, slug: name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-") },
  })));

  const sellerRecords = await Promise.all(sellers.map(async (seller) => {
    const user = await prisma.user.upsert({
      where: { email: seller.email },
      update: {},
      create: { name: seller.name, email: seller.email, passwordHash, role: Role.SELLER },
    });
    if (user.role !== Role.SELLER) throw new Error(`Seed email ${seller.email} already belongs to a non-seller account.`);
    return prisma.sellerProfile.upsert({
      where: { userId: user.id },
      update: { shopName: seller.shopName, slug: seller.slug },
      create: { userId: user.id, shopName: seller.shopName, slug: seller.slug },
    });
  }));

  await Promise.all(products.map(([title, price, stock, categoryIndex], index) => {
    const slug = title.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
    const seller = sellerRecords[index % sellerRecords.length];
    return prisma.product.upsert({
      where: { slug },
      update: {},
      create: {
        title,
        slug,
        description: `${title}, carefully handmade in a small independent studio.`,
        price,
        stock,
        avgRating: 4.5 + (index % 5) / 10,
        images: [`https://images.unsplash.com/photo-${[
          "1578749556568-bc2c40e68b61", "1490312278390-ab64016e0aa9", "1490312278390-ab64016e0aa9",
        ][index % 3]}?auto=format&fit=crop&w=900&q=80`],
        sellerId: seller.id,
        categoryId: categoryRecords[categoryIndex].id,
      },
    });
  }));
}

main()
  .then(() => console.info("Seeded 3 sellers, 5 categories, and 20 products."))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
