# syntax=docker/dockerfile:1

FROM node:20-alpine AS builder

WORKDIR /app

# Required for Prisma on Alpine
RUN apk add --no-cache openssl libc6-compat

# Copy package files and Prisma schema first
COPY package*.json ./
COPY prisma ./prisma

# Install all dependencies because we need dev dependencies to build NestJS
RUN if [ -f package-lock.json ]; then \
      npm ci; \
    else \
      npm install; \
    fi

# Copy the full source code
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build NestJS app
RUN npm run build


FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

RUN apk add --no-cache openssl libc6-compat

# Copy package files and Prisma schema
COPY package*.json ./
COPY prisma ./prisma

# Install production dependencies
RUN if [ -f package-lock.json ]; then \
      npm ci --omit=dev; \
    else \
      npm install --omit=dev; \
    fi

# Copy built app
COPY --from=builder /app/dist ./dist

# Copy custom generated Prisma client
COPY --from=builder /app/generated ./generated

# Very important:
# Copy generated Prisma from dist too, because your app is looking for /app/dist/generated/prisma
COPY --from=builder /app/dist/generated ./dist/generated

EXPOSE 3000

# Do not use nest start in Docker production
CMD ["node", "dist/src/main.js"]
