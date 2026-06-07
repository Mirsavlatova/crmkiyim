import { Router, type IRouter } from "express";
import { eq, sql, and, gte, lte } from "drizzle-orm";
import { db, ordersTable, customersTable, productsTable, orderItemsTable, usersTable } from "@workspace/db";
import { requireAuth } from "./auth";

const router: IRouter = Router();
const LOW_STOCK_THRESHOLD = 10;

router.get("/reports/sales", requireAuth, async (req: any, res): Promise<void> => {
  const { from, to } = req.query;
  const conditions: any[] = [];
  if (from) conditions.push(gte(ordersTable.createdAt, new Date(String(from))));
  if (to) conditions.push(lte(ordersTable.createdAt, new Date(String(to))));

  const [totals] = conditions.length > 0
    ? await db.select({
        totalRevenue: sql<number>`coalesce(sum(${ordersTable.totalAmount}::numeric), 0)`,
        totalOrders: sql<number>`count(*)::int`,
        avgOrderValue: sql<number>`coalesce(avg(${ordersTable.totalAmount}::numeric), 0)`,
      }).from(ordersTable).where(and(...conditions))
    : await db.select({
        totalRevenue: sql<number>`coalesce(sum(${ordersTable.totalAmount}::numeric), 0)`,
        totalOrders: sql<number>`count(*)::int`,
        avgOrderValue: sql<number>`coalesce(avg(${ordersTable.totalAmount}::numeric), 0)`,
      }).from(ordersTable);

  const byMonthResult = await db.execute(sql`
    SELECT 
      TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YY') as month,
      COALESCE(SUM(total_amount::numeric), 0) as revenue,
      COUNT(*)::int as orders
    FROM orders
    WHERE created_at >= NOW() - INTERVAL '12 months'
    GROUP BY DATE_TRUNC('month', created_at)
    ORDER BY DATE_TRUNC('month', created_at)
  `);

  const byStatusResult = await db.execute(sql`
    SELECT 
      payment_status as category,
      COUNT(*)::int as count,
      COALESCE(SUM(total_amount::numeric), 0) as revenue
    FROM orders
    GROUP BY payment_status
  `);
  const totalRev = (byStatusResult.rows as any[]).reduce((s, r) => s + parseFloat(r.revenue), 0);

  res.json({
    totalRevenue: parseFloat(String(totals?.totalRevenue ?? 0)),
    totalOrders: totals?.totalOrders ?? 0,
    avgOrderValue: parseFloat(String(totals?.avgOrderValue ?? 0)),
    byMonth: (byMonthResult.rows as any[]).map(r => ({
      month: r.month,
      revenue: parseFloat(r.revenue),
      orders: parseInt(r.orders),
    })),
    byStatus: (byStatusResult.rows as any[]).map(r => ({
      category: r.category,
      count: parseInt(r.count),
      revenue: parseFloat(r.revenue),
      percentage: totalRev > 0 ? Math.round((parseFloat(r.revenue) / totalRev) * 1000) / 10 : 0,
    })),
  });
});

router.get("/reports/inventory", requireAuth, async (_req, res): Promise<void> => {
  const [totals] = await db.select({
    totalProducts: sql<number>`count(*)::int`,
    totalStockValue: sql<number>`coalesce(sum(stock_quantity * cost_price::numeric), 0)`,
    lowStockItems: sql<number>`count(case when stock_quantity <= ${LOW_STOCK_THRESHOLD} and status = 'active' then 1 end)::int`,
    outOfStockItems: sql<number>`count(case when stock_quantity = 0 then 1 end)::int`,
  }).from(productsTable);

  const byCategory = await db.execute(sql`
    SELECT 
      category,
      COUNT(*)::int as count,
      COALESCE(SUM(stock_quantity * cost_price::numeric), 0) as revenue
    FROM products
    GROUP BY category
    ORDER BY revenue DESC
  `);
  const totalVal = (byCategory.rows as any[]).reduce((s, r) => s + parseFloat(r.revenue), 0);

  res.json({
    totalProducts: totals?.totalProducts ?? 0,
    totalStockValue: parseFloat(String(totals?.totalStockValue ?? 0)),
    lowStockItems: totals?.lowStockItems ?? 0,
    outOfStockItems: totals?.outOfStockItems ?? 0,
    byCategory: (byCategory.rows as any[]).map(r => ({
      category: r.category,
      count: parseInt(r.count),
      revenue: parseFloat(r.revenue),
      percentage: totalVal > 0 ? Math.round((parseFloat(r.revenue) / totalVal) * 1000) / 10 : 0,
    })),
  });
});

router.get("/reports/customers", requireAuth, async (_req, res): Promise<void> => {
  const [totals] = await db.select({
    totalCustomers: sql<number>`count(*)::int`,
    activeCustomers: sql<number>`count(case when status = 'active' then 1 end)::int`,
    newThisMonth: sql<number>`count(case when created_at >= DATE_TRUNC('month', NOW()) then 1 end)::int`,
  }).from(customersTable);

  // Top customers by spending
  const topCustomersResult = await db.execute(sql`
    SELECT c.id, c.name, c.type, c.phone, c.email, c.address, c.city, c.contact_person, c.assigned_to_id, c.status, c.created_at,
      COUNT(o.id)::int as total_orders,
      COALESCE(SUM(o.total_amount::numeric), 0) as total_spent
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id
    GROUP BY c.id, c.name, c.type, c.phone, c.email, c.address, c.city, c.contact_person, c.assigned_to_id, c.status, c.created_at
    ORDER BY total_spent DESC
    LIMIT 10
  `);

  const byType = await db.execute(sql`
    SELECT type as category, COUNT(*)::int as count, 0 as revenue
    FROM customers
    GROUP BY type
    ORDER BY count DESC
  `);
  const total = (byType.rows as any[]).reduce((s, r) => s + parseInt(r.count), 0);

  res.json({
    totalCustomers: totals?.totalCustomers ?? 0,
    activeCustomers: totals?.activeCustomers ?? 0,
    newThisMonth: totals?.newThisMonth ?? 0,
    topCustomers: await Promise.all((topCustomersResult.rows as any[]).map(async r => {
      let assignedToName: string | null = null;
      if (r.assigned_to_id) {
        const [u] = await db.select({ fullName: usersTable.fullName }).from(usersTable).where(eq(usersTable.id, r.assigned_to_id));
        assignedToName = u?.fullName ?? null;
      }
      return {
        id: r.id,
        name: r.name,
        type: r.type,
        phone: r.phone ?? null,
        email: r.email ?? null,
        address: r.address ?? null,
        city: r.city ?? null,
        contactPerson: r.contact_person ?? null,
        totalOrders: parseInt(r.total_orders),
        totalSpent: parseFloat(r.total_spent),
        assignedToId: r.assigned_to_id ?? null,
        assignedToName,
        status: r.status,
        createdAt: new Date(r.created_at).toISOString(),
      };
    })),
    byType: (byType.rows as any[]).map(r => ({
      category: r.category,
      count: parseInt(r.count),
      revenue: 0,
      percentage: total > 0 ? Math.round((parseInt(r.count) / total) * 1000) / 10 : 0,
    })),
  });
});

export default router;
