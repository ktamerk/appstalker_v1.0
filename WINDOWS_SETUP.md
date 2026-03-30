# Windows Geliştirme Kurulumu

Bu belge Appstalker'ı Windows üzerinde geliştirmek için gereken kurulum adımlarını özetler.

## Gereksinimler

- Node.js 18+
- npm 10+
- JDK 17
- Android Studio
- Android SDK Platform Tools
- PostgreSQL veya uzak bir PostgreSQL bağlantısı

## Ortam Değişkenleri

Sistem değişkenleri:

- `JAVA_HOME=C:\Program Files\Java\jdk-17`
- `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`

`Path` içine ekle:

```text
%JAVA_HOME%\bin
%ANDROID_HOME%\platform-tools
%ANDROID_HOME%\emulator
```

Yeni PowerShell penceresi açıp doğrula:

```powershell
java -version
adb version
```

## Repo Kurulumu

```powershell
npm install
cd mobile
npm install
cd ..
```

## Backend

`.env` dosyasını kökte oluştur ve doldur:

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

Veritabanını kur:

```powershell
psql -h localhost -U postgres -d appstalker -f server/scripts/setup_local_db.sql
```

Backend doğrulama:

```powershell
npm run build
npm run test:p0
npm run test:p2
npm run test:full
```

Backend'i başlat:

```powershell
npm run dev
```

## Android

İlk native build:

```powershell
cd mobile
npx expo run:android
```

Metro:

```powershell
npx expo start --dev-client
```

## Faydalı Komutlar

Backend sağlık kontrolü:

```powershell
Invoke-WebRequest http://127.0.0.1:5000/api/health
```

ADB port yönlendirme:

```powershell
adb reverse tcp:8081 tcp:8081
```

Port dinleyen süreci bul:

```powershell
netstat -ano | findstr :5000
```

## Windows Gradle Yol Sorunu

Uzun dosya yolu yüzünden Gradle hata verirse kısa sürücü eşlemesi kullan:

```powershell
subst M: C:\Users\<kullanici>\Desktop\appstalkerworking-main\mobile
cd M:\android
gradlew.bat app:assembleDebug --project-cache-dir C:\gpc-appstalker
subst M: /d
```

## Sık Karşılaşılan Sorunlar

- `ANDROID_HOME is not set`: ortam değişkenlerini yeniden açılan terminalde doğrula.
- `adb not found`: `platform-tools` klasörü `Path` içinde değil.
- Emülatör açılmıyor: Android Studio içinden AVD'yi cold boot ile başlat.
- Metro bağlanmıyor: `adb reverse tcp:8081 tcp:8081` çalıştır.
- Gradle cache sorunu: `cd mobile/android && gradlew.bat clean`
