# Accountant API

**Base path:** `/v1/accountant`  
**Role:** `ACCOUNTANT`

Financial reporting and expense management.

## Session & reports

| Method | Path | Description |
|--------|------|-------------|
| GET | `/accountant/session` | Financial dashboard overview |
| GET | `/accountant/reports/overview` | Reports overview (alias) |
| GET | `/accountant/reports/top-products` | Top performing products |
| GET | `/accountant/reports/top-products/export` | CSV export |

## Transactions

| Method | Path | Description |
|--------|------|-------------|
| GET | `/accountant/transactions` | Paginated transaction history |

Filters: `?from`, `?to`, `?status`, `?paymentMethod`, `?search`.

## Expenses

| Method | Path | Description |
|--------|------|-------------|
| POST | `/accountant/expenses` | Record expense |
| GET | `/accountant/expenses` | List expenses |
| GET | `/accountant/expenses/export` | CSV export |
| PATCH | `/accountant/expenses/:id` | Update expense |
| DELETE | `/accountant/expenses/:id` | Delete expense |

### Record expense

```json
{
  "description": "Generator fuel",
  "amount": 15000,
  "category": "UTILITIES",
  "date": "2026-06-22",
  "notes": "June diesel refill"
}
```

## Time tracking

| Method | Path | Description |
|--------|------|-------------|
| POST | `/accountant/clock-in` | Start shift |
| POST | `/accountant/clock-out` | End shift |
