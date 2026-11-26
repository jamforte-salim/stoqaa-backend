cd ~/Desktop/stoqaa_backend
npm install
cp .env.example .env
cd infra && make db-only && cd ..
npm run prisma:migrate
npm run prisma:seed
npm run dev