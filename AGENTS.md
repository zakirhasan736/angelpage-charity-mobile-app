# Angelpage mobile

This is the phone client for the Angelpage website, one React Native app for iOS and Android. The API already exists in `angelpage-charity-backend`. Do not add a second backend, and do not split the product into a SwiftUI app plus a separate Android app.

- Website: https://www.angelpage.shop
- Local API: `http://localhost:5000/api` (see `.env`)
- Stack: React Native 0.80, React 19, TypeScript, one codebase for iOS and Android. Camera, video, and audio use `react-native-vision-camera`, `react-native-image-picker`, and `react-native-audio-recorder-player`.
- Bundle id: `com.angelpage` on both platforms. Run with `npm run ios` on a Mac or `npm run android` where Android Studio is installed. Do not use `npx react-native`, which installs a different React Native.

Call the existing `/api` routes. Session is a Bearer token from `POST /auth/login`, stored on the phone. Send `X-Angelpage-App-Key` when `ANGELPAGE_APP_KEY` is set so Turnstile can be skipped the way the backend already allows for the native app.

Admin approval buttons stay limited to the lists the admin API already returns. Do not invent new admin routes.
