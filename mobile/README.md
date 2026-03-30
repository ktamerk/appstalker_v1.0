# Appstalker Mobile

Bu klasör Appstalker'ın Expo tabanlı React Native istemcisini içerir.

## Teknoloji

- Expo 51
- React Native 0.74
- React Navigation
- Axios
- AsyncStorage
- Android için yerel app scan modülü

## Çalıştırma

```bash
cd mobile
npm install
npx expo run:android
npx expo start --dev-client
```

## Ortam Değişkenleri

İsteğe bağlı:

```env
EXPO_PUBLIC_API_URL=http://10.0.2.2:5000
EXPO_PUBLIC_WS_URL=ws://10.0.2.2:5000/ws
EXPO_PUBLIC_ENABLE_DEVICE_SCAN=true
```

## Platform Akışları

### Android

- Uygulama listesi cihazda okunur.
- Kullanıcı seçim yapmadan sunucuya gönderim yapılmaz.
- `Manage apps` ekranı tarama sonrası aday uygulamaları gösterir.

### iPhone

- Apple genel installed-app scan izni vermez.
- `Manage apps` ekranı katalog ve isimle arama akışı sunar.
- Kullanıcı teknik kimlik girmez.

## Doğrulama

```bash
npx tsc --noEmit
npx expo-doctor
npx expo export --platform ios --output-dir dist-ios-export
```
