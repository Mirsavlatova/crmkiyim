# Kiyim-Kechak CRM — Lokalda Ishga Tushirish

## Kerakli dasturlar

| Dastur | Versiya | Yuklab olish |
|--------|---------|--------------|
| Node.js | 24+ | https://nodejs.org |
| pnpm | 9+ | `npm install -g pnpm` |
| PostgreSQL | 15+ | https://www.postgresql.org/download/ |

---

## 1-qadam: Arxivni ochish

```bash
tar -xzf kiyim-kechak-crm-final.tar.gz
cd crm-export
```

---

## 2-qadam: PostgreSQL bazasini yaratish

```bash
# PostgreSQL'ga kirish
psql -U postgres

# Baza yaratish
CREATE DATABASE kiyim_kechak_crm;
\q
```

---

## 3-qadam: `.env` fayl yaratish

Loyiha papkasida `.env` nomli fayl yarating:

```env
DATABASE_URL=postgresql://postgres:PAROLINGIZ@localhost:5432/kiyim_kechak_crm
SESSION_SECRET=kiyim_kechak_super_secret_key_2024
```

> ⚠️ `PAROLINGIZ` o'rniga PostgreSQL parolingizni yozing

---

## 4-qadam: Paketlarni o'rnatish

```bash
pnpm install
```

---

## 5-qadam: Bazani sozlash

```bash
# Jadvallarni yaratish (migration)
pnpm --filter @workspace/db run push
```

---

## 6-qadam: Demo ma'lumotlarni qo'shish (Seed)

```bash
# Demo foydalanuvchilar, mahsulotlar, mijozlar, buyurtmalar
pnpm --filter @workspace/scripts run seed
```

Seed muvaffaqiyatli tugagandan so'ng:
```
✅ Seed muvaffaqiyatli yakunlandi!
─────────────────────────────────────────
Demo kirish ma'lumotlari:
  Admin:    admin / admin123
  Manager:  manager / manager123
  Employee: employee / employee123
─────────────────────────────────────────
```

---

## 7-qadam: Ishga tushirish

**2 ta alohida terminal oching:**

### Terminal 1 — Backend API (port 8080)
```bash
pnpm --filter @workspace/api-server run dev
```

### Terminal 2 — Frontend (port 5173)
```bash
pnpm --filter @workspace/crm run dev
```

---

## 8-qadam: Brauzerda ochish

```
http://localhost:5173
```

---

## Demo Hisoblar

| Rol | Login | Parol | Huquqlar |
|-----|-------|-------|----------|
| Admin | `admin` | `admin123` | Hamma narsani ko'rish va boshqarish |
| Sales Manager | `manager` | `manager123` | Barcha mijozlar, buyurtmalar, hisobotlar |
| Sales Employee | `employee` | `employee123` | Faqat o'z mijozlari va buyurtmalari |

---

## AWS ga yuklash uchun

### Variant 1: EC2 + PM2

```bash
# EC2'da:
git clone yoki fayllarni yuklash
pnpm install
pnpm --filter @workspace/db run push
pnpm --filter @workspace/scripts run seed

# Backend ishga tushirish (PM2 bilan)
pnpm add -g pm2
pm2 start "pnpm --filter @workspace/api-server run start" --name crm-api

# Frontend build
pnpm --filter @workspace/crm run build
# dist/ papkasini Nginx orqali serve qiling
```

### Variant 2: Docker (tavsiya)

```dockerfile
# Har ikki service uchun Dockerfile yarating
# DATABASE_URL ni RDS ga o'zgartiring
```

### Muhim ENV o'zgaruvchilar (Production)

```env
DATABASE_URL=postgresql://user:pass@your-rds-endpoint:5432/kiyim_crm
SESSION_SECRET=JUDA_UZUN_VA_MURAKKAB_KALIT_MANA_BU_YERDA
NODE_ENV=production
PORT=8080
```

---

## Muammolar va yechimlar

### "Cannot find module @workspace/db"
```bash
pnpm install
pnpm run typecheck:libs
```

### "Database connection failed"
- `.env` faylidagi `DATABASE_URL` ni tekshiring
- PostgreSQL ishlab turganligini tekshiring: `pg_isready`

### Frontend port 5173 ishlamasa
```bash
# PORT ni o'zgartirish uchun:
VITE_PORT=3000 pnpm --filter @workspace/crm run dev
```

### Seed qayta ishga tushirilsa xato bersa
```bash
# Bazani tozalash va qayta seed qilish
psql -U postgres -d kiyim_kechak_crm -c "TRUNCATE users, customers, products, orders, order_items, inventory_transactions RESTART IDENTITY CASCADE;"
pnpm --filter @workspace/scripts run seed
```
