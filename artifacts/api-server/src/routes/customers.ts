import { Router, type IRouter } from "express";
import { eq, and, ilike, sql } from "drizzle-orm";
import { db, customersTable, ordersTable, usersTable } from "@workspace/db";
import { requireAuth } from "./auth";

const router: IRouter = Router();

async function formatCustomer(customer: typeof customersTable.$inferSelect) {
  // Count orders and total spent
  const orderStats = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      totalSpent: sql<number>`coalesce(sum(${ordersTable.totalAmount}::numeric), 0)`,
    })
    .from(ordersTable)
    .where(eq(ordersTable.customerId, customer.id));

  let assignedToName: string | null = null;
  if (customer.assignedToId) {
    const [assignee] = await db.select({ fullName: usersTable.fullName }).from(usersTable).where(eq(usersTable.id, customer.assignedToId));
    assignedToName = assignee?.fullName ?? null;
  }

  return {
    id: customer.id,
    name: customer.name,
    type: customer.type,
    phone: customer.phone ?? null,
    email: customer.email ?? null,
    address: customer.address ?? null,
    city: customer.city ?? null,
    contactPerson: customer.contactPerson ?? null,
    totalOrders: orderStats[0]?.totalOrders ?? 0,
    totalSpent: parseFloat(String(orderStats[0]?.totalSpent ?? 0)),
    assignedToId: customer.assignedToId ?? null,
    assignedToName,
    status: customer.status,
    createdAt: customer.createdAt.toISOString(),
  };
}

router.get("/customers", requireAuth, async (req: any, res): Promise<void> => {
  const { search, type, assignedTo } = req.query;
  const conditions: any[] = [];

  // Sales employees only see their customers
  if (req.currentUser.role === "sales_employee") {
    conditions.push(eq(customersTable.assignedToId, req.currentUser.id));
  } else if (assignedTo) {
    conditions.push(eq(customersTable.assignedToId, parseInt(String(assignedTo), 10)));
  }

  if (search) conditions.push(ilike(customersTable.name, `%${search}%`));
  if (type) conditions.push(eq(customersTable.type, String(type)));

  const rows = conditions.length > 0
    ? await db.select().from(customersTable).where(and(...conditions)).orderBy(customersTable.createdAt)
    : await db.select().from(customersTable).orderBy(customersTable.createdAt);

  const result = await Promise.all(rows.map(formatCustomer));
  res.json(result);
});

router.post("/customers", requireAuth, async (req: any, res): Promise<void> => {
  const { name, type, phone, email, address, city, contactPerson, assignedToId, status } = req.body;
  if (!name || !type) { res.status(400).json({ error: "name and type required" }); return; }
  const [customer] = await db.insert(customersTable).values({
    name, type, phone, email, address, city, contactPerson,
    assignedToId: assignedToId ?? null,
    status: status ?? "active",
  }).returning();
  res.status(201).json(await formatCustomer(customer));
});

router.get("/customers/:id", requireAuth, async (req: any, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, id));
  if (!customer) { res.status(404).json({ error: "Customer not found" }); return; }
  res.json(await formatCustomer(customer));
});

router.patch("/customers/:id", requireAuth, async (req: any, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { name, type, phone, email, address, city, contactPerson, assignedToId, status } = req.body;
  const updateData: Record<string, unknown> = {};
  if (name !== undefined) updateData.name = name;
  if (type !== undefined) updateData.type = type;
  if (phone !== undefined) updateData.phone = phone;
  if (email !== undefined) updateData.email = email;
  if (address !== undefined) updateData.address = address;
  if (city !== undefined) updateData.city = city;
  if (contactPerson !== undefined) updateData.contactPerson = contactPerson;
  if (assignedToId !== undefined) updateData.assignedToId = assignedToId;
  if (status !== undefined) updateData.status = status;
  const [customer] = await db.update(customersTable).set(updateData).where(eq(customersTable.id, id)).returning();
  if (!customer) { res.status(404).json({ error: "Customer not found" }); return; }
  res.json(await formatCustomer(customer));
});

router.delete("/customers/:id", requireAuth, async (req: any, res): Promise<void> => {
  if (req.currentUser.role === "sales_employee") { res.status(403).json({ error: "Forbidden" }); return; }
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [customer] = await db.delete(customersTable).where(eq(customersTable.id, id)).returning();
  if (!customer) { res.status(404).json({ error: "Customer not found" }); return; }
  res.sendStatus(204);
});

export default router;
