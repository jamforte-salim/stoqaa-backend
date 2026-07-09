# Store owner API

**Base path:** `/v1/store-owner`  
**Roles:** `STORE_OWNER`, `ADMIN`

Manages businesses, store locations, staff, orders, and organization-wide dashboards.

## Onboarding & session

| Method | Path | Description |
|--------|------|-------------|
| GET | `/store-owner/onboarding` | Onboarding progress steps |
| GET | `/store-owner/session` | All stores and staff counts |
| POST | `/store-owner/session/active-store` | Set active store; returns scoped tokens |

## Business

| Method | Path | Description |
|--------|------|-------------|
| POST | `/store-owner/businesses` | Create business (step 2 of onboarding) |
| GET | `/store-owner/businesses` | List my businesses with stores |
| GET | `/store-owner/businesses/:id` | Business detail with stores and staff |
| PATCH | `/store-owner/businesses/:id` | Update business profile |
| GET | `/store-owner/businesses/:id/subscription` | Current plan |
| PATCH | `/store-owner/businesses/:id/subscription` | Change plan (stub) |

### Create business body

```json
{
  "businessName": "Blessing Retail Group",
  "ownerName": "Ada Okonkwo",
  "category": "Retail",
  "country": "Nigeria",
  "stateCity": "Lagos",
  "address": "12 Admiralty Way",
  "phone": "08012345678",
  "email": "hello@example.com",
  "currency": "NGN"
}
```

`ownerName` updates the authenticated user's display name.

## Profile & notifications

| Method | Path | Description |
|--------|------|-------------|
| GET | `/store-owner/profile` | Owner profile |
| PATCH | `/store-owner/profile` | Update profile |
| GET | `/store-owner/notifications` | Notification preferences |
| PATCH | `/store-owner/notifications` | Update preferences |

## Dashboard & reports

| Method | Path | Description |
|--------|------|-------------|
| GET | `/store-owner/dashboard` | Organization-wide KPIs |
| GET | `/store-owner/stores/:organizationId/dashboard` | Single-store dashboard |
| GET | `/store-owner/orders` | Paginated orders across stores |
| GET | `/store-owner/orders/:id` | Order detail |
| POST | `/store-owner/orders/:id/refund` | Full or partial refund |
| GET | `/store-owner/reports/orders/export` | CSV export |
| GET | `/store-owner/reports/top-products/export` | CSV export |
| GET | `/store-owner/expenses` | Read-only expense list |

## Stores (locations)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/store-owner/stores` | My stores (`?businessId` optional) |
| GET | `/store-owner/stores/preview-id` | Preview `organizationId` |
| POST | `/store-owner/stores` | Create store + optional initial staff |
| GET | `/store-owner/stores/:organizationId` | Store detail with staff |
| PATCH | `/store-owner/stores/:organizationId` | Edit location |
| GET | `/store-owner/stores/:organizationId/settings` | POS settings |
| PATCH | `/store-owner/stores/:organizationId/settings` | Update POS settings |

## Staff

| Method | Path | Description |
|--------|------|-------------|
| GET | `/store-owner/staff/roles` | Roles the owner can assign |
| GET | `/store-owner/staff` | All staff (`?businessId` optional) |
| GET | `/store-owner/stores/:organizationId/staff/preview` | Preview username |
| GET | `/store-owner/stores/:organizationId/staff` | Staff at one store |
| POST | `/store-owner/stores/:organizationId/staff` | Add one staff member |
| POST | `/store-owner/stores/:organizationId/team` | Bulk-add staff |
| GET | `/store-owner/staff/:id` | Staff detail |
| PATCH | `/store-owner/staff/:id` | Update staff (pass `signInPin` to reset PIN) |
| DELETE | `/store-owner/staff/:id` | Deactivate staff |

### Staff creation body

```json
{
  "name": "John Ade",
  "role": "MANAGER",
  "signInPin": "123456",
  "username": "johvi4821",
  "email": "john@example.com",
  "phone": "08098765432",
  "stockPin": "9999"
}
```

`stockPin` is optional; inventory managers need it for stock adjustments.

## Inventory (store owner access)

Store owners can also use manager inventory routes — see [Manager](./manager.md#inventory).
