# Angelpage mobile

One React Native client for iOS and Android. It calls the existing Express API. It does not open the database, and it is not a separate SwiftUI app.

The developer handbook describes the product (shop, sell, checkout, charities, events, reels, messages, account). Those screens live in `src/` and run on both phones. Native setup differs only where the stores require it: the iOS scene lifecycle, and the Android activity, permissions, and debug cleartext API.

The phone layout follows the website’s mobile view: top bar with menu, wordmark, photo search and basket, and the bottom bar Home, Shop, Sell, Saved or Charities, Account or Sign in.

## Stack

Same native shell as the Orderly Vault app:

- React Native 0.80, React 19, TypeScript, Hermes, New Architecture
- Camera and video: `react-native-vision-camera` and `react-native-image-picker`
- Voice notes: `react-native-audio-recorder-player`
- Cards: `@stripe/stripe-react-native`
- Navigation, Redux, Axios

The same project is the iPhone app and the Android app. Screens, checkout, camera, and chat are shared. iOS adds Apple Pay and APNs. Android adds Google Pay and FCM. The bundle id on both is `com.angelpage`.

## Run on iPhone (Mac)

```bash
cp env/development.env .env
npm install
cd ios && bundle install && bundle exec pod install && cd ..
npm run ios
```

Use `npm run ios`, not `npx react-native run-ios`. The bare command installs a newer React Native than this project.

## Run on Android

On a machine with Android Studio:

```bash
cp env/development.env .env
npm install
npm run android
```

`API_URL=http://localhost:5000/api` is rewritten to `10.0.2.2` on the Android emulator so it reaches the computer. A physical Android phone needs the computer’s LAN address instead. Debug builds allow that cleartext local API. Release builds expect HTTPS.

## Environment

Point `API_URL` at the backend. Put the website Stripe publishable key in `STRIPE_PUBLISHABLE_KEY`. If production Turnstile is on, set `ANGELPAGE_APP_KEY` to a value listed in the backend `MOBILE_APP_KEYS`.

Checkout uses Stripe PaymentSheet: card on both phones, Apple Pay on iPhone (`merchant.com.angelpage`), Google Pay on Android.

Product, charity, event, reel, blog, and chat links from `https://www.angelpage.shop` open in the app on both platforms (`angelpage://` as well).

Camera, microphone, and card entry need a native rebuild after install. A Metro refresh is enough for later JavaScript changes.

## Store files

```bash
npm run ios:release
APPLE_TEAM_ID=YOURTEAMID npm run ios:release
npm run android:release
```

`npm run ios:release` writes `build/ios/Angelpage.xcarchive`. With `APPLE_TEAM_ID` set it also writes `build/ios/ipa/Angelpage.ipa` for Transporter.

`npm run android:release` writes `android/app/build/outputs/bundle/release/app-release.aab` after `android/keystore.properties` exists. Copy `android/keystore.properties.example` and keep the real file off git.

Push registration uses `POST /api/notification/devices` with `platform` `ios` or `android`. The API sends APNs when the Apple key is set and FCM when `FCM_SERVICE_ACCOUNT` is set. Either platform can be off without affecting the other.
# angelpage-charity-mobile-app

## Mobile experience review

See [docs/MOBILE_REVIEW.md](docs/MOBILE_REVIEW.md) for screen coverage, API contract findings, validation and remaining website parity work. The app continues to use `https://api.angelpage.shop/api` by default when `API_URL` is absent. For a production configuration, start from `env/production.env` and supply the intended payment/app keys outside git.

Checks:

```bash
./node_modules/.bin/tsc --noEmit
npm run lint -- --quiet
npm test -- --runInBand
```
