# Errors

All errors return JSON with a consistent structure.

## Error response shape

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": [
    { "field": "businessName", "message": "businessName must be longer than or equal to 2 characters" }
  ]
}
```

Some errors include a `code` for client handling:

```json
{
  "statusCode": 503,
  "message": "Image storage is not available...",
  "code": "CLOUDINARY_UNAVAILABLE"
}
```

## Pagination

All list endpoints accept `?page=1&limit=20` and return:

```json
{
  "message": "...",
  "data": [],
  "metadata": {
    "currentPage": 1,
    "totalPage": 3,
    "limit": 20,
    "total": 52
  }
}
```

Some endpoints include extra fields in `metadata` (e.g. `periodLabel` on order lists, `totalAmount` on expense lists).

| Code | When |
|------|------|
| 400 | Validation failure, bad request body |
| 401 | Missing or invalid JWT |
| 403 | Authenticated but wrong role or no access to resource |
| 404 | Resource not found |
| 409 | Conflict (duplicate email, username, manager per store) |
| 429 | Rate limit exceeded (60 requests / 60 seconds default) |
| 500 | Unexpected server error (sanitized in production) |
| 503 | Service unavailable (database down, Cloudinary disabled) |

## Validation errors

Triggered by `class-validator` on request DTOs. The global validation pipe strips unknown fields (`whitelist: true`).

Example — missing required field:

```http
POST /v1/store-owner/businesses
{ "currency": "NGN" }
```

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "details": [
    { "field": "businessName", "message": "businessName should not be empty" },
    { "field": "ownerName", "message": "ownerName should not be empty" }
  ]
}
```

## Prisma / database errors

Mapped to friendly messages:

| Prisma code | HTTP | Message |
|-------------|------|---------|
| P2002 | 409 | Unique constraint violation |
| P2025 | 404 | Record not found |
| Connection refused | 503 | Database unavailable |

## Auth errors

```json
{ "statusCode": 401, "message": "Unauthorized" }
```

```json
{ "statusCode": 403, "message": "Forbidden resource" }
```

Staff login with wrong PIN returns `401` without revealing whether username exists.

## Rate limiting

Default: **60 requests per 60 seconds** per IP (NestJS Throttler). Exceeded requests return `429 Too Many Requests`.
