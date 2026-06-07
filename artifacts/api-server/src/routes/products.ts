import { Router, type IRouter } from "express";
import { eq, and, ilike } from "drizzle-orm";
import { db, productsTable } from "@workspace/db";
import { requireAuth } from "./auth";

const router: IRouter = Router();

function formatProduct(p: typeof productsTable.$inferSelect) {
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    brand: p.brand ?? null,
    color: p.color ?? null,
    size: p.size ?? null,
    stockQuantity: p.stockQuantity,
    costPrice: parseFloat(String(p.costPrice)),
    salePrice: parseFloat(String(p.salePrice)),
    status: p.status,
    imageUrl: p.imageUrl ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}

router.get("/products", requireAuth, async (req: any, res): Promise<void> => {
  const { search, category, status } = req.query;
  const conditions: any[] = [];
  if (search) conditions.push(ilike(productsTable.name, `%${search}%`));
  if (category) conditions.push(eq(productsTable.category, String(category)));
  if (status) conditions.push(eq(productsTable.status, String(status)));

  const rows = conditions.length > 0
    ? await db.select().from(productsTable).where(and(...conditions)).orderBy(productsTable.name)
    : await db.select().from(productsTable).orderBy(productsTable.name);

  res.json(rows.map(formatProduct));
});

router.post("/products", requireAuth, async (req: any, res): Promise<void> => {
  if (req.currentUser.role === "sales_employee") { res.status(403).json({ error: "Forbidden" }); return; }
  const { name, sku, category, brand, color, size, stockQuantity, costPrice, salePrice, status, imageUrl } = req.body;
  if (!name || !sku || !category || costPrice == null || salePrice == null) {
    res.status(400).json({ error: "name, sku, category, costPrice, salePrice required" });
    return;
  }
  const [product] = await db.insert(productsTable).values({
    name, sku, category, brand, color, size,
    stockQuantity: stockQuantity ?? 0,
    costPrice: String(costPrice),
    salePrice: String(salePrice),
    status: status ?? "active",
    imageUrl,
  }).returning();
  res.status(201).json(formatProduct(product));
});

router.get("/products/:id", requireAuth, async (req: any, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, id));
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }
  res.json(formatProduct(product));
});

router.patch("/products/:id", requireAuth, async (req: any, res): Promise<void> => {
  if (req.currentUser.role === "sales_employee") { res.status(403).json({ error: "Forbidden" }); return; }
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { name, sku, category, brand, color, size, stockQuantity, costPrice, salePrice, status, imageUrl } = req.body;
  const updateData: Record<string, unknown> = {};
  if (name !== undefined) updateData.name = name;
  if (sku !== undefined) updateData.sku = sku;
  if (category !== undefined) updateData.category = category;
  if (brand !== undefined) updateData.brand = brand;
  if (color !== undefined) updateData.color = color;
  if (size !== undefined) updateData.size = size;
  if (stockQuantity !== undefined) updateData.stockQuantity = stockQuantity;
  if (costPrice !== undefined) updateData.costPrice = String(costPrice);
  if (salePrice !== undefined) updateData.salePrice = String(salePrice);
  if (status !== undefined) updateData.status = status;
  if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
  const [product] = await db.update(productsTable).set(updateData).where(eq(productsTable.id, id)).returning();
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }
  res.json(formatProduct(product));
});

router.delete("/products/:id", requireAuth, async (req: any, res): Promise<void> => {
  if (req.currentUser.role === "sales_employee") { res.status(403).json({ error: "Forbidden" }); return; }
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [product] = await db.delete(productsTable).where(eq(productsTable.id, id)).returning();
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }
  res.sendStatus(204);
});

export default router;
