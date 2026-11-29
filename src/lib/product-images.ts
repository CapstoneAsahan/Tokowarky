import { prisma } from "./prisma";

const SETTINGS_KEY = "product_images";

export async function getProductImageMap(): Promise<Record<string, string>> {
  try {
    const row = await prisma.settings.findUnique({
      where: { key: SETTINGS_KEY },
    });
    if (!row?.value) return {};
    const parsed = JSON.parse(row.value);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export async function setProductImage(
  productId: string,
  imageUrl: string | null | undefined
): Promise<void> {
  const current = await getProductImageMap();
  if (imageUrl && imageUrl.trim()) {
    current[productId] = imageUrl.trim();
  } else {
    delete current[productId];
  }

  await prisma.settings.upsert({
    where: { key: SETTINGS_KEY },
    update: {
      value: JSON.stringify(current),
      updated_at: new Date(),
    },
    create: {
      key: SETTINGS_KEY,
      value: JSON.stringify(current),
    },
  });
}
