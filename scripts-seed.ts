import { db, usersTable, customersTable, productsTable, ordersTable, orderItemsTable, inventoryTransactionsTable } from "@workspace/db";
import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "crm_salt_2024").digest("hex");
}

function generateOrderNumber(): string {
  return `ORD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;
}

async function seed() {
  console.log("🌱 Seeding database...");

  // ─── Users ────────────────────────────────────────────────────────────────
  console.log("  → Users...");
  const [admin] = await db.insert(usersTable).values({
    username: "admin",
    passwordHash: hashPassword("admin123"),
    fullName: "Super Admin",
    email: "admin@kiyim.uz",
    role: "admin",
    isActive: true,
  }).returning();

  const [manager] = await db.insert(usersTable).values({
    username: "manager",
    passwordHash: hashPassword("manager123"),
    fullName: "Sardor Toshmatov",
    email: "sardor@kiyim.uz",
    role: "sales_manager",
    isActive: true,
  }).returning();

  const [employee] = await db.insert(usersTable).values({
    username: "employee",
    passwordHash: hashPassword("employee123"),
    fullName: "Dilnoza Yusupova",
    email: "dilnoza@kiyim.uz",
    role: "sales_employee",
    isActive: true,
  }).returning();

  // ─── Products ─────────────────────────────────────────────────────────────
  console.log("  → Products...");
  const productData = [
    { name: "Erkaklar Klassik Ko'ylak", sku: "SHT-M-001", category: "shirt", brand: "Lacoste", color: "Oq", size: "M", stockQuantity: 45, costPrice: "85000", salePrice: "120000" },
    { name: "Ayollar Yozgi Ko'ylak", sku: "SHT-W-002", category: "shirt", brand: "Zara", color: "Ko'k", size: "S", stockQuantity: 30, costPrice: "70000", salePrice: "99000" },
    { name: "Erkaklar Futbolka Premium", sku: "TSH-M-003", category: "tshirt", brand: "Nike", color: "Qora", size: "L", stockQuantity: 120, costPrice: "45000", salePrice: "65000" },
    { name: "Ayollar Futbolka Sport", sku: "TSH-W-004", category: "tshirt", brand: "Adidas", color: "Pushti", size: "M", stockQuantity: 80, costPrice: "40000", salePrice: "58000" },
    { name: "Erkaklar Jinsi Shim", sku: "PNT-M-005", category: "pants", brand: "Levi's", color: "Ko'k", size: "32", stockQuantity: 60, costPrice: "130000", salePrice: "185000" },
    { name: "Ayollar Klassik Shim", sku: "PNT-W-006", category: "pants", brand: "H&M", color: "Qora", size: "28", stockQuantity: 40, costQuantity: 0, costPrice: "110000", salePrice: "155000" },
    { name: "Erkaklar Kuz Kurtka", sku: "JCK-M-007", category: "jacket", brand: "Zara Man", color: "Jigarrang", size: "XL", stockQuantity: 25, costPrice: "280000", salePrice: "420000" },
    { name: "Ayollar Yengil Kurtka", sku: "JCK-W-008", category: "jacket", brand: "Mango", color: "Kulrang", size: "L", stockQuantity: 18, costPrice: "250000", salePrice: "370000" },
    { name: "Unisex Hoodie Fleece", sku: "HDI-U-009", category: "hoodie", brand: "Puma", color: "Qoʻngʻir", size: "L", stockQuantity: 55, costPrice: "150000", salePrice: "220000" },
    { name: "Erkaklar Sport Hoodie", sku: "HDI-M-010", category: "hoodie", brand: "Under Armour", color: "Qora", size: "XL", stockQuantity: 35, costPrice: "170000", salePrice: "250000" },
    { name: "Erkaklar Teri Oyoqkiyim", sku: "SHO-M-011", category: "footwear", brand: "Clarks", color: "Jigarrang", size: "42", stockQuantity: 20, costPrice: "320000", salePrice: "480000" },
    { name: "Ayollar Baland Poshnali", sku: "SHO-W-012", category: "footwear", brand: "Aldo", color: "Qora", size: "38", stockQuantity: 15, costPrice: "280000", salePrice: "420000" },
    { name: "Sport Krossovka Erkak", sku: "SNK-M-013", category: "footwear", brand: "Nike Air", color: "Oq", size: "43", stockQuantity: 50, costPrice: "380000", salePrice: "560000" },
    { name: "Charm Kamar", sku: "ACC-U-014", category: "accessories", brand: "Fossil", color: "Jigarrang", size: "One Size", stockQuantity: 70, costPrice: "55000", salePrice: "85000" },
    { name: "Ip Galstuk", sku: "ACC-M-015", category: "accessories", brand: "Hugo Boss", color: "Ko'k", size: "One Size", stockQuantity: 45, costPrice: "65000", salePrice: "95000" },
    { name: "Ayollar Sumkasi Mini", sku: "ACC-W-016", category: "accessories", brand: "Guess", color: "Beige", size: "One Size", stockQuantity: 22, costPrice: "220000", salePrice: "340000" },
    { name: "Erkaklar Qishki Shim", sku: "PNT-M-017", category: "pants", brand: "Pull&Bear", color: "Qoʻngʻir", size: "34", stockQuantity: 38, costPrice: "140000", salePrice: "200000" },
    { name: "Qishki Jaket Paxta", sku: "JCK-U-018", category: "jacket", brand: "North Face", color: "Yashil", size: "L", stockQuantity: 8, costPrice: "450000", salePrice: "680000" },
    { name: "Ayollar Yoga Legging", sku: "PNT-W-019", category: "pants", brand: "Lululemon", color: "Qora", size: "S", stockQuantity: 65, costPrice: "120000", salePrice: "180000" },
    { name: "Erkaklar Polo Ko'ylak", sku: "SHT-M-020", category: "shirt", brand: "Ralph Lauren", color: "Yashil", size: "M", stockQuantity: 42, costPrice: "160000", salePrice: "240000" },
  ];

  // Remove invalid field (costQuantity was a typo)
  const cleanProducts = productData.map(({ ...p }: any) => {
    delete p.costQuantity;
    return p;
  });

  const insertedProducts = await db.insert(productsTable).values(cleanProducts).returning();

  // ─── Customers ────────────────────────────────────────────────────────────
  console.log("  → Customers...");
  const customerData = [
    { name: "Toshkent Boutique MChJ", type: "boutique", phone: "+998901234567", city: "Toshkent", contactPerson: "Aziz Karimov", assignedToId: employee.id, status: "active" },
    { name: "Samarqand Fashion Store", type: "store", phone: "+998902345678", city: "Samarqand", contactPerson: "Barno Xolmatova", assignedToId: manager.id, status: "active" },
    { name: "Namangan Supermarket", type: "supermarket", phone: "+998903456789", city: "Namangan", contactPerson: "Jasur Mirzayev", assignedToId: employee.id, status: "active" },
    { name: "Buxoro Distributer", type: "distributor", phone: "+998904567890", city: "Buxoro", contactPerson: "Malika Tursunova", assignedToId: manager.id, status: "active" },
    { name: "Andijon Mall Savdo", type: "mall", phone: "+998905678901", city: "Andijon", contactPerson: "Sherzod Qodirov", assignedToId: employee.id, status: "active" },
    { name: "Farg'ona Style House", type: "boutique", phone: "+998906789012", city: "Farg'ona", contactPerson: "Nodira Yusupova", assignedToId: manager.id, status: "active" },
    { name: "Qarshi Kiyim Market", type: "store", phone: "+998907890123", city: "Qarshi", contactPerson: "Behruz Sobirov", assignedToId: employee.id, status: "active" },
    { name: "Nukus Premium Boutique", type: "boutique", phone: "+998908901234", city: "Nukus", contactPerson: "Gulnora Bekova", assignedToId: manager.id, status: "active" },
    { name: "Jizzax Textile Savdo", type: "distributor", phone: "+998909012345", city: "Jizzax", contactPerson: "Ulugbek Nazarov", assignedToId: employee.id, status: "active" },
    { name: "Termiz Fashion Center", type: "mall", phone: "+998900123456", city: "Termiz", contactPerson: "Shahlo Raimova", assignedToId: manager.id, status: "active" },
    { name: "Next Style Toshkent", type: "store", phone: "+998991234567", city: "Toshkent", contactPerson: "Kamol Hasanov", assignedToId: employee.id, status: "active" },
    { name: "Silk Road Fashion", type: "boutique", phone: "+998992345678", city: "Samarqand", contactPerson: "Zulfiya Normatova", assignedToId: manager.id, status: "active" },
    { name: "Eron Bozor Distributer", type: "distributor", phone: "+998993456789", city: "Toshkent", contactPerson: "Alisher Qosimov", assignedToId: employee.id, status: "inactive" },
    { name: "Mega Planet Mall", type: "mall", phone: "+998994567890", city: "Toshkent", contactPerson: "Feruza Abdullayeva", assignedToId: manager.id, status: "active" },
    { name: "Euro Brand Shop", type: "store", phone: "+998995678901", city: "Andijon", contactPerson: "Otabek Rahimov", assignedToId: employee.id, status: "active" },
  ];

  const insertedCustomers = await db.insert(customersTable).values(customerData).returning();

  // ─── Orders ───────────────────────────────────────────────────────────────
  console.log("  → Orders...");
  const paymentStatuses = ["pending", "partial", "paid", "overdue"] as const;
  const deliveryStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;

  for (let i = 0; i < 20; i++) {
    const customer = insertedCustomers[i % insertedCustomers.length];
    const assignedUser = i % 2 === 0 ? employee : manager;
    const payStatus = paymentStatuses[i % paymentStatuses.length];
    const delStatus = deliveryStatuses[i % deliveryStatuses.length];

    const numItems = Math.floor(Math.random() * 3) + 1;
    const items: { productId: number; quantity: number; unitPrice: number; totalPrice: number }[] = [];
    let total = 0;

    for (let j = 0; j < numItems; j++) {
      const product = insertedProducts[(i + j) % insertedProducts.length];
      const qty = Math.floor(Math.random() * 5) + 1;
      const price = parseFloat(String(product.salePrice));
      const itemTotal = qty * price;
      items.push({ productId: product.id, quantity: qty, unitPrice: price, totalPrice: itemTotal });
      total += itemTotal;
    }

    const [order] = await db.insert(ordersTable).values({
      orderNumber: generateOrderNumber(),
      customerId: customer.id,
      totalAmount: total.toFixed(2),
      paymentStatus: payStatus,
      deliveryStatus: delStatus,
      assignedToId: assignedUser.id,
      notes: `Demo buyurtma #${i + 1}`,
    }).returning();

    await db.insert(orderItemsTable).values(
      items.map(item => ({ orderId: order.id, ...item, unitPrice: item.unitPrice.toFixed(2), totalPrice: item.totalPrice.toFixed(2) }))
    );

    // Update product stock
    for (const item of items) {
      await db.execute(
        `UPDATE products SET stock_quantity = GREATEST(0, stock_quantity - ${item.quantity}) WHERE id = ${item.productId}`
      );
    }
  }

  // ─── Inventory transactions ───────────────────────────────────────────────
  console.log("  → Inventory transactions...");
  const txData = insertedProducts.slice(0, 8).map((p, i) => ({
    productId: p.id,
    type: i % 3 === 0 ? "out" : "in" as const,
    quantity: (i + 1) * 10,
    reason: i % 3 === 0 ? "Savdo uchun chiqim" : "Yangi partiya keldi",
    createdById: admin.id,
  }));

  await db.insert(inventoryTransactionsTable).values(txData);

  console.log("\n✅ Seed muvaffaqiyatli yakunlandi!");
  console.log("─────────────────────────────────────────");
  console.log("Demo kirish ma'lumotlari:");
  console.log("  Admin:    admin / admin123");
  console.log("  Manager:  manager / manager123");
  console.log("  Employee: employee / employee123");
  console.log("─────────────────────────────────────────");

  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed xatosi:", err);
  process.exit(1);
});
