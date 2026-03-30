# Database Deployment

Appstalker veritabanı PostgreSQL kullanır. Şema kaynağı `shared/schema.ts`, hızlı kurulum SQL'i `server/scripts/setup_local_db.sql` dosyasıdır.

## Seçenek 1: Lokal PostgreSQL

```bash
createdb appstalker
psql -h localhost -U postgres -d appstalker -f server/scripts/setup_local_db.sql
```

Örnek `.env`:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/appstalker
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=postgres
PGDATABASE=appstalker
JWT_SECRET=change-this-in-production
PORT=5000
```

## Seçenek 2: Docker

```bash
docker run --name appstalker-db \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=appstalker \
  -p 5432:5432 \
  -d postgres:16
```

Ardından aynı SQL kurulum komutunu çalıştır.

## Seçenek 3: Neon veya Uzak PostgreSQL

- Yeni bir PostgreSQL veritabanı oluştur
- `DATABASE_URL` içine bağlantı cümlesini yaz
- Gerekliyse SSL parametresini koru
- Şemayı kur:

```bash
npm run db:push
```

## Yararlı Komutlar

```bash
npm run db:push
npm run db:studio
npx ts-node -r dotenv/config server/scripts/createDemoUser.ts
npx ts-node -r dotenv/config server/scripts/seedDummyUsers.ts
npx ts-node -r dotenv/config server/scripts/seedNotifications.ts
npm run test:p0
npm run test:p2
npm run test:full
```

## Doğrulama

Backend'i açıp sağlık kontrolü iste:

```bash
npm run dev
curl http://localhost:5000/api/health
```

`{"status":"ok"}` dönüyorsa bağlantı çalışıyordur.
