# Role System Flow Documentation

## Overview
The OrderGo application implements a hierarchical role-based access control system with multiple permission levels designed to manage restaurant operations efficiently. The system includes Super Admins, Restaurant Admins, Restaurant Staff with subroles, and public customer access.
   
## Role Hierarchy

### 1. Super Admin
- **Definition**: Hardcoded users with system-wide access
- **Current Super Admins**: 
  - `noelmcv7@gmail.com`
  - `muhammedbasilpv@gmail.com`
- **Permissions**: Full access to all restaurants and all operations
- **Special**: Bypasses all permission checks automatically

### 2. Restaurant Admin
- **Definition**: User assigned admin role for a specific restaurant
- **Scope**: Permissions limited to their assigned restaurant
- **Permissions**: Can manage staff, tables, menu, orders, billing, and all restaurant operations
- **Access**: Full dashboard access with analytics

### 3. Restaurant Staff
- **Definition**: User assigned staff role for a specific restaurant
- **Scope**: Permissions limited to their assigned restaurant
- **Base Permissions**: Can manage orders and menu items
- **Subroles**: 
  - **waiter**: Can manage orders and view customer information
  - **kitchen**: Can only update order statuses and see kitchen display
  - **cashier**: Can handle billing, mark orders as paid, access billing reports

### 4. Public Access
- **Definition**: Unauthenticated customers
- **Access**: Can view menu via QR codes and place orders
- **Limitations**: Cannot access any management features

## Implementation Details

### Core Permission Functions (`permissions.ts`)

```typescript
// Checks if user is a super admin
isSuperAdmin(email: string): boolean

// Gets user role for a restaurant (returns "admin" for super admins)
getStaffRole(ctx, email, restaurantId): "admin" | "staff" | null

// Requires admin access (super admins bypass)
requireAdmin(ctx, restaurantId): User

// Requires any staff access (super admins bypass)
requireStaff(ctx, restaurantId): User

// Get user's subrole (waiter/kitchen/cashier)
getStaffSubrole(ctx, email, restaurantId): "waiter" | "kitchen" | "cashier" | null

// Check if user has specific subrole
hasSubrole(ctx, email, restaurantId, subrole): boolean
```

### Permission Flow

1. **Authentication Check**
   - Every function first calls `getUser(ctx)` to authenticate
   - Returns null if user is not authenticated

2. **Super Admin Bypass**
   - `isSuperAdmin()` is called first in permission checks
   - Super admins automatically pass all permission checks
   - `getStaffRole()` returns "admin" for super admins regardless of restaurant

3. **Regular User Validation**
   - Queries the `staff` table with email and restaurantId
   - Validates user's role for the specific restaurant
   - Returns role or throws permission error

### Role Usage by Module

#### Staff Management (`staff.ts`)
- **myRole**: Returns user's role and subrole for a restaurant
- **add/remove/list**: Requires admin role
- **updateSubrole**: Requires admin role (assign waiter/kitchen/cashier)
- **toggleActive**: Requires admin role (deactivate staff accounts)
- Super admins can manage staff in any restaurant

#### Restaurant Management (`restaurants.ts`)
- **create/update/delete**: Super admin only
- **updateSettings**: Restaurant admin only (name, address, GST settings)
- **list**: Shows all restaurants for super admins, user's restaurants for staff
- **get**: Public access (for QR codes)

#### Table Management (`tables.ts`)
- **create**: Requires admin role
- **update/delete**: Requires admin role
- **list**: No permission check (for QR code access)
- **get**: No permission check

#### Menu Management (`menu.ts`)
- **createCategory/createItem/updateItem/deleteItem**: Requires staff role
- **updateAvailability**: Requires staff role
- **listCategories/listItems/getFullMenu**: Public access
- All staff members can manage menu items

#### Order Management (`orders.ts`)
- **create**: Public access (for customers)
- **list/updateStatus**: Requires staff role
- **listCompleted**: Requires staff role (for billing)
- Kitchen staff can only update status
- Cashier can mark as paid

#### Analytics (`analytics.ts`)
- **getAnalytics**: Requires staff role
- **getRevenueReports**: Requires admin or cashier subrole
- **getPerformanceMetrics**: Requires admin role

#### Storage (`storage.ts`)
- **generateUploadUrl**: Requires staff role
- **deleteFile**: Requires admin role or file owner

#### QR Code Generation
- **generateQRCode**: Requires admin role
- **listQRCode**: Requires staff role
- **downloadQRCode**: Requires staff role

## Permission Matrix

| Operation | Super Admin | Restaurant Admin | Staff - Waiter | Staff - Kitchen | Staff - Cashier | Public |
|-----------|-------------|------------------|----------------|-----------------|-----------------|---------|
| **Restaurant Management** |||||||
| Create Restaurant | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Update Restaurant | ✅ | Settings only | ❌ | ❌ | ❌ | ❌ |
| Delete Restaurant | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| List All Restaurants | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Staff Management** |||||||
| Add Staff | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Remove Staff | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Update Subrole | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Toggle Active | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Table Management** |||||||
| Create Table | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Update Table | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Delete Table | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| List Tables | ✅ | ✅ | ✅ | ✅ | ✅ | ✅* |
| **Menu Management** |||||||
| Create Menu Item | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Update Menu Item | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Delete Menu Item | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Update Availability | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Order Management** |||||||
| Create Order | ✅ | ✅ | ✅ | ✅ | ✅ | ✅** |
| List Orders | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Update Status | ✅ | ✅ | ✅ | ✅*** | ✅ | ❌ |
| Mark as Paid | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| View Completed | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| **Analytics & Reports** |||||||
| View Dashboard | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Revenue Reports | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| Performance Metrics | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **QR Codes** |||||||
| Generate QR | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Download QR | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **File Storage** |||||||
| Upload Files | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Delete Files | ✅ | ✅ | Owner only | Owner only | Owner only | ❌ |

*Table listing is open for QR code functionality
**Order creation is public for customers
***Kitchen staff can only update to preparing/ready/served

## Key Implementation Notes

1. **Super Admin Power**: Super admins are treated as admins in every restaurant through the `getStaffRole()` function
2. **Restaurant Isolation**: Regular users are isolated to their assigned restaurant
3. **Subrole-Based UI**: The frontend shows different interfaces based on subroles (kitchen view, cashier view, etc.)
4. **Flexible Staff Access**: Menu and order operations allow all staff members for operational efficiency
5. **Public Endpoints**: Menu viewing and order creation are public for customer access
6. **Hardcoded Super Admins**: Super admin emails are hardcoded in `permissions.ts`
7. **Active Status**: Staff accounts can be deactivated without removing them
8. **File Ownership**: Staff can only delete files they uploaded

## Security Considerations

- Super admin bypass is implemented at the function level
- Restaurant-level isolation prevents cross-restaurant access
- Permission checks happen before any database operations
- Public endpoints are carefully limited to necessary operations only
- Subrole permissions are enforced both backend and frontend
- File uploads require staff authentication
- QR codes contain only restaurant and table IDs (no sensitive data)

## Frontend Role Implementation

The frontend automatically adjusts the UI based on user roles:

```typescript
// Example of role-based component rendering
const { user, role, subrole } = useAuth();

{role === 'admin' && <StaffManagementButton />}
{subrole === 'kitchen' && <KitchenDisplay />}
{subrole === 'cashier' && <BillingSection />}
{role === 'staff' && !subrole && <OrderManagement />}
```

## Common Permission Patterns

### 1. Restaurant-Scoped Operations
```typescript
export const myFunction = mutation({
  args: { restaurantId: v.id("restaurants"), ... },
  handler: async (ctx, args) => {
    const user = await requireStaff(ctx, args.restaurantId);
    // Function logic here
  },
});
```

### 2. Admin-Only Operations
```typescript
export const adminOnlyFunction = mutation({
  args: { restaurantId: v.id("restaurants"), ... },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx, args.restaurantId);
    // Admin-only logic here
  },
});
```

### 3. Subrole-Specific Operations
```typescript
export const kitchenFunction = mutation({
  args: { restaurantId: v.id("restaurants"), ... },
  handler: async (ctx, args) => {
    const user = await requireStaff(ctx, args.restaurantId);
    if (!hasSubrole(ctx, user.email, args.restaurantId, "kitchen")) {
      throw new Error("Kitchen access required");
    }
    // Kitchen-specific logic here
  },
});
```
