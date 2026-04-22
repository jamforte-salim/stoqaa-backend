.PHONY: up down logs db-only shell migrate seed studio

up:
	docker compose -f compose.yaml up -d --build

down:
	docker compose -f compose.yaml down

logs:
	docker compose -f compose.yaml logs -f api

db-only:
	docker compose -f compose.yaml up -d postgres redis

shell:
	docker compose -f compose.yaml exec api sh

migrate:
	docker compose -f compose.yaml exec api npx prisma migrate deploy

seed:
	docker compose -f compose.yaml exec api npm run prisma:seed

studio:
	docker compose -f compose.yaml exec api npx prisma studio --hostname 0.0.0.0
