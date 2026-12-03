---
trigger: always_on
---

## What is OrderGo?

OrderGo is a modern restaurant management platform built with Next.js 16, Convex, and TypeScript. It provides comprehensive restaurant operations including:

- **Admin Dashboard** (`/manage`) - for restaurant staff to manage orders, menus, tables, analytics, and operations
- **QR Menu Experience** (`/qr`) - customer-facing ordering interface accessible via QR codes at tables
- **Real-time Features** - Live order tracking, kitchen display, analytics dashboard
- **Multi-role System** - Super admin, owner, manager, cashier, waiter, kitchen and cleaner roles
- **Complete Management** - Menu management, table management, staff management, billing reports

The application enables real-time restaurant operations with Convex providing the backend, Better Auth handling authentication, and a modern UI built with Tailwind CSS and shadcn/ui components.

## Development Commands

### Essential Commands
```bash
pnpm dev              # Start Next.js dev server with Turbopack + Convex
pnpm build            # Production build
pnpm start            # Serve production build
pnpm lint             # Run ESLint
```

**IMPORTANT**: Always use `pnpm` (not `npm` or `yarn`) for all package management operations.

## High-Level Architecture

### Two-Interface System
1. **Admin Dashboard** (`/manage/[restaurantId]/...`)
   - Protected routes requiring authentication
   - Restaurant-specific operations via dynamic `restaurantId` segments
   - Real-time order management, menu editing, staff management

2. **QR Menu** (`/qr/[restaurantId]/[tableId]`)
   - Public customer-facing ordering interface
   - Accessed via QR codes at restaurant tables
   - No authentication required for placing orders

### Backend (Convex)
- Real-time database with queries/mutations/actions in `convex/functions/`
- File-based routing: `convex/functions/restaurants.ts` → `api.functions.restaurants.functionName`
- Schema defined in `convex/schema.ts` with 6 main collections
- Auto-generated API and types in `convex/_generated/` (never edit manually)
- Permission system enforced at function level
- File storage for menu item images and restaurant logos
- Real-time subscriptions for live updates

### Authentication & Authorization
- **Better Auth** integration with Google OAuth + email
- Auth client: `src/lib/auth/auth-client.ts`
- Auth server helpers: `src/lib/auth/auth-server.ts`
- Auth route handler: `src/app/api/auth/[...all]/route.ts`
- ConvexBetterAuthProvider bridges auth with Convex
- Session management via cookies
- Protected routes use server-side auth checks

### Permission System (Role Hierarchy)

```
super admin (dev)
  owner                 owns one or more shops (restaurants.ownerEmail)
    shop
      manager           runs one shop
        cashier / waiter / kitchen / cleaner
```

| Role | Scope | Can do |
| --- | --- | --- |
| Super admin | everything | create/edit/delete shops, assign owners; hardcoded in `super-admin.ts` |
| Owner | every shop whose `ownerEmail` matches | everything in those shops; the only role (besides super admin) that adds/edits/removes managers |
| Manager | one shop (staff row, role `manager`) | dashboard, analytics, menu, tables/QR codes, settings, all order actions, billing, cleaning; manages non-manager staff |
| Cashier | one shop | billing: mark paid / undo paid |
| Waiter | one shop | waiter order board: accept, serve, complete, cancel |
| Kitchen | one shop | kitchen display: preparing -> ready |
| Cleaner | one shop | cleaning board: mark tables clean / flag for cleaning |

The rules live in **`convex/lib/roles.ts`**, shared by Convex and the UI:
- `can(role, capability)` - capability map (dashboard, orders, kitchen, billing, cleaning, menu, tables, staff, settings)
- `canManageRole(actor, target)` - managers cannot manage managers
- `canSetOrderStatus(role, status)` - which order statuses each role may set
- `homePage(role)` / `PAGE_CAPABILITY` - landing page per role and route guard map

**Critical**: Permission checks happen in Convex functions. Use helpers from `convex/functions/permissions.ts`:
- `getAccessRole(ctx, email, restaurantId)` - resolves super_admin > owner > staff role (inactive staff get no access)
- `requireShopMember(ctx, restaurantId)` - any role in the shop
- `requireCapability(ctx, restaurantId, ...caps)` - caller needs one of the capabilities
- `requireCanManageRole(ctx, restaurantId, targetRole)` - staff management
- `requireSuperAdmin(ctx)`

In the UI, `useShopRole(restaurantId)` returns the caller's role, and `RoleGate` (in `manage/[restaurantId]/layout.tsx`) redirects each role to its home page when it opens a page it cannot use.

Paying an order (`markOrderPaid` or status `paid`) flags its table `needs_cleaning` for the cleaner board.

### Cafe features

On top of roles, each cafe has **features** a super admin ticks (`convex/lib/features.ts`): offers, promo banners, food photos, QR ordering & order board, kitchen, billing, GST, dashboard, expenses, staff management, table cleaning. The menu, tables/QR codes and settings are always included.

- Access is `canInShop(role, features, capability)`: the role allows it **and** the cafe has the feature. `requireCapability` enforces this; use `requireFeature` for actions beyond role capabilities (offers, expenses).
- Staff roles need Staff management plus their own feature (waiter -> orders, kitchen -> kitchen, cashier -> billing, cleaner -> cleaning); otherwise they get no access.
- Features depend on each other (`requires`); `withRequirements` / `toggleFeature` keep a set consistent.
- `featuresOf(restaurant)` reads saved features, or maps cafes saved before features from their old `plan`.
- Prices live in the `pricing` table, edited by super admins (`functions/pricing.ts`); defaults in `DEFAULT_PRICING`.

Legacy staff rows (`admin`, `staff` + `subrole`) are read as manager / subrole (waiter if none) until `npx convex run functions/manage/migrations:migrateStaffRoles` rewrites them.

## Key Development Patterns

### Convex Functions (New Syntax)
Always use the new Convex function syntax with validators:

```typescript
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const getRestaurant = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.object({ name: v.string(), address: v.string() }),
  handler: async (ctx, args) => {
    const restaurant = await ctx.db.get(args.restaurantId);
    if (!restaurant) throw new Error("Restaurant not found");
    return restaurant;
  },
});

export const updateRestaurant = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    name: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.restaurantId); // Permission check
    await ctx.db.patch(args.restaurantId, { name: args.name });
    return null;
  },
});
```

## Component Organization
- **Shared components**: `src/components/` (used across multiple routes)
- **Route-specific components**: `src/app/[route]/components/` (e.g., `src/app/manage/[restaurantId]/orders/components/`)
- **shadcn/ui primitives**: `src/components/ui/` (generated, avoid manual edits unless necessary)
- **UI preferences**: Never use emojis or gradients; always use icons (from Lucide React)
- **Theme support**: Dark/light mode via next-themes
- **Responsive design**: Mobile-first approach with Tailwind breakpoints
- **Error boundaries**: Wrap components for better error handling
- **Loading states**: Use Suspense boundaries and loading components

### Client Components
Client components using Convex hooks must include `"use client"` directive:

```typescript
"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

export function OrderList({ restaurantId }) {
  const orders = useQuery(api.functions.orders.list, { restaurantId });
  // ...
}
```

### Type-Safe IDs
Use `Id<"tableName">` from `convex/_generated/dataModel` for type-safe document IDs:

```typescript
import { Id } from "@/convex/_generated/dataModel";

function processOrder(orderId: Id<"orders">) {
  // Type-safe ID handling
}
```

## Database Schema Overview

Key collections (see `convex/schema.ts` for full details):

- **restaurants**: Restaurant metadata (name, address, phone, currency, logo, GST settings, ownerEmail/ownerName)
- **staff**: Staff members with email, role (manager/cashier/waiter/kitchen/cleaner), isActive flag (inactive = no access)
- **menuCategories**: Menu categories with ordering per restaurant
- **menuItems**: Menu items with price, description, type (veg/non-veg), availability, image storage
- **tables**: Restaurant tables with number, label, status (active/inactive), cleaningStatus (clean/needs_cleaning)
- **orders**: Orders with 7-state workflow, timestamps for each transition, order numbers, customer info

All collections have appropriate indexes for efficient querying:
- `by_email` on staff for quick user lookup
- `by_restaurant` on most collections for restaurant-scoped queries
- `by_table` on orders for table-specific order lists
- `by_restaurant_created` on orders for analytics and reporting

## Critical Files Reference

| File                                                          | Purpose                                     |
| ------------------------------------------------------------- | ------------------------------------------- |
| `convex/schema.ts`                                            | Database schema definitions                 |
| `convex/functions/permissions.ts`                             | Role-based access control helpers           |
| `convex/auth.config.ts`                                       | Better Auth configuration                   |
| `src/lib/auth/auth-client.ts`                                 | Client-side auth utilities                  |
| `src/lib/auth/auth-server.ts`                                 | Server-side auth utilities                  |
| `src/app/ConvexClientProvider.tsx`                            | Convex + Auth provider wrapper              |
| `convex/_generated/*`                                         | Auto-generated (NEVER EDIT)                 |
| `AGENTS.md`                                                   | Detailed architecture documentation         |
| `convex/lib/roles.ts`                                         | Role capabilities shared by Convex and UI   |
| `docs/convex-rules.md`                                        | Convex development best practices           |
| `docs/deployment.md`                                          | Production setup and environment variables  |
| `src/app/(landing)/page.tsx`                                  | Public landing page                         |
| `src/app/qr/[restaurantId]/[tableId]/QRMenuClient.tsx`        | Customer ordering interface                 |
| `src/app/manage/[restaurantId]/(home-ops)/dashboard/DashboardClient.tsx` | Admin dashboard with analytics |
| `convex/functions/analytics.ts`                               | Analytics calculations for reports          |

## Environment Configuration

Required environment variables:
- **Client**: `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CONVEX_SITE_URL`
- **Convex** (`convex.env`): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SITE_URL`
- **Local** (`.env.local`): Never commit secrets

### Development Setup
1. Clone repository
2. Install dependencies: `pnpm install`
3. Set up Convex: `npx convex dev`
4. Seed database: `pnpm seed`
5. Start development: `pnpm dev`

### File Uploads
- Images stored in Convex storage
- Use `api.functions.storage.generateUploadUrl` to get upload URL
- Store returned `storageId` in document references
- Retrieve public URLs with `ctx.storage.getUrl(storageId)`

## Order Status Workflow

Orders progress through these states:
1. `pending` - Customer placed order
2. `preparing` - Kitchen is preparing
3. `ready` - Order ready for serving
4. `served` - Delivered to customer
5. `paid` - Payment received
6. `completed` - Order finalized
7. `cancelled` - Order cancelled (exit state)

Each transition stores a timestamp (`startedAt`, `preparingAt`, `readyAt`, `servedAt`, `paidAt`).

## Key Features Implementation

### QR Code Ordering Flow
1. Customer scans QR code at table
2. Opens `/qr/[restaurantId]/[tableId]`
3. Browse menu by categories, search items
4. Add items to cart with quantities
5. Place order with optional customer name
6. Receive order confirmation with tracking
7. Kitchen staff see real-time order updates

### Dashboard Analytics
- Real-time order counts and revenue
- Daily/weekly/monthly trends
- Top selling items analysis
- Table performance metrics
- Average order value tracking

### Menu Management
- Category-based organization
- Image upload for menu items
- Veg/non-veg indicators
- Availability toggle
- Price management
- Bulk operations support

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
