# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

ENV DATABASE_URL="postgresql://user:password@localhost:5432/stoqaa?schema=public"
ENV DATABASE_URL_DEV="postgresql://user:password@localhost:5432/stoqaa?schema=public"

# Public site URL for Docusaurus (asset paths use baseUrl; canonical links use this)
ARG DOCUSAURUS_URL=http://localhost:3000
ENV DOCUSAURUS_URL=$DOCUSAURUS_URL

COPY package.json yarn.lock ./
COPY website/package.json ./website/package.json
COPY prisma ./prisma

RUN yarn install --frozen-lockfile

COPY . .

RUN yarn prisma:generate && yarn build && yarn workspace stoqaa-api-docs build

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

RUN apk add --no-cache openssl libc6-compat

ENV DATABASE_URL="postgresql://user:password@localhost:5432/stoqaa?schema=public"
ENV DATABASE_URL_DEV="postgresql://user:password@localhost:5432/stoqaa?schema=public"

COPY package.json yarn.lock ./
COPY website/package.json ./website/package.json
COPY prisma ./prisma

# Do NOT use --production — app needs tsconfig-paths at runtime
RUN yarn install --frozen-lockfile

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/dist/generated ./dist/generated
COPY --from=builder /app/website/build ./website/build

EXPOSE 3000

CMD ["node", "dist/src/main.js"]
