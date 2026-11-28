# Stoqaa Backend

Multi-tenant NestJS + Prisma POS backend with per-store Neon databases, email verification, Paystack subscriptions, and dual-write mirroring.

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running the App](#running-the-app)
- [Project Structure](#project-structure)
- [Authentication & Roles](#authentication--roles)
- [Onboarding Flow](#onboarding-flow)
- [Store Provisioning & Neon Databases](#store-provisioning--neon-databases)
- [Subscriptions & Paystack](#subscriptions--paystack)
- [Verification Flow](#verification-flow)
- [Deployment (Render)](#deployment-render)
- [Troubleshooting](#troubleshooting)

## Overview

Stoqaa is a point-of-sale (POS) backend for retail businesses. Each store gets its own isolated Neon Postgres database, while store metadata (users, stores, businesses, subscriptions) lives in a shared primary database. Data is dual-written to per-store databases via Prisma clients.

Key features:
- Multi-tenant store provisioning with per-store Neon databases
- Email verification for store activation
- Dual-write mirroring to per-store databases
- Paystack subscription payments (trial + paid plans)
- Role-based access control (ADMIN, STORE_OWNER, MANAGER, INVENTORY_MANAGER, ACCOUNTANT, CASHIER, STAFF)
- Free trial and paid subscription tiers (BASIC, PRO, ENTERPRISE, STARTER)
- REST API with Swagger docs

## Tech Stack

- **Framework**: NestJS 10.x
- **ORM**: Prisma 7.7.0 (UUID IDs across all models)
- **Database**: PostgreSQL via Neon Serverless (primary + per-store databases)
- **Payments**: Paystack
- **Email**: Resend (REST API)
- **File Storage**: S3-compatible
- **Authentication**: JWT (access + refresh tokens)
- **Cron**: @nestjs/schedule (trial expiry notices)
- **Validation**: class-validator / class-transformer

## Prerequisites

- Node.js 18+ (v24 recommended)
- npm or yarn
- Neon account with API key and project
- Paystack account (for subscriptions)
- Resend account (for emails)
- S3-compatible bucket (for file uploads)

## Installation

```bash
# Clone the repository
git clone https://github.com/stoqaa/Backend.git
cd Backend

# Install dependencies
npm install
# or: yarn install

# Copy environment template
cp .env.example .env
# Edit .env with your values (see Environment Variables below)

# Generate Prisma client
npm run prisma:generate
# or: npx prisma generate

# Push schema to primary database
npx prisma db push --accept-data-loss

# Start the development server
npm run dev
# or: npm run start:dev
```

## Environment Variables

Copy `.env.example` to `.env` and fill in the required values:

```env
# ========== App ==========
PORT=3000
NODE_ENV=development

# ========== JWT ==========
JWT_SECRET=your_jwt_secret
JWT_EXPIRATION=1d
REFRESH_TOKEN_SECRET=your_refresh_secret

# ========== Database (Primary) ==========
DATABASE_URL="postgresql://neondb_owner:...@.../neondb?sslmode=require"

# ========== Neon (Per-store Databases) ==========
NEON_API_KEY=napi_xxx
NEON_PROJECT_ID=your_project_id
NEON_BRANCH_ID=br-xxx
NEON_DB_OWNER=neondb_owner
NEON_API_URL=https://console.neon.tech/api/v2

# ========== Paystack ==========
PAYSTACK_SECRET_KEY=sk_test_xxx
PAYSTACK_PUBLIC_KEY=pk_test_xxx

# ========== Resend (Email) ==========
RESEND_API_KEY=re_xxx
RESEND_FROM_EMAIL=noreply@yourdomain.com

# ========== S3 / File Storage ==========
S3_ACCESS_KEY=xxx
S3_SECRET_KEY=xxx
S3_BUCKET=xxx
S3_REGION=xxx
S3_ENDPOINT=xxx

# ========== Mail ==========
MAIL_FROM=noreply@yourdomain.com
```

### Neon `NEON_DB_OWNER`

Neon requires an `owner_name` when creating databases. Set `NEON_DB_OWNER` to the database role that owns created databases (default: `neondb_owner`). Without this, store verification will fail with `owner_name (field required)` or `database owner not found` errors.

## Database Setup

### Primary Database

The primary database stores shared metadata: users, businesses, stores, subscriptions, plans, etc. All `id` fields are UUIDs.

```bash
# Generate Prisma client
npx prisma generate

# Push schema (creates/updates tables)
npx prisma db push --accept-data-loss

# Prisma schema location: prisma/schema.prisma
```

### Per-Store Neon Databases

Each verified store gets its own isolated Neon database. Provisioning happens during store verification:

1. Store owner creates a store (`POST /v1/store-owner/stores`)
2. Verification code is sent by email
3. Owner verifies the code (`POST /v1/store-owner/stores/verify`)
4. Neon database is created for the store
5. Prisma schema is pushed to the store database
6. Store is marked `verifiedAt`

If Neon provisioning fails, verification is rejected and the store is NOT verified.

## Running the App

```bash
# Development (watch mode)
npm run dev

# Production build
npm run build

# Production start
npm run start:prod

# Lint
npm run lint

# Type check
npx tsc --noEmit
```

API docs available at `http://localhost:3000/docs` (Swagger) and `http://localhost:3000/api-documentation/`.

## Project Structure

```
src/
  auth/              # Authentication (login, register, staff/cashier login)
  subscriptions/     # Subscriptions, Paystack payments, webhooks
  stores/            # Store management, Neon provisioning, dual-write
  store-owner/       # Store owner dashboard, businesses, staff
  businesses/        # Business creation and management
  products/          # Product catalog
  inventory/         # Inventory management
  sales/             # Sales transactions
  accountant/        # Accounting reports and expenses
  manager/           # Manager dashboard and reports
  cashier/           # Cashier checkout and session
  settings/          # System settings
  upload/            # File uploads (S3)
libs/
  dto/               # Shared DTOs (auth, user, subscription, business)
  service/           # Shared services (mail, prisma, s3)
prisma/
  schema.prisma      # Prisma schema (UUID IDs, all models)
render.yaml          # Render deployment config
```

## Authentication & Roles

### Roles

| Role | Login Endpoint | Description |
|------|---------------|-------------|
| ADMIN | `/auth/login` | System administrator |
| STORE_OWNER | `/auth/login` | Store owner |
| MANAGER | `/auth/login` | Store manager |
| INVENTORY_MANAGER | `/auth/login` | Inventory manager |
| ACCOUNTANT | `/auth/login` | Accountant |
| CASHIER | `/auth/staff-login` | Cashier (storeId + 4-digit cashierId, no PIN) |
| STAFF | `/auth/staff-login` | Staff member |

### Endpoints

- `POST /v1/auth/register` — Register a store owner (email, name, phone, password)
- `POST /v1/auth/login` — Email/password login (ADMIN, STORE_OWNER, MANAGER, INVENTORY_MANAGER, ACCOUNTANT)
- `POST /v1/auth/staff-login` — Staff/cashier login (storeId + cashierId, no PIN)
- `POST /v1/auth/cashier-login` — Cashier login
- `POST /v1/auth/refresh` — Refresh access token
- `POST /v1/auth/logout` — Logout
- `GET /v1/auth/me` — Current user profile
- `POST /v1/auth/forgot-password` — Password reset request
- `POST /v1/auth/reset-password` — Password reset confirm

### Password Rules

- Minimum length: 6 characters
- Store owner email required; phone optional
- Cashier creation: name, role, checkoutPin (4 digits), optional cashierId (auto-generated if not provided)
- Non-cashier staff: name, role, username, email, password (temporary)

## Onboarding Flow

Store owners follow this sequence:

1. **REGISTER** — `POST /v1/auth/register` (creates user with role STORE_OWNER)
2. **SUBSCRIBE** — `POST /v1/store-owner/subscribe` (starts 14-day free trial)
3. **CREATE_BUSINESS** — `POST /v1/store-owner/businesses` (requires active subscription)
4. **CREATE_STORE** — `POST /v1/store-owner/stores` (under the business)
5. **ADD_STAFF** — `POST /v1/store-owner/stores/:storeId/staff` (add cashiers/staff)

The `onboardingStep` is returned on login:
- `SUBSCRIBE` — no subscription yet
- `CREATE_BUSINESS` — has subscription, no business
- `CREATE_STORE` — has business, no stores
- `COMPLETED` — has at least one store

### Create Business

`POST /v1/store-owner/businesses` with `{ name, tier, currency }`
- `tier` maps to a SubscriptionPlan (BASIC, PRO, ENTERPRISE, STARTER)
- Skips payment if user already has an ACTIVE or TRIALING subscription
- Creates the business with the selected plan

## Store Provisioning & Neon Databases

### Store Creation

`POST /v1/store-owner/stores` — Creates a store under a business. Returns a new access token scoped to the new store.

Response includes:
- `verificationRequired: true`
- `verification.sentTo` — email where code was sent
- `verification.expiresAt` — code expiry (3 hours)
- `verification.ttlHours` — 3

### Store Verification

`POST /v1/store-owner/stores/verify` with `{ storeId, code }`

1. Verifies the email code
2. Provisions a Neon database for the store
3. Pushes Prisma schema to the store database
4. Marks store as `verifiedAt`
5. Starts the user's free trial (if not already used)
6. Returns new access token scoped to the store

**If Neon provisioning or schema sync fails, verification is rejected** and the store is NOT verified.

### Re-provision

`POST /v1/stores/:storeId/reprovision` — Re-provision Neon database for a verified store (owner only).

## Subscriptions & Paystack

### Plans

Plans have `tier` (BASIC, PRO, ENTERPRISE, STARTER), `billingCycle` (monthly/annual), `price`, `features` (Record), and `featuresSentence` (string[]).

Unique constraint: `@@unique([tier, billingCycle])`

### Subscription Flow

1. User starts free trial: `POST /v1/store-owner/subscribe` (14 days, TRIALING status)
2. Trial expires → subscription becomes RESTRICTED, trial expiry email sent
3. Paid subscription: initialize Paystack transaction → webhook `charge.success` activates subscription
4. Trial ending soon notice sent 3 days before expiry (cron `0 3 * * *`)

### Paystack Webhooks

`POST /v1/payments/webhook` — Handles Paystack events:
- `subscription.create` — Updates subscription with Paystack data
- `charge.success` — Activates subscription from payment metadata

Configure webhook URL in PayStack dashboard: `https://stoqaaa.onrender.com/v1/payments/webhook`

### Subscription Status

| Status | Meaning |
|--------|---------|
| ACTIVE | Paid subscription active |
| TRIALING | Free trial active |
| PAST_DUE | Payment failed |
| CANCELED | Subscription canceled |
| EXPIRED | Trial/subscription expired |
| RESTRICTED | Access restricted (trial expired, no payment) |
| PENDING | Payment initiated, awaiting confirmation |

### Free Trial

- 14-day free trial per user (STORE_OWNER)
- `freeTrialUsed` prevents reusing trial
- `trialEndsAt` — trial expiration
- Expired trials → RESTRICTED status
- Trial expiry email sent once

## Verification Flow

### Email Verification

1. Store created → verification code generated and emailed
2. Code valid for 3 hours
3. Owner submits code → store verified, Neon DB provisioned
4. `neonProvisioned: false` in response means Neon isn't configured locally

### Bank Transfer Verification

Bank transfer payments are verified manually. Example reference format: `stoq_pay_{userId}_{timestamp}`

## Deployment (Render)

### render.yaml

The project includes a `render.yaml` for Render deployment. Service auto-deploys from the `feature-x` branch.

### Required Render Env Vars

Set these in the Render dashboard:
- `NEON_API_KEY`
- `NEON_PROJECT_ID`
- `NEON_BRANCH_ID`
- `NEON_DB_OWNER` (default: `neondb_owner`)
- `PAYSTACK_SECRET_KEY`
- `PAYSTACK_PUBLIC_KEY`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`
- `JWT_SECRET`, `REFRESH_TOKEN_SECRET`
- `DATABASE_URL` (primary Neon connection string)

### Manual Redeploy

Render auto-deploys from `feature-x` but requires a **manual redeploy** to pick up latest code and env var changes. Trigger from the Render dashboard.

## Troubleshooting

### Neon Provisioning Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `owner_name (field required)` 400 | `NEON_DB_OWNER` not set | Set `NEON_DB_OWNER=neondb_owner` in `.env` |
| `database owner not found` 422 | Invalid owner role name | Use `neondb_owner` (real Neon role) |
| Connection URI lookup 400 | Bad query params | Ensure only `branch_id` and `database_name` are sent |

### Prisma Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `unknown or unexpected option: --skip-generate` | Invalid Prisma flag | Removed `--skip-generate` from `prisma db push` |
| Schema sync failed | Store DB not ready | Ensure Neon DB created before schema push |

### PayStack Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `No active channel to process transaction` 500 | Card channel not enabled | Remove `card` from default channels; enable in PayStack dashboard |
| Free trial already used | User already had a trial | Expected; trial can only be used once per user |

### Onboarding Step

If `onboardingStep` shows `CREATE_BUSINESS` instead of `SUBSCRIBE` after registration, the user likely already has a subscription record from prior testing. The logic is: no subscription → `SUBSCRIBE`; has subscription → `CREATE_BUSINESS`.

## Git

Branches:
- `feature-x` — main development branch (auto-deploys to Render)

Remotes:
- `jamforte` → https://github.com/Jamforte-Olivia/stoqaaa.git
- `origin` → https://github.com/stoqaa/Backend.git
- `jamforte-salim` → https://github.com/jamforte-salim/stoqaa-backend.git

Push to all: `git push jamforte feature-x && git push origin feature-x && git push jamforte-salim feature-x`

## License

Private — Stoqaa POS