# syntax=docker/dockerfile:1

FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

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

ENV DATABASE_URL="postgresql://user:password@localhost:5432/stoqaa?schema=public"
ENV DATABASE_URL_DEV="postgresql://user:password@localhost:5432/stoqaa?schema=public"

COPY package*.json ./
COPY prisma ./prisma

# Important:
# Do NOT use --omit=dev because app needs tsconfig-paths at runtime
RUN if [ -f package-lock.json ]; then \
      npm ci; \
    else \
      npm install; \
    fi

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/dist/generated ./dist/generated

EXPOSE 3000

CMD ["node", "dist/src/main.js"]
