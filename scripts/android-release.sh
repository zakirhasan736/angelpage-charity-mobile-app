#!/usr/bin/env bash
# Builds the Play Store App Bundle: android/app/build/outputs/bundle/release/app-release.aab
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROPS="$ROOT/android/keystore.properties"
AAB="$ROOT/android/app/build/outputs/bundle/release/app-release.aab"

if [[ ! -f "$PROPS" ]]; then
  echo "Play Store signing is not set up yet."
  echo "From the project root, create the upload key once:"
  echo "  keytool -genkeypair -v -storetype PKCS12 -keystore android/app/angelpage-release.keystore -alias angelpage -keyalg RSA -keysize 2048 -validity 10000"
  echo "Then create android/keystore.properties:"
  echo "  storeFile=angelpage-release.keystore"
  echo "  storePassword=YOUR_STORE_PASSWORD"
  echo "  keyAlias=angelpage"
  echo "  keyPassword=YOUR_KEY_PASSWORD"
  echo "Do not commit the keystore or keystore.properties."
  exit 1
fi

echo "Building release App Bundle (com.angelpage)..."
cd "$ROOT/android"
./gradlew bundleRelease

if [[ ! -f "$AAB" ]]; then
  echo "Gradle finished but $AAB was not created."
  exit 1
fi

echo "Play Store file ready: $AAB"
echo "Upload that .aab in Play Console."
