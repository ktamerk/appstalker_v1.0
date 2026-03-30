# Appstalker

Appstalker, insanların kullandıkları uygulamalardan seçtiklerini görünür hale getirerek sosyal keşif grafiği oluşturan bir mobil üründür.

Kod tabanı üç ana parçadan oluşur:

- `server/`: Express + TypeScript + Drizzle + PostgreSQL backend
- `mobile/`: Expo tabanlı React Native istemci
- `shared/schema.ts`: ortak veritabanı şeması

Bu dosya repo için ana doğruluk kaynağıdır.

## Güncel Ürün Kurgusu

- Android: cihazdaki uygulamalar yerelde taranır, kullanıcı seçmeden sunucuya gönderilmez.
- Android: kullanıcı sadece Appstalker'da takip etmek istediği uygulamaları seçer.
- iPhone: Apple kısıtları nedeniyle cihaz taraması yoktur.
- iPhone: kullanıcı uygulamaları teknik kimlik girmeden, isimle arayarak katalogdan seçer.
- Backend: sunucu tarafında tüm cihaz envanteri değil, kullanıcının seçtiği uygulamalar tutulur.
- Bildirimler: WebSocket ile gerçek zamanlı güncellenir.

## Mimari Özeti

Backend katmanı `route -> validation -> service -> db` çizgisinde kurgulandı.

- `server/routes/`: HTTP adaptörleri
- `server/validation/`: Zod request validation şemaları
- `server/services/`: iş kuralları
- `server/lib/serviceError.ts`: ortak hata modeli

Mobil tarafta ana durum katmanları:

- `AuthContext`: oturum yönetimi
- `NotificationsContext`: canlı bildirim durumu
- `ProfileContext`: kullanıcının kendi profil, app ve koleksiyon verisi

## Gereksinimler

- Node.js 18+
- npm 10+
- PostgreSQL 15+
- JDK 17
- Android Studio + Android SDK
- iOS native build için macOS + Xcode

## Ortam Değişkenleri

Kökte `.env` oluştur:

```env
DATABASE_URL=postgresql://postgres@localhost:5432/appstalker_p0
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGDATABASE=appstalker_p0
JWT_SECRET=change-this-in-production
PORT=5000
```

Mobil taraf için isteğe bağlı:

```env
EXPO_PUBLIC_API_URL=http://10.0.2.2:5000
EXPO_PUBLIC_WS_URL=ws://10.0.2.2:5000/ws
EXPO_PUBLIC_ENABLE_DEVICE_SCAN=true
```

Notlar:

- Android için `EXPO_PUBLIC_ENABLE_DEVICE_SCAN` varsayılan olarak açıktır.
- iOS tarafında bu flag açık olsa bile Apple cihaz envanteri taramasına izin vermez.

## Hızlı Başlangıç

### 1. Bağımlılıkları kur

```bash
npm install
cd mobile
npm install
cd ..
```

### 2. Veritabanını hazırla

```bash
psql -h localhost -U postgres -d appstalker_p0 -f server/scripts/setup_local_db.sql
```

İstersen Drizzle ile de senkronlayabilirsin:

```bash
npm run db:push
```

### 3. Backend'i çalıştır

```bash
npm run dev
```

Sağlık kontrolü:

```bash
curl http://localhost:5000/api/health
```

### 4. Android istemciyi çalıştır

```bash
cd mobile
npx expo run:android
npx expo start --dev-client
```

Android emülatöründe varsayılan backend adresi `http://10.0.2.2:5000` kabul edilir.

## Test ve Doğrulama

Backend:

```bash
npm run build
npm run test:p0
npm run test:p2
npm run test:full
```

Mobil:

```bash
cd mobile
npx tsc --noEmit
npx expo-doctor
npx expo export --platform ios --output-dir dist-ios-export
```

## Platform Davranışı

### Android

- Yerel tarama modülü repo içinde vardır.
- Tarama cihazda yapılır.
- Kullanıcı seçmeden hiçbir uygulama Appstalker listesine eklenmez.
- Sunucuya sadece kullanıcının seçtiği uygulamalar gider.

İlgili native dosyalar:

- `mobile/android/app/src/main/java/com/appstalker/mobile/AppIconModule.kt`
- `mobile/android/app/src/main/java/com/appstalker/mobile/AppIconPackage.kt`
- `mobile/android/app/src/main/java/com/appstalker/mobile/MainApplication.kt`

### iPhone

- Apple, Android benzeri genel installed-app scan izni vermez.
- Kullanıcı uygulamaları isimle arayıp katalogdan seçer.
- Teknik `bundle id` veya `package name` girişi yoktur.
- Native iOS derleme ve mağaza yükleme için macOS gerekir.

## Seed ve Demo Komutları

Demo kullanıcı:

```bash
npx ts-node -r dotenv/config server/scripts/createDemoUser.ts
```

Varsayılan kimlik bilgileri:

- E-posta: `demo@appstalker.dev`
- Kullanıcı adı: `demouser`
- Şifre: `Demo123!`

Dummy veri:

```bash
npx ts-node -r dotenv/config server/scripts/seedDummyUsers.ts
npx ts-node -r dotenv/config server/scripts/seedNotifications.ts
```

## Yayın Öncesi Not

Play Store ve App Store açıklamaları için:

- [RELEASE_CHECKLIST.md](/c:/Users/tamer/Desktop/appstalkerworking-main/RELEASE_CHECKLIST.md)
- [STORE_SUBMISSION_COPY.md](/c:/Users/tamer/Desktop/appstalkerworking-main/STORE_SUBMISSION_COPY.md)

## İlgili Belgeler

- `DEPLOYMENT_GUIDE.md`: kurulum ve yayın akışı
- `DATABASE_DEPLOYMENT.md`: PostgreSQL kurulum seçenekleri
- `WINDOWS_SETUP.md`: Windows geliştirme ortamı
- `mobile/README.md`: mobil istemci ayrıntıları
- `OUTREACH_TEMPLATES.md`: demo ve outreach e-posta şablonları
