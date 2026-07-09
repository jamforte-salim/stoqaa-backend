# --- build stage ---
FROM node:20-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl

COPY package.json yarn.lock ./
COPY website/package.json ./website/package.json
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma
COPY libs ./libs

RUN yarn install --frozen-lockfile

COPY src ./src
COPY website ./website

RUN yarn prisma:generate && yarn build && yarn workspace stoqaa-api-docs build

# --- runtime stage ---
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN apk add --no-cache openssl

COPY package.json yarn.lock ./
COPY website/package.json ./website/package.json
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./
COPY --from=builder /app/prisma/load-env.ts ./prisma/load-env.ts
COPY --from=builder /app/libs/service/src/database-url.ts ./libs/service/src/database-url.ts

RUN yarn install --frozen-lockfile --production --ignore-scripts

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/website/build ./website/build

EXPOSE 3000

CMD ["sh", "-c", "yarn prisma:deploy && node dist/src/main.js"]
