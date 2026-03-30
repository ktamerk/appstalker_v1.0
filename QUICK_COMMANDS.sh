#!/bin/bash
# Appstalker - hızlı komut özeti
# Bu script komutları ekrana yazar. Dilersen tek tek kopyalayıp çalıştır.

set -euo pipefail

step() {
  echo ""
  echo "=== $1 ==="
}

step "1) Repo ve bağımlılıklar"
echo "npm install"
echo "cd mobile && npm install && cd .."

step "2) Ortam dosyası"
echo "cp .env.example .env"
echo "# DATABASE_URL, JWT_SECRET ve PORT değerlerini doldur"

step "3) Veritabanı"
echo "psql -h localhost -U postgres -d appstalker -f server/scripts/setup_local_db.sql"
echo "npm run db:push"

step "4) Backend"
echo "npm run dev"
echo "curl http://localhost:5000/api/health"

step "5) Seed"
echo "npx ts-node -r dotenv/config server/scripts/createDemoUser.ts"
echo "npx ts-node -r dotenv/config server/scripts/seedDummyUsers.ts"
echo "npx ts-node -r dotenv/config server/scripts/seedNotifications.ts"

step "6) Test"
echo "npm run build"
echo "npm run test:p0"
echo "npm run test:p2"
echo "npm run test:full"
echo "cd mobile && npx tsc --noEmit"

step "7) Android"
echo "cd mobile"
echo "npx expo run:android"
echo "npx expo start --dev-client"

step "8) Yardımcı komutlar"
echo "adb reverse tcp:8081 tcp:8081"
echo "netstat -ano | findstr 5000"
echo "taskkill /PID <pid> /F"

echo ""
echo "Ana akış:"
echo "1. .env oluştur"
echo "2. DB kur"
echo "3. npm run dev"
echo "4. cd mobile && npx expo run:android && npx expo start --dev-client"
