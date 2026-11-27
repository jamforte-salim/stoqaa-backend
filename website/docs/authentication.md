# Authentication

All auth routes are under `/v1/auth`. Public routes are marked **Public** — no `Authorization` header needed.

## Current user

```http
GET /v1/auth/me
Authorization: Bearer <token>
```

Returns the authenticated user's profile from the JWT.

## Register store owner

**Public** — `POST /v1/auth/register`

```json
{
  "name": "Ada Okonkwo",
  "email": "ada@example.com",
  "password": "SecurePass123!",
  "phone": "08012345678"
}
```

Creates a `STORE_OWNER` account. Email must be unique.

## Login (owner / admin)

**Public** — `POST /v1/auth/login`

```json
{
  "email": "ada@example.com",
  "password": "SecurePass123!"
}
```

Works for `STORE_OWNER` and `ADMIN` roles.

<<<<<<< HEAD
=======
The response includes `onboardingStep` for store owners so the client can resume the right flow:

```json
{
  "message": "Login successful",
  "data": {
    "accessToken": "<accessToken>",
    "refreshToken": "<refreshToken>",
    "user": { "...": "..." },
    "onboardingStep": "CREATE_STORE"
  }
}
```

`onboardingStep` is one of `CREATE_BUSINESS`, `CREATE_STORE`, or `COMPLETED` when onboarding is finished.

>>>>>>> feature-x
## Staff login

**Public** — `POST /v1/auth/staff-login`

```json
{
  "username": "johvi4821",
  "signInPin": "123456"
}
```

`signInPin` must be exactly 6 digits. Returns tokens scoped to the staff member's store.

## Refresh token

**Public** — `POST /v1/auth/refresh`

```json
{
  "refreshToken": "<refreshToken>"
}
```

## Logout

**Public** — `POST /v1/auth/logout`

```json
{
  "refreshToken": "<refreshToken>"
}
```

Revokes the refresh token.

## Forgot / reset password

**Public**

```http
POST /v1/auth/forgot-password   { "email": "ada@example.com" }
POST /v1/auth/reset-password    { "token": "...", "password": "NewPass123!" }
```

## Change password

`PATCH /v1/auth/password` — roles: `ADMIN`, `STORE_OWNER`

```json
{
  "currentPassword": "old",
  "newPassword": "new"
}
```

## Switch active store (owner)

Store owners with multiple locations can switch context:

```http
GET  /v1/auth/locations          List owned locations
GET  /v1/auth/stores             Alias for locations
POST /v1/auth/locations/:id/switch   Returns fresh tokens for that store
POST /v1/auth/stores/:id/switch        Alias
```

Roles: `STORE_OWNER`, `ADMIN`.

## JWT payload

| Claim | Description |
|-------|-------------|
| `id` | User ID |
| `role` | `UserRole` enum |
| `email` | Owner/admin email (staff may be null) |
| `username` | Staff username |
| `storeId` | Active store ID (staff always; owner when switched) |

## Token usage

```bash
curl -H "Authorization: Bearer eyJhbG..." \
  https://api.example.com/v1/store-owner/session
```

Use `POST /v1/auth/refresh` before the access token expires to obtain a new pair without re-login.
