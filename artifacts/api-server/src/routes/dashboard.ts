import { Router, type IRouter } from "express";
import { eq, sql, and, gte } from "drizzle-orm";
import { db, ordersTable, customersTable, productsTable, orderItemsTable, usersTable } from "@workspace/db";
import { requireAuth } from "./auth";

const router: IRouter = Router();

const LOW_STOCK_THRESHOLD = 10;

router.get("/dashboard/summary", requireAuth, async (_req, res): Promise<void> => {
  const [revenueResult] = await db.select({
    totalRevenue: sql<number>`coalesce(sum(${ordersTable.totalAmount}::numeric), 0)`,
    totalOrders: sql<number>`count(*)::int`,
  }).from(ordersTable);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [monthlyResult] = await db.select({
    monthlyRevenue: sql<number>`coalesce(sum(${ordersTable.totalAmount}::numeric), 0)`,
  }).from(ordersTable).where(gte(ordersTable.createdAt, monthStart));

  const [lastMonthResult] = await db.select({
    lastMonthRevenue: sql<number>`coalesce(sum(${ordersTable.totalAmount}::numeric), 0)`,
  }).from(ordersTable).where(
    and(gte(ordersTable.createdAt, lastMonthStart), sql`${ordersTable.createdAt} < ${monthStart}`)
  );

  const [activeCustomers] = await db.select({
    count: sql<number>`count(*)::int`,
  }).from(customersTable).where(eq(customersTable.status, "active"));

  const [activeOrders] = await db.select({
    count: sql<number>`count(*)::int`,
  }).from(ordersTable).where(sql`${ordersTable.deliveryStatus} NOT IN ('delivered', 'cancelled')`);

  const [pendingOrders] = await db.select({
    count: sql<number>`count(*)::int`,
  }).from(ordersTable).where(eq(ordersTable.paymentStatus, "pending"));

  const [totalProducts] = await db.select({
    count: sql<number>`count(*)::int`,
  }).from(productsTable).where(eq(productsTable.status, "active"));

  const [lowStockCount] = await db.select({
    count: sql<number>`count(*)::int`,
  }).from(productsTable).where(sql`${productsTable.stockQuantity} <= ${LOW_STOCK_THRESHOLD} AND ${productsTable.status} = 'active'`);

  const monthly = parseFloat(String(monthlyResult?.monthlyRevenue ?? 0));
  const lastMonthly = parseFloat(String(lastMonthResult?.lastMonthRevenue ?? 0));
  const growth = lastMonthly > 0 ? ((monthly - lastMonthly) / lastMonthly) * 100 : 0;

  res.json({
    totalRevenue: parseFloat(String(revenueResult?.totalRevenue ?? 0)),
    monthlyRevenue: monthly,
    revenueGrowth: Math.round(growth * 10) / 10,
    activeCustomers: activeCustomers?.count ?? 0,
    activeOrders: activeOrders?.count ?? 0,
    totalProducts: totalProducts?.count ?? 0,
    lowStockCount: lowStockCount?.count ?? 0,
    pendingOrders: pendingOrders?.count ?? 0,
    totalOrders: revenueResult?.totalOrders ?? 0,
  });
});

router.get("/dashboard/sales-chart", requireAuth, async (_req, res): Promise<void> => {
  const results = await db.execute(sql`
    SELECT 
      TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YY') as month,
      TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') as sort_key,
      COALESCE(SUM(total_amount::numeric), 0) as revenue,
      COUNT(*)::int as orders
    FROM orders
    WHERE created_at >= NOW() - INTERVAL '12 months'
    GROUP BY DATE_TRUNC('month', created_at)
    ORDER BY DATE_TRUNC('month', created_at)
  `);
  res.json((results.rows as any[]).map(r => ({
    month: r.month,
    revenue: parseFloat(r.revenue),
    orders: parseInt(r.orders),
  })));
});

router.get("/dashboard/top-products", requireAuth, async (_req, res): Promise<void> => {
  const results = await db.execute(sql`
    SELECT 
      p.id as product_id,
      p.name as product_name,
      p.category,
      COALESCE(SUM(oi.quantity), 0)::int as total_sold,
      COALESCE(SUM(oi.total_price::numeric), 0) as total_revenue
    FROM products p
    LEFT JOIN order_items oi ON oi.product_id = p.id
    GROUP BY p.id, p.name, p.category
    ORDER BY total_sold DESC
    LIMIT 10
  `);
  res.json((results.rows as any[]).map(r => ({
    productId: r.product_id,
    productName: r.product_name,
    category: r.category,
    totalSold: parseInt(r.total_sold),
    totalRevenue: parseFloat(r.total_revenue),
  })));
});

router.get("/dashboard/recent-orders", requireAuth, async (req: any, res): Promise<void> => {
  const conditions = req.currentUser.role === "sales_employee"
    ? [eq(ordersTable.assignedToId, req.currentUser.id)]
    : [];

  const rows = conditions.length > 0
    ? await db.select().from(ordersTable).where(and(...conditions)).orderBy(sql`${ordersTable.createdAt} desc`).limit(10)
    : await db.select().from(ordersTable).orderBy(sql`${ordersTable.createdAt} desc`).limit(10);

  const result = await Promise.all(rows.map(async (order) => {
    const [customer] = await db.select({ name: customersTable.name }).from(customersTable).where(eq(customersTable.id, order.customerId));
    let assignedToName: string | null = null;
    if (order.assignedToId) {
      const [u] = await db.select({ fullName: usersTable.fullName }).from(usersTable).where(eq(usersTable.id, order.assignedToId));
      assignedToName = u?.fullName ?? null;
    }
    const itemRows = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      customerName: customer?.name ?? "Unknown",
      items: itemRows.map(i => ({
        id: i.id,
        orderId: i.orderId,
        productId: i.productId,
        quantity: i.quantity,
        unitPrice: parseFloat(String(i.unitPrice)),
        totalPrice: parseFloat(String(i.totalPrice)),
      })),
      totalAmount: parseFloat(String(order.totalAmount)),
      paymentStatus: order.paymentStatus,
      deliveryStatus: order.deliveryStatus,
      assignedToId: order.assignedToId ?? null,
      assignedToName,
      notes: order.notes ?? null,
      createdAt: order.createdAt.toISOString(),
    };
  }));
  res.json(result);
});

router.get("/dashboard/category-breakdown", requireAuth, async (_req, res): Promise<void> => {
  const results = await db.execute(sql`
    SELECT 
      p.category,
      COUNT(oi.id)::int as count,
      COALESCE(SUM(oi.total_price::numeric), 0) as revenue
    FROM products p
    LEFT JOIN order_items oi ON oi.product_id = p.id
    GROUP BY p.category
    ORDER BY revenue DESC
  `);
  const rows = results.rows as any[];
  const totalRevenue = rows.reduce((sum, r) => sum + parseFloat(r.revenue), 0);
  res.json(rows.map(r => ({
    category: r.category,
    count: parseInt(r.count),
    revenue: parseFloat(r.revenue),
    percentage: totalRevenue > 0 ? Math.round((parseFloat(r.revenue) / totalRevenue) * 1000) / 10 : 0,
  })));
});

export default router;
