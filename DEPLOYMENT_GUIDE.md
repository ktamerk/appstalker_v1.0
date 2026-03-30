# Deployment Guide

Bu belge Appstalker'ın lokal geliştirmeden yayın hazırlığına kadar olan akışı özetler.

## 1. Backend Hazırlığı

```bash
npm install
```

Kökte `.env` oluştur ve veritabanını hazırla:

```bash
psql -h localhost -U postgres -d appstalker_p0 -f server/scripts/setup_local_db.sql
```

Backend doğrulama:

```bash
npm run build
npm run test:p0
npm run test:p2
npm run test:full
```

İsteğe bağlı demo veri:

```bash
npx ts-node -r dotenv/config server/scripts/createDemoUser.ts
npx ts-node -r dotenv/config server/scripts/seedDummyUsers.ts
npx ts-node -r dotenv/config server/scripts/seedNotifications.ts
```

## 2. Mobil Hazırlık

```bash
cd mobile
npm install
npx tsc --noEmit
npx expo-doctor
```

Android dev client:

```bash
npx expo run:android
npx expo start --dev-client
```

iOS JavaScript bundle doğrulaması:

```bash
npx expo export --platform ios --output-dir dist-ios-export
```

## 3. Android Release

```powershell
Get-Content .env.release.local | ForEach-Object {
  if ($_ -match '^(?<key>[A-Z0-9_]+)=(?<value>.*)$') {
    [System.Environment]::SetEnvironmentVariable($matches['key'], $matches['value'])
  }
}

Set-Location mobile/android
.\gradlew.bat app:assembleRelease
.\gradlew.bat app:bundleRelease
```

Beklenen çıktılar:

- `mobile/android/app/build/outputs/apk/release/app-release.apk`
- `mobile/android/app/build/outputs/bundle/release/app-release.aab`

## 4. iOS Yayın Notu

Bu repo Windows üzerinde geliştirilebilir; ancak App Store için son adımlar macOS üzerinde yapılmalıdır:

- archive alma
- signing
- TestFlight yükleme
- App Store Connect teslimi

Not:

- iOS tarafında cihaz taraması yoktur.
- iOS tarafında katalog ve isimle arama akışı kullanılır.

## 5. Mağaza Teslimi

- [RELEASE_CHECKLIST.md](/c:/Users/tamer/Desktop/appstalkerworking-main/RELEASE_CHECKLIST.md) üzerinden final kontrol yap
- [STORE_SUBMISSION_COPY.md](/c:/Users/tamer/Desktop/appstalkerworking-main/STORE_SUBMISSION_COPY.md) üzerinden mağaza metinlerini doldur
