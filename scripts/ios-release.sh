#!/usr/bin/env bash
# Builds an App Store archive for Angelpage and, when APPLE_TEAM_ID is set,
# exports Angelpage.ipa into build/ios.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SCHEME="Angelpage"
WORKSPACE="ios/Angelpage.xcworkspace"
ARCHIVE="$ROOT/build/ios/Angelpage.xcarchive"
EXPORT_DIR="$ROOT/build/ios/ipa"
EXPORT_PLIST="$ROOT/ios/ExportOptions.plist"

if [[ ! -d "$WORKSPACE" ]]; then
  echo "Missing $WORKSPACE. Run: cd ios && bundle exec pod install"
  exit 1
fi

echo "Archiving $SCHEME (com.angelpage) for App Store..."
rm -rf "$ARCHIVE"
mkdir -p "$ROOT/build/ios"

xcodebuild \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -destination "generic/platform=iOS" \
  -archivePath "$ARCHIVE" \
  -allowProvisioningUpdates \
  archive

echo "Archive: $ARCHIVE"

if [[ -z "${APPLE_TEAM_ID:-}" ]]; then
  echo "APPLE_TEAM_ID is not set, so the IPA was not exported."
  echo "Open the archive in Xcode Organizer, or rerun with:"
  echo "  APPLE_TEAM_ID=YOURTEAMID npm run ios:release"
  exit 0
fi

/usr/libexec/PlistBuddy -c "Set :teamID $APPLE_TEAM_ID" "$EXPORT_PLIST"
rm -rf "$EXPORT_DIR"
mkdir -p "$EXPORT_DIR"

xcodebuild \
  -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportPath "$EXPORT_DIR" \
  -exportOptionsPlist "$EXPORT_PLIST" \
  -allowProvisioningUpdates

echo "IPA ready: $EXPORT_DIR/Angelpage.ipa"
echo "Upload that file with Xcode Organizer or Transporter."
