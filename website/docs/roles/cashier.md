# Cashier API

**Base path:** `/v1/cashier`  
**Role:** `CASHIER`

POS checkout and shift management. Scoped to JWT `storeId`.

## Session & time tracking

| Method | Path | Description |
|--------|------|-------------|
| GET | `/cashier/session` | Session context (store, settings) |
| POST | `/cashier/clock-in` | Start shift |
| POST | `/cashier/clock-out` | End shift |

## Products

| Method | Path | Description |
|--------|------|-------------|
| GET | `/cashier/products` | Search/browse (`?search`, pagination) |
| GET | `/cashier/products/barcode/:barcode` | Scan by barcode |
| GET | `/cashier/products/:id` | Product by ID |

## Checkout

| Method | Path | Description |
|--------|------|-------------|
| POST | `/cashier/checkout/preview` | Preview cart totals and tax |
| GET | `/cashier/checkout/transfer-details` | Bank details for transfer payments |
| POST | `/cashier/checkout` | Complete sale |

### Checkout body

```json
{
  "items": [
    { "productId": 1, "quantity": 2 },
    { "productId": 5, "quantity": 1 }
  ],
  "paymentMethod": "CASH",
  "amountPaid": 10000,
  "customerName": "Walk-in",
  "customerPhone": "08012345678"
}
```

Payment methods: `CASH`, `CARD`, `TRANSFER`, `MIXED`.

### Preview

```json
{
  "items": [{ "productId": 1, "quantity": 2 }]
}
```

Returns subtotal, tax, and total before committing.

## Sales history

| Method | Path | Description |
|--------|------|-------------|
| GET | `/cashier/sales` | My sales for shift/date range |
| POST | `/cashier/sales/sync` | Upload offline sales batch |
| GET | `/cashier/sales/:id/receipt` | Receipt for completed sale |

### Offline sync

When connectivity is restored, batch upload pending sales:

```json
{
  "sales": [
    {
      "clientSaleId": "uuid-local-1",
      "items": [{ "productId": 1, "quantity": 1 }],
      "paymentMethod": "CASH",
      "amountPaid": 2500,
      "completedAt": "2026-06-22T14:30:00.000Z"
    }
  ]
}
```

Duplicate `clientSaleId` values are deduplicated server-side.
