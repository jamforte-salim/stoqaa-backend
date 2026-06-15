# syntax=docker/dockerfile:1

FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

# Dummy DB URLs only for build/prisma generate
# Real DATABASE_URL should be provided at runtime in Dokploy/server env
ENV DATABASE_URL="postgresql://user:password@localhost:5432/stoqaa?schema=public"
ENV DATABASE_URL_DEV="postgresql://user:password@localhost:5432/stoqaa?schema=public"

COPY package*.json ./
COPY prisma ./prisma

RUN if [ -f package-lock.json ]; then \
      npm ci; \
    else \
      npm install; \
    fi

COPY . .

RUN npx prisma generate

RUN npm run build


FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

RUN apk add --no-cache openssl libc6-compat

# Dummy DB URLs only to allow npm install postinstall to complete
# These should be overridden by real env vars in Dokploy/server
ENV DATABASE_URL="postgresql://user:password@localhost:5432/stoqaa?schema=public"
ENV DATABASE_URL_DEV="postgresql://user:password@localhost:5432/stoqaa?schema=public"

COPY package*.json ./
COPY prisma ./prisma

RUN if [ -f package-lock.json ]; then \
      npm ci --omit=dev; \
    else \
      npm install --omit=dev; \
    fi

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/dist/generated ./dist/generated

EXPOSE 3000

CMD ["node", "dist/src/main.js"]
