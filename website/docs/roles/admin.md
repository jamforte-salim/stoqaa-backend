# Admin API

**Base path:** `/v1/admin`  
**Role required:** `ADMIN`

Platform operators use these endpoints for cross-tenant support, analytics, and user management.

## Profile

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/profile` | Current admin profile |
| PATCH | `/admin/profile` | Update name or email |

## Dashboard

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/overview` | KPI counts: owners, businesses, locations, staff, products, plans |
| GET | `/admin/dashboard` | Sales KPIs, chart, order status donut, recent orders |

Query `?period=TODAY|WEEK|MONTH|YEAR` on dashboard.

## Store owners

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/owners` | Paginated owners (`?search`, `?active`, `?page`, `?limit`) |
| GET | `/admin/owners/:id` | Owner detail with businesses |
| PATCH | `/admin/owners/:id` | Update name, email, phone, active flag |

## Businesses

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/businesses` | Paginated list (`?search`, `?subscriptionPlan`, `?page`, `?limit`) |
| GET | `/admin/businesses/all` | **All businesses** unpaginated with owner + every store |
| GET | `/admin/businesses/:id` | Full detail: owner profile, flat `staff[]`, `stores[]` with staff |
| PATCH | `/admin/businesses/:id` | Update profile or subscription plan |

### List all businesses

```http
GET /v1/admin/businesses/all?page=1&limit=20
Authorization: Bearer <adminToken>
```

```json
{
  "message": "All businesses retrieved",
  "data": [
    {
      "id": 1,
      "name": "Blessing Retail Group",
      "owner": { "id": 5, "name": "Ada Okonkwo", "email": "ada@example.com" },
      "storeCount": 2,
      "stores": [
        {
          "id": 3,
          "organizationId": "BLELAG4821",
          "name": "VI Branch",
          "staffCount": 4,
          "productCount": 120
        }
      ]
    }
  ],
  "metadata": {
    "currentPage": 1,
    "totalPage": 3,
    "limit": 20,
    "total": 52
  }
}
```

Supports `?search`, `?subscriptionPlan`, `?page`, `?limit`.

### Business detail

`GET /admin/businesses/:id` returns:

- Full `owner` object (phone, active, lastLoginAt, activeStore)
- `staff[]` — flat list across all stores with store context
- `stores[]` — each with nested `staff[]`

## Stores (locations)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/stores` | Platform-wide branches (`?search`, `?businessId`, pagination) |

## Staff management (admin)

Admins can add staff to **any** store by `organizationId`:

### Add one staff member

```http
POST /v1/admin/stores/BLELAG4821/staff
Authorization: Bearer <adminToken>
Content-Type: application/json

{
  "name": "John Ade",
  "role": "CASHIER",
  "signInPin": "123456",
  "email": "john@example.com",
  "phone": "08098765432"
}
```

| Field | Required | Notes |
|-------|----------|-------|
| `name` | Yes | Display name |
| `role` | Yes | `MANAGER`, `CASHIER`, `INVENTORY_MANAGER`, `ACCOUNTANT` |
| `signInPin` | Yes | 6-digit PIN for staff login |
| `username` | No | Auto-generated if omitted |
| `stockPin` | No | Required for inventory managers doing stock adjustments |

### Bulk add staff

```http
POST /v1/admin/stores/BLELAG4821/team

{
  "members": [
    { "name": "Mary Okafor", "role": "CASHIER", "signInPin": "654321" },
    { "name": "Peter Emeka", "role": "INVENTORY_MANAGER", "signInPin": "111222", "stockPin": "9999" }
  ]
}
```

At most **one manager** per batch. Returns array of created staff in `data`.

## Orders

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/orders` | Platform-wide sales with filters |
| GET | `/admin/orders/:id` | Receipt, line items, cashier, totals |

Filters: `?status`, `?paymentMethod`, `?from`, `?to`, `?search`, pagination.

## Products

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/products` | Cross-tenant catalog (`?storeId`, `?search`, `?lowStock`) |

## Admin impersonation / store context

To act on manager/cashier endpoints, set an active store:

```http
POST /v1/store-owner/session/active-store
Authorization: Bearer <adminToken>

{ "organizationId": "BLELAG4821" }
```

Returns fresh JWT with `storeId` set. `ADMIN` bypasses role guards on all routes.
