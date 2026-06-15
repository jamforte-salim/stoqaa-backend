# syntax=docker/dockerfile:1

FROM node:20-alpine

WORKDIR /app

# Required by Prisma on Alpine
RUN apk add --no-cache openssl libc6-compat

# Copy package files first
COPY package*.json ./

# Copy Prisma schema before npm install because postinstall runs prisma generate
COPY prisma ./prisma

# Install dependencies
RUN if [ -f package-lock.json ]; then \
      npm ci; \
    else \
      npm install; \
    fi

# Copy the rest of the app
COPY . .

# Backend URL build argument, mainly useful for frontend apps
ARG NEXT_PUBLIC_BACKEND_URL
ENV NEXT_PUBLIC_BACKEND_URL=$NEXT_PUBLIC_BACKEND_URL

# Build app
RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start"]
