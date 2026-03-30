# Release Checklist

Bu dosya Appstalker'ı Play Store ve App Store teslimi için son kontrol noktasına taşımak amacıyla tutulur.

## Ürün Gerçeği

- Android tarafında cihaz taraması vardır.
- Tarama cihazda yapılır.
- Sunucu tüm cihaz envanterini değil, kullanıcının seçtiği uygulamaları saklar.
- iPhone tarafında Apple kısıtları nedeniyle cihaz taraması yoktur.
- iPhone tarafında kullanıcı uygulamaları katalogdan seçer.

Bu ayrım mağaza metinlerinde açık ve dürüst biçimde anlatılmalıdır.

## Teknik Hazırlık

- `npm run build`
- `npm run test:p0`
- `npm run test:p2`
- `npm run test:full`
- `cd mobile && npx tsc --noEmit`
- `cd mobile && npx expo-doctor`

## Android

1. Production backend ve HTTPS URL'lerini doğrula.
2. Release signing değerlerini yükle.
3. `versionCode` ve `versionName` değerlerini artır.
4. Release artefact üret:

```powershell
Get-Content .env.release.local | ForEach-Object {
  if ($_ -match '^(?<key>[A-Z0-9_]+)=(?<value>.*)$') {
    [System.Environment]::SetEnvironmentVariable($matches['key'], $matches['value'])
  }
}

Set-Location mobile/android
.\gradlew.bat app:bundleRelease
```

5. Play Console içinde şunları tamamla:

- privacy policy URL
- app access
- data safety
- content rating
- store listing
- screenshots
- app icon ve feature graphic

## Android Politika Açıklaması

Play Console inceleme notu şu mantıkta olmalı:

- Appstalker'ın ana özelliği, Android cihazdaki launcher-görünür uygulamaları yerelde okuyup kullanıcıya seçtirerek sosyal app grafiği oluşturmasıdır.
- Tarama cihazda yapılır.
- Kullanıcı seçmeden hiçbir uygulama profiline veya sunucuya eklenmez.
- Sunucu yalnızca kullanıcının Appstalker'da görünür veya gizli olarak takip etmek istediği seçilmiş uygulamaları saklar.

## iOS

1. macOS üzerinde Xcode archive al.
2. `APP_VERSION` ve `IOS_BUILD_NUMBER` değerlerini güncelle.
3. TestFlight smoke turu yap:

- login
- profile
- catalog search
- add app from catalog
- visibility toggle
- notifications

4. App Store Connect metadata alanlarını doldur.

## Son Kontrol

- Android canlı smoke testi yapıldı
- iPhone/TestFlight smoke testi yapıldı
- Privacy policy yayınlandı
- Store metinleri [STORE_SUBMISSION_COPY.md](/c:/Users/tamer/Desktop/appstalkerworking-main/STORE_SUBMISSION_COPY.md) ile hizalı
