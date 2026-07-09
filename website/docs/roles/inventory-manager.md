# Inventory manager API

**Base path:** `/v1/inventory-manager`  
**Role:** `INVENTORY_MANAGER`

Stock management and product catalog. Stock adjustments require the staff member's **stock PIN**.

## Session & time tracking

| Method | Path | Description |
|--------|------|-------------|
| GET | `/inventory-manager/session` | Dashboard session |
| POST | `/inventory-manager/clock-in` | Start shift |
| POST | `/inventory-manager/clock-out` | End shift |

## Products

| Method | Path | Description |
|--------|------|-------------|
| GET | `/inventory-manager/products` | Search list |
| GET | `/inventory-manager/products/barcode/:barcode` | Barcode lookup |
| GET | `/inventory-manager/products/low-stock` | Below threshold |
| GET | `/inventory-manager/products/:id` | Product detail |
| POST | `/inventory-manager/products` | Add product |
| PATCH | `/inventory-manager/products/:id` | Edit product |
| DELETE | `/inventory-manager/products/:id` | Deactivate product |

## Stock adjustments

| Method | Path | Description |
|--------|------|-------------|
| GET | `/inventory-manager/adjust/reasons` | Available adjustment reasons |
| GET | `/inventory-manager/products/:id/adjust-preview` | Preview before confirm |
| POST | `/inventory-manager/adjust` | Confirm adjustment |
| GET | `/inventory-manager/adjustments` | Recent history |

### Adjust stock

```json
{
  "productId": 1,
  "type": "SET",
  "newQuantity": 42,
  "reason": "PHYSICAL_COUNT",
  "stockPin": "9999",
  "notes": "Monthly count"
}
```

`stockPin` must match the PIN set when the inventory manager account was created.

Types: `ADD`, `REMOVE`, `SET` (use `newQuantity` for SET).
