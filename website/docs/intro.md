---
slug: /
---

# Stoqaa API

Stoqaa is a mobile-first supermarket POS backend built with **NestJS**, **PostgreSQL**, and **Prisma**.

## Base URL

| Environment | API base | API documentation |
|-------------|----------|-------------------|
| Local / production | `http://localhost:1914/v1` | `http://localhost:1914/api-documentation/` |

Docs are rebuilt automatically each time you run `yarn dev`, `yarn start`, or `yarn start:prod`.

Install dependencies with **yarn** from the repo root — the `website` package is a Yarn workspace and shares the root `yarn.lock`.

## Response envelope

Successful responses use a consistent shape:

```json
{
  "message": "Human-readable summary",
  "data": { }
}
```

Paginated lists return the array in `data` and pagination in `metadata`:

```json
{
  "message": "Businesses retrieved",
  "data": [
    { "id": 1, "name": "Blessing Retail Group" }
  ],
  "metadata": {
    "currentPage": 1,
    "totalPage": 3,
    "limit": 20,
    "total": 52
  }
}
```

Query params: `?page=1&limit=20` (default limit 20, max 100).

## Authentication

Most endpoints require a **Bearer JWT** in the `Authorization` header:

```http
Authorization: Bearer <accessToken>
```

| Token | Lifetime |
|-------|----------|
| Access token | 1 day |
| Refresh token | 30 days |

See [Authentication](./authentication.md) for login, register, and refresh flows.

## User roles

| Role | Description |
|------|-------------|
| `ADMIN` | Platform operator — full cross-tenant access |
| `STORE_OWNER` | Tenant owner — manages businesses, stores, staff |
| `MANAGER` | Store manager — inventory, staff, reports |
| `CASHIER` | POS checkout |
| `INVENTORY_MANAGER` | Stock adjustments and product catalog |
| `ACCOUNTANT` | Expenses and financial reports |

`ADMIN` bypasses all `@Roles` checks on protected routes.

## Health check

```http
GET /v1/health
```

No authentication required. Returns database connectivity status.

## Swagger (OpenAPI)

When `SWAGGER_USER` and `SWAGGER_PASSWORD` are set in the environment, interactive Swagger UI is available at `/docs` (not under `/v1`).

## Quick links

- [Getting started](./getting-started.md) — onboarding flow for new store owners
- [Authentication](./authentication.md) — login, register, tokens
- [Admin](./roles/admin.md) — platform administration
- [Store owner](./roles/store-owner.md) — tenant management
- [Errors](./errors.md) — error format and status codes
