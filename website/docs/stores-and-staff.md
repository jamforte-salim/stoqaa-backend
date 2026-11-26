# Stores & staff (shared)

Routes under `/v1/stores` used by managers and admins for store-level operations.

## Current store (any authenticated user)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/stores/roles` | Assignable staff roles |
| GET | `/stores/me` | Active location for current user |
| PATCH | `/stores/me` | Update current store location fields |

## Store by ID

| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| GET | `/stores/:storeId` | MANAGER, ADMIN | Store by `organizationId` with staff |
| GET | `/stores/:storeId/staff` | MANAGER, ADMIN | Paginated staff list |
| GET | `/stores/:storeId/staff/preview` | MANAGER, ADMIN | Preview auto username |
| POST | `/stores/:storeId/staff` | MANAGER, ADMIN | Add staff member |

`:storeId` is the store's **`organizationId`** string (e.g. `BLELAG4821`), not the numeric database ID.

## Staff role matrix

Who can create which roles:

| Actor | Can create |
|-------|-----------|
| `ADMIN` | MANAGER, CASHIER, INVENTORY_MANAGER, ACCOUNTANT |
| `STORE_OWNER` | MANAGER, CASHIER, INVENTORY_MANAGER, ACCOUNTANT |
| `MANAGER` | CASHIER, INVENTORY_MANAGER, ACCOUNTANT |

**Rules:**
- Only one active **manager** per store location
- Bulk add allows at most one manager per batch
- Usernames auto-generated: 3 name letters + 3 location letters + 4 digits

## Staff member fields

| Field | Type | Required |
|-------|------|----------|
| `name` | string | Yes |
| `role` | UserRole | Yes |
| `signInPin` | 6-digit string | Yes |
| `username` | string | No (auto-generated) |
| `email` | string | No |
| `phone` | string | No |
| `stockPin` | string | No (inventory managers) |

## Settings

| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| GET | `/settings` | any auth | Get store settings |
| PATCH | `/settings` | MANAGER | Update store settings |

## Health

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | Public | DB connectivity check |
| GET | `/` | JWT | Hello (authenticated) |
