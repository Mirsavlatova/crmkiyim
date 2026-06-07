# Kiyim-Kechak Ulgurji Savdo CRM

Professional wholesale clothing CRM for managing customers, products, inventory, and orders with full role-based access control.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/crm run dev` — run the frontend (port 22444)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Demo Credentials

| Role | Username | Password |
|------|----------|----------|
| Administrator | admin | admin123 |
| Sales Manager | manager | manager123 |
| Sales Employee | employee | employee123 |

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + shadcn/ui + Tailwind CSS + Recharts + Framer Motion
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Auth: Custom JWT-like token (base64, stored in localStorage as `crm_token`)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth)
- `lib/db/src/schema/` — Drizzle ORM table definitions (users, customers, products, orders, inventory)
- `artifacts/api-server/src/routes/` — Express route handlers (auth, users, customers, products, orders, inventory, dashboard, reports)
- `artifacts/crm/src/` — React frontend (pages, components, AuthContext)
- `lib/api-client-react/src/generated/` — Generated React Query hooks (do not edit manually)
- `lib/api-zod/src/generated/` — Generated Zod validation schemas (do not edit manually)

## Architecture decisions

- RBAC is enforced on both frontend (sidebar filtering, page guards) and backend (role checks in route handlers)
- Auth uses a simple base64 token with userId:role:timestamp — not production-grade JWT but sufficient for demo
- Password hashing uses SHA-256 with a fixed salt — adequate for demo, use bcrypt in production
- Orders decrement product stock quantity on creation
- Dashboard endpoints use raw SQL aggregates for performance
- Frontend stores session in localStorage (crm_token + crm_user keys)

## Product

- **Dashboard** — KPI summary cards, monthly sales chart, top products bar chart, category breakdown pie, recent orders table
- **Customers** — CRUD with search/filter by type (boutique/store/supermarket/distributor/mall), role-scoped visibility
- **Products** — Full catalog with SKU, category, stock levels, cost/sale prices, low-stock warnings
- **Orders** — Create multi-item orders, update payment/delivery status, role-scoped visibility
- **Inventory** — Stock level overview, low-stock alerts, in/out/adjustment transaction recording
- **Reports** — Sales, inventory, and customer analytics with charts
- **Users** — Admin-only user management with role assignment

## RBAC

| Feature | Admin | Sales Manager | Sales Employee |
|---------|-------|---------------|----------------|
| Dashboard | Full | Full | Own data only |
| Customers | All | All | Assigned only |
| Products | CRUD | View | View |
| Orders | All | All | Own only |
| Inventory | Full | Full | View |
| Reports | Full | Full | - |
| Users | CRUD | - | - |

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After changing OpenAPI spec: run codegen before editing backend routes
- The `crm_token` localStorage key is read by `lib/api-client-react/src/custom-fetch.ts` — don't rename it
- Numeric DB fields come back as strings from pg; always `parseFloat(String(...))` when returning JSON
- RBAC is checked in every route handler — `req.currentUser` is set by `requireAuth` middleware

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
