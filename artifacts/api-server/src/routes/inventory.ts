import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, productsTable, inventoryTransactionsTable, usersTable } from "@workspace/db";
import { requireAuth } from "./auth";

const router: IRouter = Router();

const LOW_STOCK_THRESHOLD = 10;

router.get("/inventory", requireAuth, async (req: any, res): Promise<void> => {
  const { lowStock } = req.query;
  let products = await db.select().from(productsTable).orderBy(productsTable.name);
  if (lowStock === "true") {
    products = products.filter(p => p.stockQuantity <= LOW_STOCK_THRESHOLD);
  }
  const items = products.map(p => ({
    productId: p.id,
    productName: p.name,
    sku: p.sku,
    category: p.category,
    stockQuantity: p.stockQuantity,
    lowStockThreshold: LOW_STOCK_THRESHOLD,
    isLowStock: p.stockQuantity <= LOW_STOCK_THRESHOLD,
    costPrice: parseFloat(String(p.costPrice)),
    salePrice: parseFloat(String(p.salePrice)),
  }));
  res.json(items);
});

router.get("/inventory/transactions", requireAuth, async (req: any, res): Promise<void> => {
  const txns = await db
    .select()
    .from(inventoryTransactionsTable)
    .orderBy(sql`${inventoryTransactionsTable.createdAt} desc`);

  const result = await Promise.all(txns.map(async (t) => {
    const [product] = await db.select({ name: productsTable.name }).from(productsTable).where(eq(productsTable.id, t.productId));
    let createdBy: string | null = null;
    if (t.createdById) {
      const [u] = await db.select({ fullName: usersTable.fullName }).from(usersTable).where(eq(usersTable.id, t.createdById));
      createdBy = u?.fullName ?? null;
    }
    return {
      id: t.id,
      productId: t.productId,
      productName: product?.name ?? "Unknown",
      type: t.type,
      quantity: t.quantity,
      reason: t.reason ?? null,
      createdBy,
      createdAt: t.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

router.post("/inventory/transactions", requireAuth, async (req: any, res): Promise<void> => {
  if (req.currentUser.role === "sales_employee") { res.status(403).json({ error: "Forbidden" }); return; }
  const { productId, type, quantity, reason } = req.body;
  if (!productId || !type || quantity == null) {
    res.status(400).json({ error: "productId, type, quantity required" });
    return;
  }
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }

  // Update stock quantity
  const delta = type === "in" ? quantity : type === "out" ? -quantity : quantity - product.stockQuantity;
  const newQty = Math.max(0, product.stockQuantity + delta);
  await db.update(productsTable).set({ stockQuantity: newQty }).where(eq(productsTable.id, productId));

  const [txn] = await db.insert(inventoryTransactionsTable).values({
    productId,
    type,
    quantity,
    reason,
    createdById: req.currentUser.id,
  }).returning();

  res.status(201).json({
    id: txn.id,
    productId: txn.productId,
    productName: product.name,
    type: txn.type,
    quantity: txn.quantity,
    reason: txn.reason ?? null,
    createdBy: req.currentUser.fullName,
    createdAt: txn.createdAt.toISOString(),
  });
});

export default router;
