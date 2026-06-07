import { Router, type IRouter } from "express";
import { eq, and, ilike, sql } from "drizzle-orm";
import { db, ordersTable, orderItemsTable, customersTable, productsTable, usersTable } from "@workspace/db";
import { requireAuth } from "./auth";

const router: IRouter = Router();

async function formatOrderItems(orderId: number) {
  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, orderId));
  return Promise.all(items.map(async (item) => {
    const [product] = await db.select({ name: productsTable.name, sku: productsTable.sku }).from(productsTable).where(eq(productsTable.id, item.productId));
    return {
      id: item.id,
      orderId: item.orderId,
      productId: item.productId,
      productName: product?.name ?? "Unknown",
      sku: product?.sku ?? null,
      quantity: item.quantity,
      unitPrice: parseFloat(String(item.unitPrice)),
      totalPrice: parseFloat(String(item.totalPrice)),
    };
  }));
}

async function formatOrder(order: typeof ordersTable.$inferSelect) {
  const [customer] = await db.select({ name: customersTable.name }).from(customersTable).where(eq(customersTable.id, order.customerId));
  let assignedToName: string | null = null;
  if (order.assignedToId) {
    const [u] = await db.select({ fullName: usersTable.fullName }).from(usersTable).where(eq(usersTable.id, order.assignedToId));
    assignedToName = u?.fullName ?? null;
  }
  const items = await formatOrderItems(order.id);
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    customerName: customer?.name ?? "Unknown",
    items,
    totalAmount: parseFloat(String(order.totalAmount)),
    paymentStatus: order.paymentStatus,
    deliveryStatus: order.deliveryStatus,
    assignedToId: order.assignedToId ?? null,
    assignedToName,
    notes: order.notes ?? null,
    createdAt: order.createdAt.toISOString(),
  };
}

function generateOrderNumber(): string {
  const date = new Date();
  const y = date.getFullYear().toString().slice(-2);
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `ORD-${y}${m}${d}-${rand}`;
}

router.get("/orders", requireAuth, async (req: any, res): Promise<void> => {
  const { search, status, paymentStatus, customerId, assignedTo } = req.query;
  const conditions: any[] = [];

  if (req.currentUser.role === "sales_employee") {
    conditions.push(eq(ordersTable.assignedToId, req.currentUser.id));
  } else if (assignedTo) {
    conditions.push(eq(ordersTable.assignedToId, parseInt(String(assignedTo), 10)));
  }
  if (status) conditions.push(eq(ordersTable.deliveryStatus, String(status)));
  if (paymentStatus) conditions.push(eq(ordersTable.paymentStatus, String(paymentStatus)));
  if (customerId) conditions.push(eq(ordersTable.customerId, parseInt(String(customerId), 10)));

  const rows = conditions.length > 0
    ? await db.select().from(ordersTable).where(and(...conditions)).orderBy(sql`${ordersTable.createdAt} desc`)
    : await db.select().from(ordersTable).orderBy(sql`${ordersTable.createdAt} desc`);

  const result = await Promise.all(rows.map(formatOrder));
  res.json(result);
});

router.post("/orders", requireAuth, async (req: any, res): Promise<void> => {
  const { customerId, items, paymentStatus, deliveryStatus, assignedToId, notes } = req.body;
  if (!customerId || !items || !Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "customerId and items required" });
    return;
  }
  const orderNumber = generateOrderNumber();
  let totalAmount = 0;
  for (const item of items) {
    totalAmount += (item.quantity ?? 1) * (item.unitPrice ?? 0);
  }

  const order = await db.transaction(async (tx) => {
    const [newOrder] = await tx.insert(ordersTable).values({
      orderNumber,
      customerId,
      totalAmount: String(totalAmount),
      paymentStatus: paymentStatus ?? "pending",
      deliveryStatus: deliveryStatus ?? "pending",
      assignedToId: assignedToId ?? req.currentUser.id,
      notes,
    }).returning();

    for (const item of items) {
      const qty = item.quantity ?? 1;
      const price = item.unitPrice ?? 0;
      await tx.insert(orderItemsTable).values({
        orderId: newOrder.id,
        productId: item.productId,
        quantity: qty,
        unitPrice: String(price),
        totalPrice: String(qty * price),
      });
      await tx.execute(
        sql`UPDATE products SET stock_quantity = GREATEST(0, stock_quantity - ${qty}) WHERE id = ${item.productId}`
      );
    }
    return newOrder;
  });

  res.status(201).json(await formatOrder(order));
});

router.get("/orders/:id", requireAuth, async (req: any, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  res.json(await formatOrder(order));
});

router.patch("/orders/:id", requireAuth, async (req: any, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { paymentStatus, deliveryStatus, assignedToId, notes } = req.body;
  const updateData: Record<string, unknown> = {};
  if (paymentStatus !== undefined) updateData.paymentStatus = paymentStatus;
  if (deliveryStatus !== undefined) updateData.deliveryStatus = deliveryStatus;
  if (assignedToId !== undefined) updateData.assignedToId = assignedToId;
  if (notes !== undefined) updateData.notes = notes;
  const [order] = await db.update(ordersTable).set(updateData).where(eq(ordersTable.id, id)).returning();
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  res.json(await formatOrder(order));
});

router.delete("/orders/:id", requireAuth, async (req: any, res): Promise<void> => {
  if (req.currentUser.role === "sales_employee") { res.status(403).json({ error: "Forbidden" }); return; }
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(orderItemsTable).where(eq(orderItemsTable.orderId, id));
  const [order] = await db.delete(ordersTable).where(eq(ordersTable.id, id)).returning();
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  res.sendStatus(204);
});

router.get("/orders/:id/items", requireAuth, async (req: any, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const items = await formatOrderItems(id);
  res.json(items);
});

export default router;
