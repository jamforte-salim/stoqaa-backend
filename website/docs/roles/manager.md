# Manager API

**Base path:** `/v1/manager`  
**Role:** `MANAGER` (inventory routes also allow `STORE_OWNER`)

Scoped to the manager's JWT `storeId`.

## Dashboard & time tracking

| Method | Path | Description |
|--------|------|-------------|
| GET | `/manager/dashboard` | Home dashboard KPIs |
| POST | `/manager/clock-in` | Start shift |
| POST | `/manager/clock-out` | End shift |

## Reports

| Method | Path | Description |
|--------|------|-------------|
| GET | `/manager/reports/overview` | Financial overview |
| GET | `/manager/reports/chart` | Sales trend chart |
| GET | `/manager/reports/top-products` | Top products |
| GET | `/manager/reports/daily` | Daily summary (legacy) |

Query `?period=TODAY|WEEK|MONTH|YEAR`.

## Transactions

| Method | Path | Description |
|--------|------|-------------|
| GET | `/manager/transactions` | Recent transactions |
| GET | `/manager/transactions/:id` | Receipt detail |
| POST | `/manager/transactions/:id/refund` | Full or partial refund |

## Staff

| Method | Path | Description |
|--------|------|-------------|
| GET | `/manager/staff/roles` | Assignable roles (cashier, inventory, accountant) |
| GET | `/manager/staff/counts` | Staff overview counts |
| GET | `/manager/staff` | Staff list with sales totals |
| GET | `/manager/staff/:id` | Staff profile |
| POST | `/manager/staff` | Add staff member |
| PATCH | `/manager/staff/:id` | Update staff |
| DELETE | `/manager/staff/:id` | Deactivate staff |

Managers cannot create other managers — only `CASHIER`, `INVENTORY_MANAGER`, `ACCOUNTANT`.

## Inventory

Also accessible by `STORE_OWNER`.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/manager/inventory/summary` | Counts: total, low stock, out of stock |
| GET | `/manager/inventory/products` | Product list (`?search`, `?category`, pagination) |
| GET | `/manager/inventory/products/barcode/:barcode` | Lookup by barcode |
| GET | `/manager/inventory/products/:id` | Product detail |
| POST | `/manager/inventory/products` | Add product |
| PATCH | `/manager/inventory/products/:id` | Edit product |
| DELETE | `/manager/inventory/products/:id` | Archive (soft-delete) |
| GET | `/manager/inventory/products/:id/adjust-preview` | Preview adjustment |
| POST | `/manager/inventory/adjust` | Confirm stock adjustment |

### Stock adjustment types

```json
{
  "productId": 1,
  "type": "ADD",
  "quantity": 10,
  "reason": "RESTOCK"
}
```

| Type | Description |
|------|-------------|
| `ADD` | Increase stock |
| `REMOVE` | Decrease stock |
| `SET` | Set absolute quantity (`newQuantity` required) |

Reasons include `RESTOCK`, `DAMAGED`, `EXPIRED`, `THEFT`, `PHYSICAL_COUNT`, etc.

### Create product

```json
{
  "name": "Peak Milk 400g",
  "barcode": "6001031001234",
  "price": 2500,
  "costPrice": 1800,
  "quantity": 50,
  "category": "Dairy",
  "imageUrl": "https://res.cloudinary.com/.../image.jpg",
  "lowStockThreshold": 10
}
```
