# Getting started

This guide walks through the **store owner onboarding** flow from registration to first sale.

## 1. Register store owner

```http
POST /v1/auth/register
Content-Type: application/json

{
  "name": "Ada Okonkwo",
  "email": "ada@example.com",
  "password": "SecurePass123!",
  "phone": "08012345678"
}
```

Returns `accessToken`, `refreshToken`, and user summary with role `STORE_OWNER`.

## 2. Create business profile

```http
POST /v1/store-owner/businesses
Authorization: Bearer <token>
Content-Type: application/json

{
  "businessName": "Blessing Retail Group",
  "ownerName": "Ada Okonkwo",
  "category": "Retail & Supermarket",
  "country": "Nigeria",
  "stateCity": "Lagos",
  "address": "12 Admiralty Way, Lekki",
  "phone": "08012345678",
  "email": "hello@blessingretail.com",
  "currency": "NGN"
}
```

| Field | Required | Notes |
|-------|----------|-------|
| `businessName` | Yes | Legal or trading name of the business |
| `ownerName` | Yes | Updates the store owner's profile name |
| `currency` | Yes | ISO currency code (2–5 chars), e.g. `NGN` |

Response includes `nextStep: "CREATE_STORE"`.

## 3. Create first store location

Preview the auto-generated `organizationId`:

```http
GET /v1/store-owner/stores/preview-id?businessId=1&location=VI
```

Create the store (optionally with initial staff):

```http
POST /v1/store-owner/stores
Authorization: Bearer <token>

{
  "businessId": 1,
  "name": "Lagos — Victoria Island",
  "location": "VI",
  "address": "12 Admiralty Way",
  "currency": "NGN",
  "staff": [
    {
      "name": "John Ade",
      "role": "MANAGER",
      "signInPin": "123456"
    }
  ]
}
```

Each store receives a unique **`organizationId`** (e.g. `BLELAG4821`) used for staff login context.

## 4. Add staff

Single staff member:

```http
POST /v1/store-owner/stores/BLELAG4821/staff

{
  "name": "Mary Okafor",
  "role": "CASHIER",
  "signInPin": "654321"
}
```

Bulk add:

```http
POST /v1/store-owner/stores/BLELAG4821/team

{
  "members": [
    { "name": "Mary Okafor", "role": "CASHIER", "signInPin": "654321" },
    { "name": "Peter Emeka", "role": "INVENTORY_MANAGER", "signInPin": "111222", "stockPin": "9999" }
  ]
}
```

Usernames are auto-generated from name + location if omitted.

## 5. Staff login

```http
POST /v1/auth/staff-login

{
  "username": "johvi4821",
  "signInPin": "123456"
}
```

JWT includes `storeId` scoped to the staff member's location.

## 6. Upload product images

```http
POST /v1/upload
Content-Type: multipart/form-data

image: <file>
```

Requires Cloudinary env vars. Returns `data.url`, `data.publicId`, dimensions, and format.

## 7. Manager adds products

After manager logs in:

```http
POST /v1/manager/inventory/products

{
  "name": "Peak Milk 400g",
  "barcode": "6001031001234",
  "price": 2500,
  "costPrice": 1800,
  "quantity": 50,
  "category": "Dairy"
}
```

## 8. Cashier checkout

```http
POST /v1/cashier/checkout

{
  "items": [{ "productId": 1, "quantity": 2 }],
  "paymentMethod": "CASH",
  "amountPaid": 5000
}
```

## Onboarding status

Check progress at any time:

```http
GET /v1/store-owner/onboarding
```

Returns steps: register → business → store → staff → ready.
